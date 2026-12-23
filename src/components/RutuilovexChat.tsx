import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Compass,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { apiFetch, safeHref } from '../api/client';
import { COMPANY_INFO, PROJECT_TYPE_OPTIONS } from '../data/siteData';
import type { AiLanguage, AiMessage } from '../types';

interface RutuilovexChatProps {
  open: boolean;
  onClose: () => void;
}

const LANGUAGES: Array<{ code: AiLanguage; label: string }> = [
  { code: 'auto', label: 'Auto' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'mr', label: 'मराठी' },
];

function makeWelcomeMessage(): AiMessage {
  return {
    id: 'welcome',
    role: 'assistant',
    content:
      'Namaskar! I am RUTUILOVEX AI for Shree Datta Constructions. Ask me in English, हिंदी, or मराठी about 2D planning, 3D interior and exterior design, renovations, or share your name and phone number to save an enquiry directly.',
  };
}

export function RutuilovexChat({ open, onClose }: RutuilovexChatProps) {
  const [language, setLanguage] = useState<AiLanguage>('auto');
  const [messages, setMessages] = useState<AiMessage[]>([makeWelcomeMessage()]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);

  // 1-tap lead capture drawer
  const [leadOpen, setLeadOpen] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadType, setLeadType] = useState('2D Planning');
  const [leadMessage, setLeadMessage] = useState('');
  const [leadSaving, setLeadSaving] = useState(false);

  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleClear = async () => {
    const oldToken = sessionToken;
    setSessionToken(null);
    setHistory([]);
    setMessages([makeWelcomeMessage()]);
    if (oldToken) {
      try {
        await apiFetch(`/ai/conversations/${encodeURIComponent(oldToken)}`, {
          method: 'DELETE',
        });
      } catch {
        // Ignore if conversation was never persisted
      }
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    setInput('');
    setSending(true);
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', content: trimmed },
    ]);

    try {
      const res = await apiFetch<{
        reply?: string;
        sessionToken?: string;
        capturedEnquiry?: {
          name: string;
          projectType: string;
          whatsapp?: { shareUrl?: string };
        } | null;
      }>('/ai/chat', {
        method: 'POST',
        body: {
          message: trimmed,
          language,
          sessionToken: sessionToken || undefined,
          history: history.slice(-10),
        },
      });

      if (res.sessionToken) setSessionToken(res.sessionToken);
      const replyText = res.reply || 'Thank you for reaching out to Shree Datta Constructions.';

      setMessages((prev) => {
        const next: AiMessage[] = [
          ...prev,
          { id: `a_${Date.now()}`, role: 'assistant', content: replyText },
        ];
        if (res.capturedEnquiry) {
          next.push({
            id: `s_${Date.now()}`,
            role: 'system-note',
            content: `Enquiry automatically saved for ${res.capturedEnquiry.name} (${res.capturedEnquiry.projectType}). Our team will contact you shortly.`,
            linkUrl: res.capturedEnquiry.whatsapp?.shareUrl,
            linkLabel: 'Share on WhatsApp',
          });
        }
        return next;
      });

      setHistory((prev) => [
        ...prev,
        { role: 'user', content: trimmed },
        { role: 'assistant', content: replyText },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'error-note',
          content:
            err instanceof Error
              ? err.message
              : `RUTUILOVEX AI is temporarily unavailable. Please call ${COMPANY_INFO.phoneDisplay}.`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleLeadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (leadSaving) return;
    setLeadSaving(true);
    try {
      const res = await apiFetch<{
        whatsapp?: { shareUrl?: string };
      }>('/ai/capture-lead', {
        method: 'POST',
        body: {
          name: leadName.trim(),
          phone: leadPhone.trim(),
          projectType: leadType,
          message: leadMessage.trim(),
          sessionToken: sessionToken || undefined,
        },
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `ls_${Date.now()}`,
          role: 'system-note',
          content: `Enquiry saved for ${leadName.trim()} (${leadType}).`,
          linkUrl: res.whatsapp?.shareUrl,
          linkLabel: 'Share on WhatsApp',
        },
      ]);
      setLeadName('');
      setLeadPhone('');
      setLeadMessage('');
      setLeadOpen(false);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `le_${Date.now()}`,
          role: 'error-note',
          content: err instanceof Error ? err.message : 'Could not save enquiry.',
        },
      ]);
    } finally {
      setLeadSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="RUTUILOVEX AI Assistant"
      className="animate-fade-in fixed inset-x-3 bottom-3 z-[960] flex h-[min(560px,82vh)] flex-col overflow-hidden rounded-xl border border-[#0c1c33]/15 bg-white shadow-2xl sm:inset-x-auto sm:bottom-24 sm:right-6 sm:w-[385px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between bg-[#0c1c33] px-4 py-3.5 text-white">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#c89b3c] text-[#0c1c33]">
            <Compass className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-display text-base font-semibold leading-tight text-white">
              RUTUILOVEX AI
            </h3>
            <p className="text-[11px] text-white/75">Marathi · हिंदी · English</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleClear}
            title="Clear conversation"
            aria-label="Clear conversation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white/75 transition-colors hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close chat"
            aria-label="Close chat"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white/75 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Language selector */}
      <div
        role="group"
        aria-label="Select assistant language"
        className="flex items-center gap-1 border-b border-[#e2e5ea] bg-[#f4f5f7] p-1.5"
      >
        {LANGUAGES.map((lang) => (
          <button
            key={lang.code}
            type="button"
            onClick={() => setLanguage(lang.code)}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
              language === lang.code
                ? 'bg-[#0c1c33] text-white'
                : 'text-[#475569] hover:text-[#0c1c33]'
            }`}
          >
            {lang.label}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-[#f8f9fb] p-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#0c1c33] text-white'
                  : msg.role === 'system-note'
                    ? 'border border-[#1f7a4c]/25 bg-[#f0fdf4] text-[#14532d]'
                    : msg.role === 'error-note'
                      ? 'border border-[#b9382c]/25 bg-[#fef2f2] text-[#991b1b]'
                      : 'border border-[#e2e5ea] bg-white text-[#1e293b]'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
              {msg.linkUrl && msg.linkLabel && (
                <a
                  href={safeHref(msg.linkUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-block text-xs font-semibold underline underline-offset-2"
                >
                  {msg.linkLabel}
                </a>
              )}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div
              aria-label="Typing"
              className="flex items-center gap-1 rounded-lg border border-[#e2e5ea] bg-white px-4 py-3"
            >
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#0c1c33]" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#0c1c33]" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#0c1c33]" />
            </div>
          </div>
        )}
        <div ref={listEndRef} />
      </div>

      {/* Expandable 1-tap lead capture form */}
      {leadOpen && (
        <form
          onSubmit={handleLeadSubmit}
          className="space-y-2 border-t border-[#e2e5ea] bg-[#f4f5f7] p-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={leadName}
              onChange={(e) => setLeadName(e.target.value)}
              placeholder="Your name"
              required
              className="rounded-md border border-[#d8dde4] bg-white px-2.5 py-2 text-xs text-[#0c1c33]"
            />
            <input
              type="tel"
              value={leadPhone}
              onChange={(e) => setLeadPhone(e.target.value)}
              placeholder="Phone number"
              required
              className="rounded-md border border-[#d8dde4] bg-white px-2.5 py-2 text-xs text-[#0c1c33]"
            />
          </div>
          <select
            value={leadType}
            onChange={(e) => setLeadType(e.target.value)}
            className="w-full rounded-md border border-[#d8dde4] bg-white px-2.5 py-2 text-xs text-[#0c1c33]"
          >
            {PROJECT_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            value={leadMessage}
            onChange={(e) => setLeadMessage(e.target.value)}
            placeholder="Plot size or project requirement..."
            required
            className="w-full rounded-md border border-[#d8dde4] bg-white px-2.5 py-1.5 text-xs text-[#0c1c33]"
          />
          <button
            type="submit"
            disabled={leadSaving}
            className="w-full rounded-md bg-[#c89b3c] py-2 text-xs font-semibold text-[#0c1c33] hover:bg-[#b3882f] disabled:opacity-60"
          >
            {leadSaving ? 'Saving...' : 'Save Enquiry'}
          </button>
        </form>
      )}

      {/* Footer helper bar */}
      <div className="flex items-center justify-between border-t border-[#e2e5ea] bg-white px-3.5 py-2 text-[11px] text-[#64748b]">
        <span>{COMPANY_INFO.name}</span>
        <button
          type="button"
          onClick={() => setLeadOpen((prev) => !prev)}
          className="font-semibold text-[#b3882f] hover:text-[#0c1c33]"
        >
          {leadOpen ? 'Hide Form' : 'Submit as Enquiry'}
        </button>
      </div>

      {/* Input form */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-[#e2e5ea] bg-white p-3"
      >
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about planning, drawings, design..."
          className="min-h-[42px] flex-1 rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm text-[#0c1c33] focus:border-[#c89b3c] focus:bg-white"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send message"
          className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-md bg-[#0c1c33] text-[#e3bd63] transition-colors hover:bg-[#1b365d] disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
