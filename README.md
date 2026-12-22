# Shree Shayona Auto Point — Digital Showroom & Dealership Management System

Complete production platform for **Shree Shayona Auto Point**, a new and second-hand two-wheeler (motorcycles & scooters) dealership in **Katargam, Surat, Gujarat, India** (operating since 1996).

> **Business Rule:** All deals are finalized face-to-face at the showroom — online checkout and online payment processing are intentionally excluded. Visitors can browse, filter, compare, download PDF catalogues, and submit enquiries without creating an account.

---

## Key Features

### Public Showroom (`client/`)
- **Vehicle Discovery & Comparison**: Search, multi-select brand/category/fuel/ownership filters, range sliders, sorting, grid/list views, similar vehicles, and side-by-side 3-vehicle compare.
- **Dynamic PDF Catalogue Download**: Generates and downloads `Shree-Shayona-Auto-Point-Vehicle-Catalogue.pdf` directly from live MongoDB inventory via `GET /api/v1/public/vehicles/catalogue.pdf` (A4 multi-page layout with showroom logo, specs, prices, and descriptions; excludes sold/unpublished stock).
- **Enquiry & WhatsApp Integration**: Vehicle enquiries, general contact, callback requests, duplicate/honeypot protection, and click-to-chat WhatsApp integration powered by centralized dealership settings.
- **Theme, Logo & Section Control**: Supports 4 database-persisted themes (`Default Red`, `Dark Premium`, `Light Modern`, `Sporty`), 3 logo display modes (`Logo Only`, `Wordmark Only`, `Both`), granular section visibility, native JS `IntersectionObserver` scroll animations, and public Maintenance Mode screen.

### Admin & Staff Portal (`/admin`)
- **Inventory & Media Management**: Full CRUD lifecycle, draft/publish toggles, soft-delete/restore, bulk actions, private fields (`registrationNumberFull`, `purchasePrice`), and ImageKit multi-image uploads.
- **Enquiry CRM & Sales Register**: Assigned/all lead views, follow-up scheduler, private notes, real-time Socket.IO alerts, showroom sale recording with automatic stock hiding, sale reversal, and CSV/XLSX/PDF exports.
- **Advanced CMS (`/admin/content`)**: Draft/Publish workflow, logo modes, theme picker, 16 section visibility toggles, and real-time live preview.
- **Roles & Individual User Permissions (`/admin/settings/roles`)**: 5 seeded default role templates (`super_admin`, `admin`, `manager`, `staff`, `viewer`), custom role CRUD, plus individual per-user permission overrides with Reset to Role Defaults, self-edit protection, and full backend enforcement.
- **Maintenance Mode & Audit Logs**: DB-backed maintenance toggle with Super Admin / `maintenance.bypass` preview access and comprehensive security audit trail.

---

## Repository Structure

```text
/
├── client/                  # React 18 + Vite + TypeScript + Tailwind CSS + Radix UI
├── server/                  # Node.js + Express + MongoDB/Mongoose + Socket.IO + PDFKit/ExcelJS
├── netlify/edge-functions/  # Dynamic crawler SEO/OG/JSON-LD meta injector for Netlify
├── e2e/                     # Playwright E2E test specifications
├── docs/
│   ├── API_PLAN.md
│   ├── CRM_ENQUIRY_WORKFLOW.md
│   ├── DEPLOYMENT_AND_BACKUP.md
│   ├── SECURITY_AND_RBAC_MATRIX.md
│   └── OWNER_ADMIN_GUIDE.md
├── .gitignore
├── netlify.toml
├── render.yaml
├── package.json
└── README.md
```

---

## Tech Stack

- **Frontend**: React 18, Vite 4, TypeScript, Tailwind CSS, Radix UI primitives, React Router, TanStack Query, Redux Toolkit, Axios, React Hook Form + Zod, Framer Motion, Socket.IO Client.
- **Backend**: Node.js, Express 4, MongoDB + Mongoose 7, JWT (`15m` access token + `httpOnly` `7d` refresh cookie), `bcryptjs`, Zod, Helmet, Compression, `express-rate-limit`, `express-mongo-sanitize`, `xss`, Socket.IO, `exceljs`, `pdfkit`, `node-cron`.
- **Media & Hosting**: ImageKit (server-signed uploads), Netlify (frontend + Edge SEO), Render (backend API), MongoDB Atlas.

---

## Local Development Setup

### 1. Prerequisites
- Node.js `>=16.20.2` (Node 18/20/22 LTS recommended)
- MongoDB (`mongodb://127.0.0.1:27017` or MongoDB Atlas cluster URI)
- ImageKit credentials (optional for local browsing; required for uploading images)

### 2. Backend Setup (`server/`)
```bash
cd server
npm install
cp .env.example .env
# Update server/.env with your MONGODB_URI, JWT secrets, CORS_ORIGINS, and ImageKit keys
npm run seed:admin       # Creates initial Super Admin from SEED_ADMIN_* env vars
npm run seed:catalog     # Seeds Motorcycle & Scooter categories + brands
npm run dev              # Connects to MongoDB first, then starts API on http://localhost:5200
```

> **Windows Port Note:** Render uses `process.env.PORT` automatically in production. On Windows local dev, port `5000` can fall within Hyper-V/WinNAT excluded ranges (`4914-5013`), causing `EACCES`. `server/.env.example` defaults to `PORT=5200` (`LOCAL_PORT=5200`) to avoid this cleanly.

### 3. Frontend Setup (`client/`)
```bash
cd client
npm install
cp .env.example .env
npm run dev              # Starts Vite dev server on http://localhost:5173
```

---

## Testing & Build Verification Commands

- **Backend Unit & Integration Tests (Jest + Supertest)**:
  ```bash
  cd server
  npm test
  ```
- **Frontend TypeScript Check & Production Bundle**:
  ```bash
  cd client
  npx tsc --noEmit && npm run build
  ```
- **Playwright End-to-End Tests** (requires Node 20+ & `@playwright/test`):
  ```bash
  npx playwright test
  ```

---

## Production Deployment (GitHub + Render + Netlify + MongoDB Atlas)

### 1. Backend on Render (`render.yaml` / `server/`)
- **Root Directory:** `server`
- **Build Command:** `npm ci`
- **Start Command:** `npm start`
- **Health Check Path:** `/ready`
- **Required Env Vars:** `NODE_ENV=production`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, `FRONTEND_URL`, `CORS_ORIGINS`, `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT`

### 2. Frontend on Netlify (`netlify.toml` / `client/`)
- **Base Directory:** `client`
- **Build Command:** `npm ci && npm run build`
- **Publish Directory:** `dist`
- **Required Env Vars:** `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1`, `VITE_SOCKET_URL=https://<your-render-service>.onrender.com`, `API_ORIGIN=https://<your-render-service>.onrender.com`, `VITE_IMAGEKIT_URL_ENDPOINT`

---

## Documentation Index
- **API Endpoints**: [docs/API_PLAN.md](docs/API_PLAN.md)
- **CRM Workflow**: [docs/CRM_ENQUIRY_WORKFLOW.md](docs/CRM_ENQUIRY_WORKFLOW.md)
- **Role Matrix, Architecture & DB Indexes**: [docs/SECURITY_AND_RBAC_MATRIX.md](docs/SECURITY_AND_RBAC_MATRIX.md)
- **Deployment, Environment Variables & Disaster Recovery**: [docs/DEPLOYMENT_AND_BACKUP.md](docs/DEPLOYMENT_AND_BACKUP.md)
- **Showroom Owner Operations Manual**: [docs/OWNER_ADMIN_GUIDE.md](docs/OWNER_ADMIN_GUIDE.md)
