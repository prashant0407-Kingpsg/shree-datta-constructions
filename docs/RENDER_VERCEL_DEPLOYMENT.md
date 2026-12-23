# Shree Datta Constructions — Deployment & Integration Guide

This guide covers deploying the **Node.js + Express + Supabase PostgreSQL + Groq API** backend on **Render (Free Tier)** and hosting the **untouched existing HTML frontend** on **Vercel (Free Tier)** without making any destructive changes.

---

## 1. Supabase PostgreSQL Setup (Free Tier)

1. Create a free project at **supabase.com**.
2. Open **SQL Editor** in the Supabase dashboard.
3. Paste the full contents of `supabase/schema.sql` and click **Run**.
   - Creates 7 tables: `users`, `customers`, `enquiries` (including `follow_up_date`), `projects`, `ai_conversations`, `ai_messages`, `audit_logs`.
   - Adds foreign keys, search/follow-up indexes, `updated_at` triggers, and enables Row-Level Security (RLS) on every table.
   - If upgrading an existing database created before `follow_up_date` was added, re-running `supabase/schema.sql` safely applies `alter table public.enquiries add column if not exists follow_up_date date;`.
4. Copy the **Transaction Pooler** connection string (recommended for Render IPv4 compatibility):
   - Go to **Project Settings → Database → Connection string → URI → Connection pooling → Mode: Transaction**.
   - Port must be **`6543`**.
   - Format:
     ```env
     DATABASE_URL=postgres://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:6543/postgres?sslmode=require
     ```
   - URL-encode special characters in `<PASSWORD>` (e.g., `@` → `%40`, `#` → `%23`).

---

## 2. Groq API Key Setup (RUTUILOVEX AI Assistant)

1. Sign in to **console.groq.com** and generate an API key (`gsk_...`).
2. Store it **only** on the Render backend server as `GROQ_API_KEY` (never in HTML/frontend code).
3. Model is pre-configured to **`llama-3.3-70b-versatile`** (Marathi, Hindi, and English). You can override it anytime via `GROQ_MODEL`.

---

## 3. Deploy Backend on Render (Free Tier)

1. Push this repository to GitHub (ensure `.env` is gitignored and no secrets are committed).
2. In **Render Dashboard → New → Web Service**:
   - Connect your GitHub repository.
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
   - **Instance Type**: `Free`
3. Add the following **Environment Variables** in Render:

| Key | Value | Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Enables production cookie/CORS posture |
| `DATABASE_URL` | `postgres://...pooler.supabase.com:6543/postgres?sslmode=require` | Supabase Transaction Pooler URI |
| `GROQ_API_KEY` | `gsk_...` | Server-only Groq key for RUTUILOVEX AI |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Marathi, Hindi & English model |
| `JWT_SECRET` | *(generate 64-char random hex)* | Example: `openssl rand -hex 32` |
| `CORS_ORIGINS` | `https://your-site.vercel.app` | Exact Vercel origin (no trailing slash) |
| `ADMIN_EMAIL` | `admin@shreedatta.com` | Primary admin login email |
| `ADMIN_PASSWORD` | *(strong 10+ char password)* | Hashed with bcrypt on startup (do not reuse old exposed password) |
| `ADMIN_FULL_NAME` | `Er. Rhutika R Rhatankar` | Display name in Staff/Admin dashboards |

4. Deploy and confirm `GET https://<your-render-app>.onrender.com/api/health` returns:
   - `"database": { "configured": true, "connected": true }`
   - `"aiAssistant": { "provider": "groq", "configured": true }`

> **Admin First-Run Option:** If you leave `ADMIN_EMAIL` and `ADMIN_PASSWORD` blank, you can create the single initial admin once via `POST /api/auth/bootstrap-admin` (with header `X-Requested-With: fetch`). That endpoint permanently locks itself as soon as the first admin exists.

> **Free-Tier Cold Start Note:** Render free web services sleep after 15 minutes of inactivity. The first request after sleep may take ~20–40 seconds to wake up.

---

## 4. Deploy Connected Frontend on Vercel (Free Tier)

The original archive `public/assets/aistudio/index-3_69916da0.html` is preserved untouched as a backup. The connected copy (with real cookie login, exposed legacy password removed, RUTUILOVEX AI drawer + auto enquiry capture, staff assignments, follow-up dates, and CSV export) lives in `public/site/` (`index.html`, `app.js`, `enhancements.css`).

1. Upload the contents of `public/site/` (along with your missing portfolio image assets) to your static frontend folder, keeping `app.js` and `enhancements.css` under `/site/` or updating those two relative paths if serving from root:
   - `hero-bg.jpeg`
   - `assets/images/residential-family-home.jpg`
   - `assets/images/interior-living-room.jpg`
   - `assets/images/exterior-villa-elevation.jpg`
   - `assets/images/floor-plan-drafting.jpg`
   - `assets/images/interior-lounge-design.jpg`
   - `assets/images/working-drawing-blueprint.jpg`
2. In **Vercel Dashboard → Add New → Project**, import that folder/repo.
3. Choose **Framework Preset: Other** (no build command needed for static HTML).
4. Deploy and copy your final Vercel URL (`https://your-site.vercel.app`) into Render's `CORS_ORIGINS` variable, then redeploy Render.

---

## 5. Connected API Highlights (Already Wired in `public/site/app.js`)

When deploying the frontend on a different domain (Vercel → Render), update `API_BASE` in `public/site/app.js` from `'/api'` to `'https://your-render-app.onrender.com/api'`. All mutations use `credentials: 'include'` and `X-Requested-With: fetch`.

Key added operational endpoints:
- `POST /api/ai/capture-lead` — explicit 1-tap lead capture from RUTUILOVEX chat drawer (`source: 'ai_assistant'`).
- `GET /api/enquiries/staff-options` — active staff/admin names for assignment dropdowns (no emails or password hashes).
- `GET /api/enquiries/summary` — KPI counts (`total`, `newEnquiries`, `followUpsDueToday`, `overdueFollowUps`, `unassigned`).
- `GET /api/enquiries/export.csv` — formula-safe RFC-4180 CSV export honoring search/status/follow-up/assignee filters.

```javascript
const API_BASE = 'https://your-render-app.onrender.com/api';

// 1) Public Enquiry Submission
async function submitEnquiry(payload) {
  const res = await fetch(`${API_BASE}/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), // { name, phone, email, projectType, message }
  });
  return res.json();
}

// 2) RUTUILOVEX AI Assistant (Marathi / Hindi / English)
async function askRutuilovex(message, language = 'auto', sessionToken) {
  const res = await fetch(`${API_BASE}/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, language, sessionToken }),
  });
  return res.json();
}

// 3) Staff / Admin Login (HttpOnly Cookie)
async function portalLogin(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'fetch',
    },
    body: JSON.stringify({ email, password }),
  });
  return res.json();
}

// 4) Load Enquiries (Staff or Admin)
async function fetchEnquiries(search = '') {
  const qs = search ? `?search=${encodeURIComponent(search)}` : '';
  const res = await fetch(`${API_BASE}/enquiries${qs}`, {
    credentials: 'include',
  });
  return res.json();
}

// 5) Update Enquiry Status (Staff or Admin)
async function updateEnquiryStatus(id, status) {
  const res = await fetch(`${API_BASE}/enquiries/${id}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'fetch',
    },
    body: JSON.stringify({ status }),
  });
  return res.json();
}

// 6) Admin Dashboard Stats (Admin only)
async function fetchAdminStats() {
  const res = await fetch(`${API_BASE}/admin/stats`, {
    credentials: 'include',
  });
  return res.json();
}
```

---

## 6. Local Verification Checklist

Run locally with:

```bash
npm run test:api   # Runs automated API, Auth, RBAC, CSRF, and Groq proxy tests
npm run lint       # TypeScript type-check
npm run build      # Builds Vite + dist/server.js
npm start          # Starts production Express server
```
