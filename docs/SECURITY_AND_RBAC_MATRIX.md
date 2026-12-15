# System Architecture, RBAC Matrix & Database Documentation

## 1. System Architecture Diagram

```mermaid
flowchart LR
  Customer["Customer Browser (Mobile / Desktop)"] -->|HTTPS| Netlify["Netlify Frontend + Edge SEO Function"]
  Netlify -->|REST JSON / Sitemap / SEO Meta| Render["Render Node.js + Express API"]
  Admin["Showroom Staff / Admin Browser"] -->|HTTPS + JWT + Socket.IO| Render
  Customer -->|Click-to-Chat URL| WhatsApp["WhatsApp App / wa.me"]
  Render -->|Mongoose TLS| Atlas["MongoDB Atlas (Primary DB)"]
  Render -->|Signed Uploads / CDN| ImageKit["ImageKit Media Storage"]
  Render -->|Real-time Events| SocketIO["Socket.IO (Authenticated Admin/Staff Rooms)"]
```

---

## 2. Role & Permission Matrix (`server/src/config/permissions.js`)

All permissions are strictly enforced on the backend by `requirePermission(...)` and resource-level staff ownership checks. Frontend route/menu hiding is purely UX convenience.

| Module / Capability | Super Admin (`super_admin`) | Admin (`admin`) | Staff (`staff`) |
|---|---|---|---|
| Dashboard Overview & Metrics | Full | Full | Assigned Enquiries + Stock Summary |
| Vehicles (Read) | Yes | Yes (incl. `purchasePrice` & full reg no.) | Yes (`vehicle:read`, non-sensitive) |
| Vehicles (Create / Edit / Delete / Restore / Publish) | Yes | Yes | No (`403`) |
| Brands & Categories (Read) | Yes | Yes | Yes |
| Brands & Categories (Create / Edit / Delete) | Yes | Yes | No (`403`) |
| Enquiries (View All & Assign/Reassign Staff) | Yes | Yes | No — **Assigned Only** |
| Enquiries (Update Status / Notes / Follow-ups) | Yes | Yes | Yes (Assigned Enquiries Only) |
| Enquiries (Reopen Closed/Converted Leads) | Yes | Yes | No (`403`) |
| Enquiries (Delete / Export All) | Yes | Yes | Export Assigned Only; Delete `403` |
| Sales (View, Record, Export, Reverse) | Yes | Yes | No (`403`) |
| Reports (All 10 JSON/CSV/XLSX/PDF Reports) | Yes | Yes | No (`403`) |
| CMS Website Content & Settings | Yes | Yes | No (`403`) |
| Staff & Admin User Management | Yes | No (`403`) | No (`403`) |
| Audit Logs | Yes | No (`403`) | No (`403`) |

---

## 3. Core MongoDB Collections & Indexes

| Collection | Key Relationships | Critical Indexes |
|---|---|---|
| `users` | Referenced by `Enquiry.assignedTo`, `Sale.soldBy`, `AuditLog.actor` | `email` (unique), `{ role, isActive, isDeleted }` |
| `brands` / `categories` | Referenced by `Vehicle.brand`, `Vehicle.category` | `slug` (unique), `{ isDeleted, isActive, order }` |
| `vehicles` | `brand`, `category`, `createdBy` | `slug` (unique), `{ status, isPublished, isDeleted, createdAt }`, `{ brand, category, status, isPublished }`, `{ price }`, `{ manufactureYear }`, `{ kmDriven }` |
| `enquiries` | `vehicle`, `assignedTo`, `assignedBy`, `linkedSale` | `enquiryId` (unique), `idempotencyKey` (unique sparse), `{ mobile, vehicle, createdAt }`, `{ status, createdAt }`, `{ assignedTo, status, followUpAt }`, `{ followUpAt, isDeleted }` |
| `sales` | `vehicle`, `enquiry`, `soldBy`, `reversedBy` | `saleId` (unique), `vehicle` (unique partial `{ isDeleted: false, isReversed: false }`), `{ isDeleted, isReversed, saleDate }`, `{ soldBy, saleDate }` |
| `notifications` | `recipients[]`, `readBy[].user` | `{ targetRoles, createdAt }`, `{ recipients, createdAt }`, `dedupeKey` (unique sparse) |
| `auditlogs` | `actor` | `{ entity, entityId, createdAt }`, `{ createdAt }` |
| `websitesettings` | Singleton (`singletonKey: "main"`) | `singletonKey` (unique) |
| `counters` | Atomic sequences (`enquiry_YYYY`, `sale_YYYY`) | `key` (unique) |
| `joblocks` | Multi-instance cron coordination lock | `key` (unique), `lockedUntil` TTL (`0`) |

---

## 4. Security & Dependency Audit Notes

- **Security Controls**: Helmet CSP + `X-Frame-Options: DENY` + HSTS (prod), strict CORS origin allowlist, Mongo query sanitization (`express-mongo-sanitize`), recursive XSS string sanitization (`xss`), Zod `.strict()` schema validation, `bcryptjs` password hashing + account lockout (5 attempts / 15m), 15m JWT access token + 7d `httpOnly` cookie rotation, per-route rate limiters, private projection (`select: false` on full reg no., purchase price, buyer private details), CSV/Excel formula injection prefixing (`'`).
- **Dependency Audit Status (`npm audit --omit=dev`)**:
  - `server/`: `npm audit` reports advisories in pinned legacy-compatible trees (`mongoose@7.x` -> `mongodb`, `exceljs@4.4` -> `archiver`/`unzipper`/`glob`, `zod@3.x`). Upgrading `mongoose` to v9 / `exceljs` / `zod@4` requires major breaking API migrations outside Phase 7 stabilization; `mongoose@7` SRV usage should always verify Atlas TLS hostnames in `MONGODB_URI`, and `exceljs` is used strictly for outbound generation (never parsing untrusted uploaded zip/xlsx archives).
  - `client/`: `npm audit` reports `react-router-dom@6` and `zod@3` advisories where automated fix proposes breaking major bumps (`react-router-dom@7`, `zod@4`). Mitigated via strict server-side validation and internal `<Link>` routing without user-controlled redirect paths.
