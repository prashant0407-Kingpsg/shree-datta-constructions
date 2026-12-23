import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { recordAuditLog } from '../db/audit';
import { getDb } from '../db/pool';
import type { AiConversationRow, AiMessageRow, EnquiryRow } from '../db/types';
import { HttpError } from '../middleware/errorHandler';
import { aiChatLimiter, enquirySubmitLimiter } from '../middleware/rateLimit';
import { insertEnquiryWithCustomer } from '../services/enquiryService';
import {
  buildRutuilovexSystemPrompt,
  callGroqChatCompletion,
  extractLeadCaptureMarker,
  GroqNotConfiguredError,
  GroqUpstreamError,
  type GroqChatMessage,
} from '../services/groqService';
import {
  optionalEmailSchema,
  phoneSchema,
  preferredLanguageSchema,
} from '../utils/validation';
import {
  buildWhatsAppShareUrl,
  formatWhatsAppEnquiryMessage,
} from '../utils/whatsapp';

const router = Router();

const sessionTokenSchema = z
  .string()
  .trim()
  .min(16, 'Invalid conversation session token.')
  .max(128, 'Invalid conversation session token.')
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid conversation session token format.');

const chatHistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  // Truncate rather than reject: a long assistant reply must not break the next turn.
  content: z.string().trim().min(1).transform((text) => text.slice(0, 2000)),
});

const chatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty.').max(2000),
  sessionToken: sessionTokenSchema.optional(),
  language: preferredLanguageSchema.optional().default('auto'),
  visitorName: z.string().trim().max(120).optional(),
  visitorPhone: z.string().trim().max(24).optional(),
  history: z.array(chatHistoryItemSchema).max(12).optional(),
});

const leadCaptureSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(120),
  phone: phoneSchema,
  email: optionalEmailSchema,
  projectType: z.string().trim().min(2, 'Please select a project type.').max(120),
  message: z.string().trim().min(5, 'Please share a brief requirement.').max(2500),
  sessionToken: sessionTokenSchema.optional(),
});

router.post('/chat', aiChatLimiter, async (req, res, next) => {
  try {
    const input = chatRequestSchema.parse(req.body);
    const sessionToken = input.sessionToken || `rtv_${crypto.randomBytes(20).toString('hex')}`;
    const db = getDb();
    let conversationId: string | null = null;
    let historyMessages: GroqChatMessage[] = [];
    let persisted = false;

    if (db.isConfigured()) {
      const convResult = await db.query<AiConversationRow>(
        `INSERT INTO public.ai_conversations (session_token, preferred_language, visitor_name, visitor_phone)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (session_token) DO UPDATE
         SET preferred_language = EXCLUDED.preferred_language,
             visitor_name = COALESCE(EXCLUDED.visitor_name, public.ai_conversations.visitor_name),
             visitor_phone = COALESCE(EXCLUDED.visitor_phone, public.ai_conversations.visitor_phone),
             updated_at = now()
         RETURNING id, session_token, preferred_language, visitor_name, visitor_phone, created_at, updated_at`,
        [
          sessionToken,
          input.language,
          input.visitorName || null,
          input.visitorPhone || null,
        ]
      );
      conversationId = convResult.rows[0]?.id ?? null;

      if (conversationId) {
        const recentRows = await db.query<Pick<AiMessageRow, 'role' | 'content'>>(
          `SELECT role, content
           FROM (
             SELECT role, content, created_at
             FROM public.ai_messages
             WHERE conversation_id = $1
             ORDER BY created_at DESC
             LIMIT 12
           ) recent
           ORDER BY created_at ASC`,
          [conversationId]
        );
        historyMessages = recentRows.rows.map((row) => ({
          role: row.role,
          content: row.content,
        }));
      }
    } else if (input.history && input.history.length > 0) {
      historyMessages = input.history.slice(-12);
    }

    const groqMessages: GroqChatMessage[] = [
      { role: 'system', content: buildRutuilovexSystemPrompt(input.language) },
      ...historyMessages,
      { role: 'user', content: input.message },
    ];

    const completion = await callGroqChatCompletion({ messages: groqMessages });
    const { cleanReply, lead } = extractLeadCaptureMarker(completion.reply);

    let capturedEnquiry: EnquiryRow | null = null;
    let whatsappPayload: { message: string; shareUrl: string } | null = null;

    if (db.isConfigured() && conversationId) {
      await db.withTransaction(async (client) => {
        await client.query(
          `INSERT INTO public.ai_messages (conversation_id, role, content, model)
           VALUES ($1, 'user', $2, $3)`,
          [conversationId, input.message, completion.model]
        );
        await client.query(
          `INSERT INTO public.ai_messages (conversation_id, role, content, model, prompt_tokens, completion_tokens)
           VALUES ($1, 'assistant', $2, $3, $4, $5)`,
          [
            conversationId,
            cleanReply,
            completion.model,
            completion.promptTokens,
            completion.completionTokens,
          ]
        );

        if (lead) {
          const validatedLead = leadCaptureSchema.safeParse({
            ...lead,
            sessionToken,
          });
          if (validatedLead.success) {
            capturedEnquiry = await insertEnquiryWithCustomer(client, {
              name: validatedLead.data.name,
              phone: validatedLead.data.phone,
              email: validatedLead.data.email,
              projectType: validatedLead.data.projectType,
              message: validatedLead.data.message,
              source: 'ai_assistant',
            });
          }
        }
      });
      persisted = true;

      if (capturedEnquiry) {
        const saved = capturedEnquiry as EnquiryRow;
        await recordAuditLog({
          actorUserId: null,
          action: 'enquiry.ai_auto_capture',
          entityType: 'enquiry',
          entityId: saved.id,
          metadata: { projectType: saved.project_type, sessionToken },
          ipAddress: req.ip || null,
        });
        const waMsg = formatWhatsAppEnquiryMessage(saved);
        whatsappPayload = {
          message: waMsg,
          shareUrl: buildWhatsAppShareUrl(waMsg),
        };
      }
    }

    res.json({
      assistant: 'RUTUILOVEX',
      provider: 'groq',
      model: completion.model,
      language: input.language,
      sessionToken,
      persisted,
      reply: cleanReply,
      capturedEnquiry: capturedEnquiry
        ? {
            id: (capturedEnquiry as EnquiryRow).id,
            name: (capturedEnquiry as EnquiryRow).name,
            phone: (capturedEnquiry as EnquiryRow).phone,
            projectType: (capturedEnquiry as EnquiryRow).project_type,
            status: (capturedEnquiry as EnquiryRow).status,
            source: (capturedEnquiry as EnquiryRow).source,
            whatsapp: whatsappPayload,
          }
        : null,
      usage: {
        promptTokens: completion.promptTokens,
        completionTokens: completion.completionTokens,
      },
    });
  } catch (error) {
    if (error instanceof GroqNotConfiguredError || error instanceof GroqUpstreamError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    next(error);
  }
});

// Explicit 1-tap lead capture endpoint from inside the RUTUILOVEX chat drawer.
router.post('/capture-lead', enquirySubmitLimiter, async (req, res, next) => {
  try {
    const input = leadCaptureSchema.parse(req.body);
    const db = getDb();

    const enquiry = await db.withTransaction(async (client) => {
      return insertEnquiryWithCustomer(client, {
        name: input.name,
        phone: input.phone,
        email: input.email,
        projectType: input.projectType,
        message: input.message,
        source: 'ai_assistant',
      });
    });

    await recordAuditLog({
      actorUserId: null,
      action: 'enquiry.ai_manual_capture',
      entityType: 'enquiry',
      entityId: enquiry.id,
      metadata: {
        projectType: enquiry.project_type,
        sessionToken: input.sessionToken ?? null,
      },
      ipAddress: req.ip || null,
    });

    const whatsappMessage = formatWhatsAppEnquiryMessage(enquiry);
    res.status(201).json({
      message: 'Enquiry saved from RUTUILOVEX Assistant.',
      enquiry,
      whatsapp: {
        message: whatsappMessage,
        shareUrl: buildWhatsAppShareUrl(whatsappMessage),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/conversations/:sessionToken', async (req, res, next) => {
  try {
    const sessionToken = sessionTokenSchema.parse(req.params.sessionToken);
    const db = getDb();
    if (!db.isConfigured()) {
      res.status(503).json({
        error: 'Database is not configured. Conversation history requires DATABASE_URL.',
      });
      return;
    }

    const convResult = await db.query<AiConversationRow>(
      `SELECT id, session_token, preferred_language, visitor_name, visitor_phone, created_at, updated_at
       FROM public.ai_conversations
       WHERE session_token = $1
       LIMIT 1`,
      [sessionToken]
    );
    const conversation = convResult.rows[0];
    if (!conversation) {
      throw new HttpError(404, 'Conversation not found.');
    }

    const messagesResult = await db.query<
      Pick<AiMessageRow, 'id' | 'role' | 'content' | 'model' | 'created_at'>
    >(
      `SELECT id, role, content, model, created_at
       FROM public.ai_messages
       WHERE conversation_id = $1
       ORDER BY created_at ASC`,
      [conversation.id]
    );

    res.json({
      conversation: {
        sessionToken: conversation.session_token,
        preferredLanguage: conversation.preferred_language,
        createdAt: conversation.created_at,
        updatedAt: conversation.updated_at,
      },
      messages: messagesResult.rows,
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/conversations/:sessionToken', async (req, res, next) => {
  try {
    const sessionToken = sessionTokenSchema.parse(req.params.sessionToken);
    const db = getDb();
    if (!db.isConfigured()) {
      res.status(503).json({
        error: 'Database is not configured. Conversation deletion requires DATABASE_URL.',
      });
      return;
    }

    const deleted = await db.query<{ id: string }>(
      `DELETE FROM public.ai_conversations
       WHERE session_token = $1
       RETURNING id`,
      [sessionToken]
    );

    if (deleted.rowCount === 0) {
      throw new HttpError(404, 'Conversation not found.');
    }

    res.json({ message: 'Conversation cleared.' });
  } catch (error) {
    next(error);
  }
});

export default router;
