import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { config, isOriginAllowed } from './server/config';
import { ensureDatabaseSchema, syncEnvAdminAccount } from './server/db/bootstrap';
import { getDb } from './server/db/pool';
import { errorHandler, notFoundHandler } from './server/middleware/errorHandler';
import { generalApiLimiter } from './server/middleware/rateLimit';
import adminRouter from './server/routes/admin';
import aiRouter from './server/routes/ai';
import authRouter from './server/routes/auth';
import customersRouter from './server/routes/customers';
import enquiriesRouter from './server/routes/enquiries';
import projectsRouter from './server/routes/projects';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(): Express {
  const app = express();

  // Required behind Render / Cloud Run reverse proxies for accurate client IP & rate limiting.
  app.set('trust proxy', 1);

  // Security headers tuned for fonts/icons/maps and reverse-proxy / iframe hosting.
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: false,
      frameguard: false,
    })
  );

  // Strict allowlisted CORS scoped to /api, always permitting same-origin requests
  // (including custom domains such as *.ai.studio behind reverse proxies).
  app.use('/api', (req, res, next) => {
    const forwardedHost = req.headers['x-forwarded-host'];
    const hostHeader =
      typeof forwardedHost === 'string' && forwardedHost.trim().length > 0
        ? forwardedHost.split(',')[0].trim().toLowerCase()
        : (req.headers.host || '').trim().toLowerCase();

    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        try {
          if (hostHeader && new URL(origin).host.toLowerCase() === hostHeader) {
            callback(null, true);
            return;
          }
        } catch {
          // Malformed Origin header falls through to allowlist rejection.
        }
        if (isOriginAllowed(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-Requested-With'],
    })(req, res, next);
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());

  // Apply general rate limiter across all /api routes.
  app.use('/api', generalApiLimiter);

  // API catalog & health
  app.get('/api', (_req, res) => {
    res.json({
      service: 'Shree Datta Constructions Backend API',
      status: 'running',
      aiProvider: 'groq',
      aiModel: config.groqModel,
      database: 'supabase-postgresql',
      auth: 'httponly-jwt-cookie-bcrypt',
      endpoints: {
        health: 'GET /api/health',
        auth: [
          'GET /api/auth/setup-status',
          'POST /api/auth/bootstrap-admin',
          'POST /api/auth/login',
          'POST /api/auth/logout',
          'GET /api/auth/me',
        ],
        aiAssistant: [
          'POST /api/ai/chat',
          'POST /api/ai/capture-lead',
          'GET /api/ai/conversations/:sessionToken',
          'DELETE /api/ai/conversations/:sessionToken',
        ],
        enquiries: [
          'POST /api/enquiries (public)',
          'GET /api/enquiries/staff-options (staff, admin)',
          'GET /api/enquiries/summary (staff, admin)',
          'GET /api/enquiries/export.csv (staff, admin)',
          'GET /api/enquiries (staff, admin)',
          'GET /api/enquiries/:id (staff, admin)',
          'PATCH /api/enquiries/:id (staff, admin)',
          'PATCH /api/enquiries/:id/whatsapp-status (staff, admin)',
          'DELETE /api/enquiries/:id (admin)',
        ],
        customers: [
          'GET /api/customers (staff, admin)',
          'GET /api/customers/:id (staff, admin)',
          'POST /api/customers (staff, admin)',
          'PATCH /api/customers/:id (staff, admin)',
          'DELETE /api/customers/:id (admin)',
        ],
        projects: [
          'GET /api/projects/public (public)',
          'GET /api/projects (staff, admin)',
          'GET /api/projects/:id (staff, admin)',
          'POST /api/projects (staff, admin)',
          'PATCH /api/projects/:id (staff, admin)',
          'DELETE /api/projects/:id (admin)',
        ],
        admin: [
          'GET /api/admin/stats (admin)',
          'GET /api/admin/audit-logs (admin)',
          'GET /api/admin/staff (admin)',
          'POST /api/admin/staff (admin)',
          'PATCH /api/admin/staff/:id (admin)',
          'DELETE /api/admin/staff/:id (admin)',
        ],
      },
    });
  });

  app.get('/api/health', async (_req, res) => {
    const db = getDb();
    const dbConfigured = db.isConfigured();
    const dbConnected = dbConfigured ? await db.ping() : false;

    res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
      services: {
        database: {
          provider: 'supabase-postgresql',
          configured: dbConfigured,
          connected: dbConnected,
        },
        aiAssistant: {
          name: 'RUTUILOVEX',
          provider: 'groq',
          model: config.groqModel,
          configured: Boolean(config.groqApiKey),
        },
        auth: {
          mode: 'httponly-secure-jwt-cookie',
          persistentJwtSecret: config.hasPersistentJwtSecret,
          envAdminConfigured: Boolean(config.adminEmail && config.adminPassword),
        },
      },
    });
  });

  // Mount feature routers
  app.use('/api/auth', authRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/enquiries', enquiriesRouter);
  app.use('/api/customers', customersRouter);
  app.use('/api/projects', projectsRouter);
  app.use('/api/admin', adminRouter);

  // Unknown API routes return clean JSON 404
  app.use('/api', notFoundHandler);

  // Preserve legacy static copy at /site and uploaded media at /assets without deleting backups.
  const candidateSiteDirs = [
    path.resolve(__dirname, 'public', 'site'),
    path.resolve(__dirname, '..', 'public', 'site'),
    path.resolve(__dirname, 'site'),
  ];
  const resolvedSiteDir = candidateSiteDirs.find((dir) =>
    fs.existsSync(path.join(dir, 'index.html'))
  );

  const candidateAssetsDirs = [
    path.resolve(__dirname, 'public', 'assets'),
    path.resolve(__dirname, '..', 'public', 'assets'),
    path.resolve(__dirname, 'assets'),
  ];
  const resolvedAssetsDir = candidateAssetsDirs.find((dir) => fs.existsSync(dir));
  if (resolvedAssetsDir) {
    app.use('/assets', express.static(resolvedAssetsDir, { maxAge: '7d', etag: true }));
  }

  if (resolvedSiteDir) {
    app.use('/site', express.static(resolvedSiteDir, { maxAge: '1h', etag: true }));
  }

  // Centralized error handler
  app.use(errorHandler);

  return app;
}

function resolveSpaDistDir(): string | null {
  const candidates = [
    path.resolve(__dirname, '..', 'dist'),
    path.resolve(__dirname, 'dist'),
  ];
  return candidates.find((dir) => fs.existsSync(path.join(dir, 'index.html'))) ?? null;
}

function resolveRootIndexHtml(): string | null {
  const distDir = resolveSpaDistDir();
  if (distDir) return path.join(distDir, 'index.html');
  const rootCandidates = [
    path.resolve(__dirname, 'index.html'),
    path.resolve(__dirname, '..', 'index.html'),
  ];
  return rootCandidates.find((file) => fs.existsSync(file)) ?? null;
}

async function startServer(): Promise<void> {
  await ensureDatabaseSchema();
  await syncEnvAdminAccount();

  const app = createApp();
  const isCompiledServer = path.extname(__filename) === '.js';
  const serveProductionBuild = config.isProduction || isCompiledServer;

  // Mount Vite middleware in development for the React SPA while keeping /api, /site, and /assets untouched.
  if (!serveProductionBuild) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      if (
        req.path.startsWith('/api') ||
        req.path.startsWith('/site') ||
        req.path.startsWith('/assets')
      ) {
        next();
        return;
      }
      vite.middlewares(req, res, next);
    });
  } else {
    const staticDir = resolveSpaDistDir();
    if (staticDir) {
      app.use(express.static(staticDir, { index: 'index.html', etag: true }));
      app.get(/^\/(?!api(?:\/|$)|site(?:\/|$)|assets(?:\/|$)).*/, (req, res, next) => {
        if (path.extname(req.path)) {
          next();
          return;
        }
        res.sendFile(path.join(staticDir, 'index.html'));
      });
    } else {
      const rootHtml = resolveRootIndexHtml();
      if (rootHtml) {
        app.get('/', (_req, res) => {
          res.sendFile(rootHtml);
        });
      }
    }
  }

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.info(
      `[server] Shree Datta Constructions Backend listening on http://localhost:${config.port}`
    );
    if (!config.databaseUrl) {
      console.warn('[server] DATABASE_URL not set — DB routes will respond with 503 until configured.');
    }
    if (!config.groqApiKey) {
      console.warn('[server] GROQ_API_KEY not set — /api/ai/chat will respond with 503 until configured.');
    }
    if (!config.hasPersistentJwtSecret) {
      console.warn('[server] JWT_SECRET not set — using ephemeral in-memory secret for this session.');
    }
  });

  const shutdown = async () => {
    console.info('[server] Shutting down gracefully...');
    server.close(async () => {
      await getDb().close();
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

// Only bind port when executed directly (not when imported by automated tests).
const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  startServer().catch((err) => {
    console.error('[server] Fatal startup error:', err);
    process.exit(1);
  });
}
