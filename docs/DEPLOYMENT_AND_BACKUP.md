# Deployment, Environment Variables & Disaster Recovery Guide

## 1. Architecture Overview

- **Frontend Hosting**: Netlify (`client/` built to `client/dist`, plus `netlify/edge-functions/seo-meta.ts` for crawler-ready dynamic `<meta>`, Open Graph, Twitter Card & JSON-LD tags).
- **Backend API & Socket.IO**: Render (`server/`, Node.js `npm start`, health check at `/ready`).
- **Database**: MongoDB Atlas (M0/M10+ cluster).
- **Media Storage**: ImageKit (server-side signed uploads, responsive `f-auto,q-82` delivery).

---

## 2. Environment Variables Matrix

### Backend (`server/.env` / Render Environment Variables)

| Variable | Purpose | Required | Example Format | Scope |
|---|---|---|---|---|
| `NODE_ENV` | Runtime environment (`production` enforces strict secret checks) | Yes | `production` | Server-private |
| `PORT` | HTTP bind port (`0.0.0.0:$PORT`) | Yes | `5000` | Server-private |
| `MONGODB_URI` | MongoDB connection string | Yes | `mongodb+srv://<user>:<password>@cluster.mongodb.net/ssap_prod?retryWrites=true&w=majority` | Server-private |
| `JWT_ACCESS_SECRET` | Signs 15-min JWT access tokens (min 32 random chars) | Yes | `openssl rand -hex 32` | Server-private |
| `JWT_REFRESH_SECRET` | Signs 7-day httpOnly refresh cookies (min 32 random chars) | Yes | `openssl rand -hex 32` | Server-private |
| `JWT_ACCESS_EXPIRES_IN` | Access token lifetime | Optional | `15m` | Server-private |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime | Optional | `7d` | Server-private |
| `COOKIE_SECURE` | Require HTTPS on refresh cookie (`true` in prod) | Yes | `true` | Server-private |
| `COOKIE_SAME_SITE` | `none` for cross-domain Netlify↔Render cookies, `lax` for same-domain | Yes | `none` | Server-private |
| `FRONTEND_URL` | Canonical HTTPS public site URL used in `/sitemap.xml`, `/robots.txt`, and SEO meta | Yes | `https://shreeshayonaautopoint.in` | Server-private |
| `CORS_ORIGINS` | Comma-separated allowed browser & Socket.IO origins | Yes | `https://shreeshayonaautopoint.in,https://www.shreeshayonaautopoint.in` | Server-private |
| `PUBLIC_CACHE_TTL_MS` | In-memory public catalog/settings TTL in ms | Optional | `60000` | Server-private |
| `IMAGEKIT_PUBLIC_KEY` | ImageKit public key | For uploads | `public_xxxxxxxxxxxx` | Server-private |
| `IMAGEKIT_PRIVATE_KEY` | ImageKit private signing key | For uploads | `private_xxxxxxxxxxxx` | Server-private |
| `IMAGEKIT_URL_ENDPOINT` | ImageKit CDN endpoint | For uploads | `https://ik.imagekit.io/your_id` | Server-private |
| `IMAGEKIT_UPLOAD_FOLDER` | Base ImageKit folder | Optional | `/shree-shayona-auto-point` | Server-private |
| `SEED_ADMIN_NAME` | Initial Super Admin name (CLI seed only) | Setup only | `Owner Admin` | Setup CLI |
| `SEED_ADMIN_EMAIL` | Initial Super Admin email (CLI seed only) | Setup only | `admin@shreeshayonaauto.in` | Setup CLI |
| `SEED_ADMIN_PASSWORD` | Initial Super Admin password (CLI seed only) | Setup only | Strong 12+ char passphrase | Setup CLI |

> **Never commit real `.env` values to Git, and never prefix private secrets with `VITE_`.**

### Frontend (`client/.env` / Netlify Environment Variables)

| Variable | Purpose | Required | Example Format | Scope |
|---|---|---|---|---|
| `VITE_API_BASE_URL` | Public backend REST API base URL | Yes | `https://api.shreeshayonaautopoint.in/api/v1` | Client-public |
| `VITE_SOCKET_URL` | Socket.IO server origin | Yes | `https://api.shreeshayonaautopoint.in` | Client-public |
| `VITE_IMAGEKIT_URL_ENDPOINT` | ImageKit delivery CDN base | Optional | `https://ik.imagekit.io/your_id` | Client-public |
| `API_ORIGIN` | Backend origin used by Netlify Edge Function (`seo-meta.ts`) | Recommended | `https://api.shreeshayonaautopoint.in` | Edge-private |

---

## 3. Hosting Configuration Checklist

### Netlify (`netlify.toml`)
1. Connect Git repo; build command `npm ci && npm run build` inside `client/`, publish `client/dist`.
2. Update `https://YOUR-RENDER-BACKEND.onrender.com` placeholders in `netlify.toml` (`/sitemap.xml`, `/robots.txt`) to your live Render/custom API domain.
3. Set `API_ORIGIN` (plus `VITE_API_BASE_URL`, `VITE_SOCKET_URL`) in Netlify **Site settings → Environment variables**.
4. Verify custom domain TLS certificate and enable **Force HTTPS**.

### Render (`render.yaml`)
1. Deploy using `render.yaml` (`rootDir: server`, `startCommand: npm start`, `healthCheckPath: /ready`).
2. Populate secret env vars (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL`, `CORS_ORIGINS`, `IMAGEKIT_*`).
3. **Cold-start considerations (Free plan)**: Render free services spin down after 15 minutes of inactivity (causing ~25–50s first-request delay). React Query retries transient errors cleanly and enquiry `idempotencyKey` prevents duplicate leads if a user retries. For zero cold-start delays in showroom hours, upgrade Render to **Starter** or higher.

### MongoDB Atlas Security
1. Create a dedicated least-privilege application DB user (`readWrite` on the single production database only — not `atlasAdmin`).
2. Restrict **Network Access** IP allowlist to Render outbound IPs (available on paid Render tiers) rather than `0.0.0.0/0` wherever static outbound IPs are configured.
3. Run `npm run seed:admin` once manually against production; **never** run `npm run seed:demo` in production (the script refuses when `NODE_ENV=production`).

---

## 4. Custom Domain & HTTPS Checklist
- [ ] Domain DNS A/ALIAS/CNAME pointed to Netlify (`@` and `www`) and optional `api.` subdomain pointed to Render.
- [ ] SSL/TLS provisioned and HTTPS enforcement enabled on both Netlify and Render.
- [ ] `FRONTEND_URL` and `CORS_ORIGINS` updated to `https://` custom domain.
- [ ] `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none` (if `api.` and root domain differ) or `lax` (if proxied on same origin).
- [ ] Verify `https://<domain>/sitemap.xml`, `https://<domain>/robots.txt`, and `curl -A facebookexternalhit/1.1 https://<domain>/vehicles/<slug>` return dynamic `<meta>` tags.

---

## 5. Backup & Disaster Recovery Strategy

### A. Automated MongoDB Atlas Backups
- **Atlas M10+**: Enable **Cloud Backup** snapshots (daily snapshots retained 7–30 days) + **Continuous Cloud Backup / Point-in-Time Recovery (PITR)** for transactionally consistent restores.
- **Atlas M0 (Free tier)**: Automated cloud snapshots are not included; run a scheduled encrypted `mongodump` backup below.

### B. Manual Backup & Verification Commands (`mongodump` / `mongorestore`)
Protect generated archive files securely — they contain private buyer names, phone numbers, addresses, and full registration numbers.

```bash
# Full encrypted-transport gzip archive backup
mongodump --uri="$MONGODB_URI" --archive=ssap-backup-$(date +%F).gz --gzip

# Collection-level backup example (Sales + Vehicles)
mongodump --uri="$MONGODB_URI" --collection=sales --archive=ssap-sales-$(date +%F).gz --gzip
```

### C. Controlled Recovery Test (Never Overwrite Live Prod)
1. Spin up an isolated staging database URI (e.g., `ssap_restore_verify`).
2. Restore archive into staging:
   ```bash
   mongorestore --uri="$STAGING_MONGODB_URI" --archive=ssap-backup-YYYY-MM-DD.gz --gzip --drop
   ```
3. Verify record counts & integrity across collections (`vehicles`, `enquiries`, `sales`, `users`, `websitesettings`, `auditlogs`), plus verify ImageKit URLs inside `Vehicle.images` load properly.

### D. ImageKit Asset Consistency
- ImageKit stores original uploaded vehicle photographs; MongoDB stores `{ url, fileId, order, isMain }`.
- Vehicle soft-delete retains ImageKit assets so restored vehicles keep their photos intact; orphan files can be audited by comparing `Vehicle.images[].fileId` + `WebsiteSettings` images against ImageKit Media Library before manual purge.
