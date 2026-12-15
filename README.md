# Shree Shayona Auto Point — Digital Showroom & Dealership Management System

Complete production platform for **Shree Shayona Auto Point**, a second-hand two-wheeler (motorcycles & scooters) dealership in **Katargam, Surat, Gujarat, India** (operating since 1996).

> **Business Rule:** All deals close in person at the showroom—online checkout and online payment processing are intentionally excluded. Customers can browse, filter, compare, and enquire without creating an account.

---

## Repository Structure

```text
/
├── client/                  # React 18 + Vite + TypeScript + Tailwind CSS + Radix UI
├── server/                  # Node.js + Express + MongoDB/Mongoose + Socket.IO + PDF/XLSX
├── netlify/edge-functions/  # Dynamic crawler SEO/OG/JSON-LD meta injector for Netlify
├── e2e/                     # Playwright E2E test specifications & config
├── docs/
│   ├── API_PLAN.md
│   ├── DEPLOYMENT_AND_BACKUP.md
│   ├── SECURITY_AND_RBAC_MATRIX.md
│   └── OWNER_ADMIN_GUIDE.md
├── netlify.toml
├── render.yaml
└── README.md
```

---

## Tech Stack

- **Frontend**: React 18, Vite 4, TypeScript, Tailwind CSS, Radix UI primitives, React Router (code-split routes), TanStack Query, Redux Toolkit (UI/compare/recently viewed), Axios, React Hook Form + Zod, Framer Motion, Socket.IO Client.
- **Backend**: Node.js, Express 4, MongoDB + Mongoose 7, JWT (`15m` access token + `httpOnly` `7d` refresh cookie), `bcryptjs`, Zod, Helmet (CSP/HSTS), Compression, `express-rate-limit`, `express-mongo-sanitize`, `xss`, Socket.IO, `exceljs`, `pdfkit`, `node-cron`.
- **Media & Hosting**: ImageKit (server-signed uploads), Netlify (frontend + Edge SEO), Render (backend API), MongoDB Atlas.

---

## Local Development Setup

### 1. Prerequisites
- Node.js `>=16.20.2` (Node 18/20/22 LTS recommended)
- Running MongoDB instance (`mongodb://127.0.0.1:27017` or MongoDB Atlas URI)
- ImageKit keys (optional for local browse; required for image uploads)

### 2. Backend Setup (`server/`)
```bash
cd server
npm install
cp .env.example .env
# Edit server/.env with MONGODB_URI, JWT secrets, CORS_ORIGINS, FRONTEND_URL, and ImageKit keys
npm run seed:admin       # Creates initial Super Admin from SEED_ADMIN_* env vars
npm run seed:demo        # Dev-only realistic catalog (refuses to run in NODE_ENV=production)
npm run dev              # Starts API + Socket.IO + Follow-up cron on http://localhost:5000
```

### 3. Frontend Setup (`client/`)
```bash
cd client
npm install
cp .env.example .env
npm run dev              # Starts Vite dev server on http://localhost:5173
```

---

## Production Build & Testing Commands

- **Backend Unit & Integration Tests (Jest + Supertest)**:
  ```bash
  cd server
  npm test
  ```
- **Frontend TypeScript Check & Production Bundle**:
  ```bash
  cd client
  npm run build
  ```
- **Playwright End-to-End Tests** (requires `@playwright/test` installed & Chromium browser):
  ```bash
  npx playwright test
  ```

---

## Production Deployment (GitHub + Render + Netlify + MongoDB Atlas)

### 1. Backend on Render (`render.yaml` / `server/`)
- **Root Directory:** `server`
- **Build Command:** `npm ci`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/v1/health`
- **Required Env Vars:** `NODE_ENV=production`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, `FRONTEND_URL`, `CLIENT_URL`, `CORS_ORIGINS`, `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT`

### 2. Frontend on Netlify (`netlify.toml` / `client/`)
- **Base Directory:** `client`
- **Build Command:** `npm ci && npm run build`
- **Publish Directory:** `dist` (relative to `client`, or `client/dist` from repo root)
- **Required Env Vars:** `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1` (or `VITE_API_URL=https://<your-render-service>.onrender.com`), `VITE_SOCKET_URL=https://<your-render-service>.onrender.com`, `API_ORIGIN=https://<your-render-service>.onrender.com`, `VITE_IMAGEKIT_URL_ENDPOINT`

---

## Documentation Index
- **API Endpoints**: [docs/API_PLAN.md](docs/API_PLAN.md)
- **Role Matrix, Architecture Diagram & DB Indexes**: [docs/SECURITY_AND_RBAC_MATRIX.md](docs/SECURITY_AND_RBAC_MATRIX.md)
- **Deployment, Environment Variables & Disaster Recovery**: [docs/DEPLOYMENT_AND_BACKUP.md](docs/DEPLOYMENT_AND_BACKUP.md)
- **Showroom Owner Daily Operations Manual**: [docs/OWNER_ADMIN_GUIDE.md](docs/OWNER_ADMIN_GUIDE.md)
