import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral in-memory secret fallback keeps local preview usable without
// writing a signing key to .env.example. Set JWT_SECRET in Render/production
// so cookies survive server restarts and horizontal scaling.
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

function parseOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/**
 * Normalizes and validates COOKIE_DOMAIN against RFC 6265 hostname rules so
 * values like "https://example.com/", quotes, or ports never crash res.cookie().
 * Returns undefined for invalid values or bare localhost (host-only cookie is safer).
 */
export function normalizeCookieDomain(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let value = raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (!value) return undefined;

  if (/^https?:\/\//i.test(value)) {
    try {
      value = new URL(value).hostname;
    } catch {
      console.warn('[config] Ignoring invalid COOKIE_DOMAIN URL value.');
      return undefined;
    }
  } else {
    // Strip path/query/port if someone supplied "example.com:3000/foo".
    value = value.split(/[/?#]/)[0].replace(/:\d+$/, '').trim();
  }

  const withoutLeadingDot = value.startsWith('.') ? value.slice(1) : value;
  const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;
  if (!domainRegex.test(withoutLeadingDot)) {
    console.warn(`[config] Ignoring invalid COOKIE_DOMAIN "${value}"; using host-only cookie.`);
    return undefined;
  }

  return value.toLowerCase();
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
const envOrigins = parseOrigins(process.env.CORS_ORIGINS);

const defaultDevOrigins = isProduction
  ? []
  : ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5173'];

const allowedOriginsSet = new Set<string>([
  ...defaultDevOrigins,
  ...envOrigins,
  ...(appUrl ? [appUrl] : []),
]);

export const config = {
  port: Number.parseInt(process.env.PORT || '3000', 10) || 3000,
  nodeEnv,
  isProduction,
  appUrl,
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  groqApiKey: (process.env.GROQ_API_KEY || '').trim(),
  groqModel: (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim(),
  groqEndpoint: 'https://api.groq.com/openai/v1/chat/completions',
  jwtSecret: (process.env.JWT_SECRET || '').trim() || ephemeralJwtSecret,
  jwtExpiresIn: '8h' as const,
  hasPersistentJwtSecret: Boolean((process.env.JWT_SECRET || '').trim()),
  sessionCookieName: 'sdc_session',
  cookieDomain: normalizeCookieDomain(process.env.COOKIE_DOMAIN),
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminFullName: (process.env.ADMIN_FULL_NAME || 'Er. Rhutika R Rhatankar').trim(),
  allowedOrigins: Array.from(allowedOriginsSet),
  bcryptCost: 12,
};

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return false;
  const normalized = origin.trim().replace(/\/+$/, '');
  return allowedOriginsSet.has(normalized);
}
