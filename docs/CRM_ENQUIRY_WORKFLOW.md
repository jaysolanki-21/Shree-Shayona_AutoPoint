# SHREE SHAYONA AUTO POINT (SSAP) — Complete CRM Enquiry Workflow & Technical Reference

This document describes the verified, end-to-end architecture, security model, data lifecycle, and operational workflows of the **Enquiry CRM** module in SHREE SHAYONA AUTO POINT (`server/` + `client/`).

Every feature below reflects the actual codebase implementation, explicitly marking what is **Fully implemented**, **Partially implemented**, **UI only**, **Not implemented**, or **Requires external integration**.

---

## 1. Purpose & Business Context

SHREE SHAYONA AUTO POINT is a two-wheeler dealership in Katargam, Surat, Gujarat (`+91 80008 77000`, open daily 10:00 AM – 8:00 PM). The application serves as a digital showroom and dealership CRM:
- **No online checkout or online payments exist.** Customers browse available and reserved two-wheelers online, compare models, submit enquiries/callback requests, or initiate WhatsApp click-to-chat, and complete inspections/deals physically at the showroom.
- Every customer enquiry and showroom deal is stored in MongoDB (`Enquiry`, `Sale`, `Notification`, `AuditLog`) with strict backend RBAC separating **Owner Admin (`super_admin` / `admin`)** and **Showroom Staff (`staff`)**.

**Status:** Fully implemented.

---

## 2. Enquiry Sources & Types

### Enquiry Types (`Enquiry.type`)
| Value | Channel / Source | Requires Customer Name & +91 Mobile? | Treated as Lead in Default CRM View? | Status |
|---|---|---|---|---|
| `vehicle_enquiry` (legacy alias `vehicle`) | Public Vehicle Detail enquiry form (`POST /api/enquiries/vehicle` or `POST /api/enquiries`) or Admin manual entry | Yes (`2–80` chars, `^[6-9]\d{9}$`) | Yes | Fully implemented |
| `contact` | Public Contact page form (`POST /api/enquiries/contact`) or Admin manual entry | Yes | Yes | Fully implemented |
| `callback` | Callback modal / widget (`POST /api/enquiries/callback`) with `preferredTimeSlot` | Yes | Yes | Fully implemented |
| `whatsapp_click` | WhatsApp button click tracker (`POST /api/enquiries/whatsapp-click`, `isWhatsAppClick: true`) | No (anonymous event) | Excluded by default (`includeWhatsappClicks=false`), visible under the **WhatsApp Clicks** tab | Fully implemented |

### Source Metadata (`Enquiry.source`)
- `channel`: `'website' | 'whatsapp' | 'walk_in' | 'phone' | 'admin'`
- `pageType`: `'home' | 'inventory' | 'vehicle_detail' | 'contact' | 'other'`
- `pageUrl`, `referrer`, `campaign`, `clickSource` (`'floating_button' | 'vehicle_detail' | 'contact_page' | 'other'`)

**Important business distinction:** `whatsapp_click` logs a client click-to-chat trigger (`https://wa.me/918000877000`) for showroom analytics only. The system **never claims** a WhatsApp message was sent, delivered, or read via WhatsApp Business API (**Requires external integration** if two-way WhatsApp API webhooks are desired in the future).

---

## 3. Data Model (`server/src/models/Enquiry.js`)

### Core Fields
- `enquiryId`: String, unique, indexed (e.g., `SAS-2026-00001`).
- `type`: `'vehicle_enquiry' | 'vehicle' | 'contact' | 'callback' | 'whatsapp_click'`.
- `status`: `'New' | 'Contacted' | 'Follow-up' | 'Follow-up Required' | 'Interested' | 'Negotiation' | 'Converted' | 'Closed' | 'Closed / Lost' | 'Not Interested' | 'Spam'`.
- Customer fields: `customerName`, `mobile`, `email` (plus synchronized legacy `customer: { name, mobile, email }` via `pre('validate')` hook).
- `message`, `preferredContact` (`'Phone' | 'WhatsApp' | 'Email'`), `preferredTimeSlot` (`'Morning' | 'Afternoon' | 'Evening' | 'Any time' | ''`).
- Vehicle linkage:
  - `vehicle`: `ObjectId` ref `'Vehicle'` (`null` for general contact/callback).
  - `vehicleSnapshot`: `{ title, brand, model, year, slug, priceAtEnquiry, thumbnailUrl }` — preserves historical vehicle title & asking price even if the vehicle is later edited or sold.
- Ownership & workflow fields:
  - `assignedTo`, `assignedBy` (`ObjectId` ref `'User'`), `assignedAt` (`Date`).
  - `followUpAt` (`Date`), `followUps[]` (subdocuments with `_id`, `scheduledAt`, `note`, `status: 'pending' | 'completed' | 'missed' | 'rescheduled'`, `assignedTo`, `createdBy`, `completedAt`, `completedBy`, `completionNote`, `rescheduledTo`, `reminderSentAt`, `createdAt`).
  - `notes[]` (subdocuments `{ _id, text, by, at }`).
  - `linkedSale` (`ObjectId` ref `'Sale'`), `convertedAt` (`Date`).
  - `history[]` (chronological `{ action, details, by, at }` subdocuments).
- Abuse / Soft-delete fields:
  - `ipHash` (`select: false`), `userAgent` (`select: false`), `idempotencyKey` (`unique, sparse`), `duplicateKey`, `isWhatsAppClick`, `isDemo`, `isDeleted`, `deletedAt`, `createdAt`, `updatedAt`.

### Indexes
- `{ enquiryId: 1 }` (unique)
- `{ idempotencyKey: 1 }` (`unique: true, sparse: true`)
- `{ mobile: 1, vehicle: 1, createdAt: -1 }`
- `{ type: 1, createdAt: -1 }`
- `{ status: 1, createdAt: -1 }`
- `{ createdAt: -1 }`
- `{ vehicle: 1, createdAt: -1 }`
- `{ assignedTo: 1, status: 1, followUpAt: 1 }`

**Status:** Fully implemented.

---

## 4. Public Enquiry Submission Flow

### Endpoints (`server/src/routes/enquiryPublicRoutes.js`)
- `POST /api/enquiries/vehicle` (`vehicleEnquiryLimiter` — 10 req / 15 min)
- `POST /api/enquiries/contact` (`contactEnquiryLimiter` — 8 req / 15 min)
- `POST /api/enquiries/callback` (`callbackEnquiryLimiter` — 6 req / 15 min)
- `POST /api/enquiries/whatsapp-click` (`whatsappClickLimiter` — 60 req / 15 min)
- `POST /api/enquiries` (`publicEnquiryLimiter` — legacy unified endpoint)

### Validation & Spam/Abuse Protections (`server/src/validators/enquiryValidator.js`)
1. Strict Zod schemas (`.strict()` rejects unexpected fields).
2. Mobile validated strictly as `^[6-9]\d{9}$` (frontend displays `+91` prefix).
3. `honeypot`: non-empty honeypot immediately throws `400 Unable to process submission`.
4. Vehicle availability check: `vehicleId` must reference a non-deleted, `isPublished: true`, `status: { $in: ['available', 'reserved'] }` vehicle. Enquiries on **reserved** vehicles succeed; sold/unpublished vehicles return `404`.
5. **Two-layer duplicate protection:**
   - **Idempotency key:** Matching `idempotencyKey` returns the existing enquiry cleanly (`duplicate: true`) and catches concurrent Mongo `11000` collisions.
   - **10-minute duplicate window (`DUPLICATE_WINDOW_MS = 10 * 60 * 1000`):** Same `mobile` + `type` (+ `vehicle` for vehicle enquiries) while not in closed statuses (`Closed`, `Closed / Lost`, `Not Interested`, `Spam`) returns the existing open enquiry instead of creating duplicate CRM tickets.

**Status:** Fully implemented.

---

## 5. Reference ID Generation (`enquiryId`)

- Generated via atomic MongoDB `Counter.nextSequence('enquiry_<YEAR>')` (`findOneAndUpdate` `$inc`).
- Format: `SAS-<YEAR>-<5-digit zero-padded sequence>`, e.g., `SAS-2026-00001`.
- Safe under concurrent requests and enforces uniqueness via DB unique index.

**Status:** Fully implemented.

---

## 6. Real-Time Admin Notifications & Socket.IO

- Upon new customer enquiry submission (`notifyAdminsSafe`), persistent `Notification` documents are created for `super_admin` and `admin` roles, and Socket.IO emits `'enquiry:new'` to rooms `role:super_admin` and `role:admin`.
- When assigned (`assignEnquiry`), a targeted `'enquiry_assigned'` notification is created for `assignedTo` and `'enquiry:assigned'` / `'enquiry:updated'` events are emitted.
- In-app notifications use an interactive bell dropdown in `AdminLayout` with unread badge count, optional subtle Web Audio chime (`soundEnabled` persisted per user), and React Query cache invalidation.
- **Note:** Automated Email/SMS/WhatsApp Business API push alerts to external phones are **Not implemented / Requires external integration**; alerts operate inside the Admin/Staff portal via MongoDB `Notification` + Socket.IO.

**Status:** Fully implemented (in-app + Socket.IO); external SMS/Email/WA API push **Not implemented / Requires external integration**.

---

## 7. Authentication, Session Refresh (F5 Persistence) & Cookie Lifecycle

- **Login (`POST /api/v1/auth/login`):** Validates email + bcrypt password hash (`12` rounds), checks `isActive` and lock state (`MAX_LOGIN_ATTEMPTS=5`, `LOGIN_LOCK_MINUTES=15`), returns short-lived JWT access token (`JWT_ACCESS_EXPIRES_IN=15m`, stored in memory in `adminClient.ts` — never `localStorage`), and sets `httpOnly` cookie `ssap_refresh_token` scoped to `path: '/api/v1/auth'` (`sameSite: 'lax'`, `secure: env.cookie.secure`, maxAge 7 days).
- **F5 / Page Refresh Restoration:**
  - `AdminAuthProvider` invokes `adminService.refresh()` -> shared singleton `requestSessionRefresh()` in `adminClient.ts` while rendering `"Verifying session..."` (`isLoading: true`) so `AdminLayout` waits before redirecting.
  - Both `adminService.refresh()` and `adminClient`'s 401 response interceptor share the same in-flight `refreshPromise`, preventing React 18 `<StrictMode>` double-mounts or concurrent 401 retries from firing duplicate refresh calls.
  - `/api/v1/auth/refresh` uses dedicated `refreshLimiter` (60/15m, separate from `authLimiter` 10/15m login limit).
  - Server-side `authService.refreshSession` rotates refresh tokens safely with per-key in-flight coalescing (`inFlightRefreshMap`) + a 5-second same-User-Agent concurrency grace cache (`recentRotationCache`) to prevent Mongoose `VersionError` or false reuse-wipe on simultaneous multi-tab refreshes, while revoking all sessions on genuine token replay (>5s or different User-Agent).
- **Route Redirect Memory:** Unauthenticated hits on deep routes (e.g. `/admin/enquiries/:id`) pass `state.from` to `/admin/login` and redirect back after login.

**Status:** Fully implemented.

---

## 8. Role-Based Access Control (RBAC) & Staff Ownership

Defined centrally in `server/src/config/permissions.js` and enforced on every backend route via `authenticate` + `requirePermission`:

| Role | Enquiry List Scope | View Detail (`GET /enquiries/:id`) | Assign Staff | Status Update | Notes & Follow-ups | Reopen Closed/Converted | Record Sale / Export Reports |
|---|---|---|---|---|---|---|---|
| `super_admin` (`*`) | All enquiries | All (`200`) | Yes (`enquiry:assign`) | Yes (`enquiry:write`) | Yes | Yes (`enquiry:reopen`) | Yes |
| `admin` | All enquiries | All (`200`) | Yes (`enquiry:assign`) | Yes (`enquiry:write`) | Yes | Yes (`enquiry:reopen`) | Yes |
| `staff` | **Only** `assignedTo == user._id` (`buildEnquiryFilter`) | **Only** own assigned (`200`), else `403` (`ensureStaffAccess`) | No (`403`) | Only own assigned (`enquiry:status:assigned`) | Only own assigned (`enquiry:note`, `enquiry:followup`) | No (`403`) | No (`403`) |

- **Lookup Consistency:** `GET /api/admin/enquiries/:id` and `/history` accept either MongoDB `_id` OR `SAS-YYYY-NNNNN` (`enquiryId`), while `ensureStaffAccess` safely extracts `assignedTo._id` when populated.
- **UI Error Distinction:** `AdminEnquiryDetailPage` preserves HTTP `status` from `adminClient` and clearly distinguishes `403 Access Denied`, `404 Not Found`, and transient retryable network errors.

**Status:** Fully implemented.

---

## 9. CRM Listing, Filtering, Search, Sorting & Views (`/admin/enquiries`)

- **Table View (`md:block`) & Mobile Cards (`md:hidden`):** Server-paginated (`limit=20`), horizontal table scroll contained strictly inside Card bounds without page overflow; mobile displays stacked touch-friendly cards with direct links and `tel:` call buttons.
- **Kanban Board View (`view=kanban`):** 8 columns (`New`, `Contacted`, `Follow-up`, `Interested`, `Negotiation`, `Converted`, `Closed / Lost`, `Spam`, `limit=100`) with drag-and-drop status transitions (blocking direct drag to `Converted`, instructing staff/admin to convert via Sale workflow). Note: columns beyond 100 total matching items would require narrowing filters (`limit=100`).
- **Filters & URL Sync:** `type` tabs, `Today's Follow-ups` quick-filter toggle pill with live IST count, `Today's Follow-ups (IST)` spotlight cards (Call / WhatsApp / Quick View), `search` (350ms debounce across `enquiryId`, `customerName`, `mobile`, vehicle title/brand/model), `status`, `assignedTo` / `unassigned` (for Admin), `followUpDue` (`today | overdue | upcoming | scheduled`, enabled for both Admin and Staff), `sort`, `from`/`to` date pickers, and Clear Filters button.
- **Quick View Dialog:** Slide-up/modal summary with Quick Follow-up save (using local time input conversion), status change, staff assignment, notes, and Open Full Page link.

**Status:** Fully implemented.

---

## 10. Enquiry Detail Page (`/admin/enquiries/:id`)

- Header with status badge, created timestamp (IST), channel, Call (`tel:+91...`), Open WhatsApp (`wa.me/91...` prefilled with enquiry ID & vehicle), and **Mark Sold / Convert** CTA (when user has `sale:write`, vehicle exists, vehicle not sold, and no `linkedSale`).
- Customer Info card with copyable `enquiryId` & mobile number (`+91` formatted), email, preferred contact & callback slot, and wrapped customer message.
- Safe Vehicle Snapshot card showing title, asking price at enquiry time, thumbnail, current live vehicle status, and link to public listing if not sold.
- Linked Sale banner once converted (`SAS-SALE-...`, final price, payment method, sale date).
- Follow-up Scheduler + pending/completed/rescheduled/missed cards + Private Notes + Pipeline Status + Assignment Card + Chronological Activity Timeline.

**Status:** Fully implemented.

---

## 11. Manual Admin Enquiry Creation

- **Backend:** `POST /api/admin/enquiries` (`createAdminEnquiry`) is **Fully implemented** for walk-in / phone / admin-entered leads (requires `enquiry:write`, validates `createAdminEnquirySchema`, supports `assignedTo`, `vehicleId`, `followUpAt`).
- **Frontend UI:** Currently no dedicated "+ Add Walk-in / Manual Enquiry" modal button is exposed on `AdminEnquiriesPage` (**Not implemented in UI**; API endpoint exists and works directly via backend).

**Status:** Backend **Fully implemented**; Admin UI trigger **Not implemented**.

---

## 12. Pipeline Status Transitions & Reopening Rules

- Canonical 8 CRM statuses exposed on detail/Kanban UI: `New`, `Contacted`, `Follow-up`, `Interested`, `Negotiation`, `Converted`, `Closed / Lost`, `Spam` (with backward-compatible support in backend/filter dropdowns for legacy `Follow-up Required`, `Closed`, `Not Interested`).
- Rules enforced in `enquiryService.updateEnquiryStatus`:
  1. Direct transition to `Converted` without `enquiry.linkedSale` throws `400 Bad Request` (`"Enquiry can only be marked Converted through the Vehicle Sale workflow."`).
  2. Reopening a closed/converted/spam enquiry requires `enquiry:reopen` (`admin` / `super_admin`); `staff` receives `403`.
  3. Every transition appends a `STATUS_CHANGE` entry to `enquiry.history` and `AuditLog`, and emits Socket.IO `enquiry:updated`.

**Status:** Fully implemented.

---

## 13. Staff Assignment & Reassignment

- Only roles with `enquiry:assign` (`super_admin`, `admin`) can list active assignable users (`GET /api/admin/enquiries/staff-options`) and assign/reassign/unassign leads (`PATCH /api/admin/enquiries/:id/assign`).
- Target user is verified active and non-deleted.
- Records `ASSIGNED` / `REASSIGNED` / `UNASSIGNED` in `enquiry.history`, creates `AuditLog`, emits Socket.IO events, and sends persistent `enquiry_assigned` notification to the new assignee.

**Status:** Fully implemented.

---

## 14. Follow-Up Scheduling & IST Reminder Scheduler

- **Endpoints:**
  - `PATCH /api/admin/enquiries/:id/follow-up` (legacy single-date quick update — marks prior pending entries `rescheduled` and appends a `followUps[]` entry).
  - `POST /api/admin/enquiries/:id/follow-ups` (schedules entry with note & optional assignee).
  - `PATCH /api/admin/enquiries/:id/follow-ups/:followUpId` (`action: 'complete' | 'reschedule' | 'miss'`, recalculates `enquiry.followUpAt` to next pending date on completion).
- **Timezone Handling:** All IST day bounds use UTC+05:30 (`getISTDayRange`, `getISTEndOfToday`, `getISTDayBounds`), and UI formats timestamps using `Asia/Kolkata` (`formatDateTimeIST`).
- **Scheduler (`server/src/jobs/followUpScheduler.js`):** Periodic background check (`node-cron` + Mongo distributed `JobLock`) scans open enquiries with `followUpAt <= endOfTodayIST` and creates deduplicated daily `follow_up_due` notifications (`dedupeKey` per enquiry per IST day) + emits `followup:due` over Socket.IO.

**Status:** Fully implemented.

---

## 15. Private Internal Notes & Activity Timeline

- **Private Notes (`POST /api/admin/enquiries/:id/notes`):** Never exposed on any public endpoint. Stored in `enquiry.notes[]` with author (`by`) and timestamp (`at`), plus a `NOTE_ADDED` entry in `enquiry.history[]` and `AuditLog`.
- **Activity Timeline (`enquiry.history[]` & `GET /api/admin/enquiries/:id/history`):** Tracks `ENQUIRY_CREATED`, `WHATSAPP_CLICK_LOGGED`, `ASSIGNED`, `REASSIGNED`, `UNASSIGNED`, `STATUS_CHANGE`, `NOTE_ADDED`, `FOLLOWUP_SCHEDULED`, `FOLLOWUP_RESCHEDULED`, `FOLLOWUP_COMPLETED`, `FOLLOWUP_MISSED`, `FOLLOWUP_CLEARED`, `SALE_CREATED`, `CONVERTED_TO_SALE`, `SALE_REVERSED`, and `ENQUIRY_DELETED`.
- **UI Note:** Quick View dialog displays enquiry details, notes, follow-up date, status & assignment; the full chronological Activity Timeline renders on `/admin/enquiries/:id`.

**Status:** Fully implemented.

---

## 16. Showroom Sale Conversion & Reversal Workflow

- Triggered from `AdminEnquiryDetailPage` ("Mark Sold / Convert" -> `SaleFormDialog`) or `AdminSalesPage` via `POST /api/admin/sales` (`saleService.recordSale`).
- Uses optional MongoDB transaction (`runWithOptionalTransaction` with standalone fallback) + atomic conditional `Vehicle.findOneAndUpdate({ status: { $ne: 'sold' } }, { status: 'sold', isPublished: false })` to prevent duplicate/concurrent sales (`409 Conflict`).
- Validates `finalPrice > 0`, verifies no active non-reversed `Sale` exists, links `Sale.enquiry`, sets `enquiry.status = 'Converted'`, `linkedSale`, `convertedAt`, logs `SALE_CREATED` + `CONVERTED_TO_SALE`, and removes vehicle from public catalog immediately.
- Supports **Sale Reversal** (`POST /api/admin/sales/:id/reverse`, `sale:reverse` permission) to mark sale `isReversed: true`, restore vehicle to `available` or `reserved` (unpublished for safety), and reopen linked enquiry if configured.

**Status:** Fully implemented.

---

## 17. Export Functionality (CSV & Excel)

- `GET /api/admin/enquiries/export?format=csv|xlsx` respects the caller's exact active filters, search query, sort order, and RBAC scope (Staff exports ONLY assigned enquiries, max 5,000 rows).
- Formula injection protection sanitizes values starting with `=`, `+`, `-`, `@` (verified in Jest `phase6.crm_sales_reports.test.js`).
- Reports module (`/admin/reports`) additionally supports `enquiries`, `lead-conversion`, and `pending-followups` in JSON, CSV, XLSX, and PDF.

**Status:** Fully implemented.

---

## 18. Soft Deletion & Audit Logging

- Soft delete (`DELETE /api/admin/enquiries/:id`, `enquiry:delete` — `super_admin` and `admin`) sets `isDeleted: true`, `deletedAt`, appends `ENQUIRY_DELETED` to `history`, and writes an `AuditLog` record.
- No admin UI Delete button is currently rendered on `AdminEnquiriesPage` or `AdminEnquiryDetailPage` (**UI only omitted / API fully implemented** to prevent accidental lead loss by staff).

**Status:** Backend **Fully implemented**; Admin UI button **Not implemented**.

---

## 19. Vehicle Media Upload & Multi-Image Display Context

While auditing CRM-linked vehicles:
- **Multi-image upload (`ImageGalleryManager.tsx`):** Fixed stale closure array overwrite via `imagesRef` synchronization so selecting multiple photos uploads concurrently to ImageKit and appends all uploaded images cleanly with sequential `order` and single `isMain`.
- **Backend normalization (`vehicleValidator.js`, `vehicleService.js`):** Preserves all uploaded image URLs, tolerates nullable `fileId`, deduplicates exact URLs, and guarantees one `isMain: true`.
- **Public gallery (`VehicleGallery.tsx`):** Renders primary image by default, clickable thumbnails, prev/next buttons, mobile swipe gestures, full-screen zoomable lightbox, URL deduplication, and broken-image fallback placeholders.

**Status:** Fully implemented.

---

## 20. Summary Matrix of Feature Completion

| Feature Area | Implementation Status | Notes |
|---|---|---|
| Public Vehicle / Contact / Callback forms | Fully implemented | Strict `+91`/10-digit validation, honeypot, rate limits, 10-min dedupe, idempotency |
| WhatsApp click-to-chat & click logging | Fully implemented | Honest click tracking only (`isWhatsAppClick: true`) |
| Enquiry ID (`SAS-YYYY-NNNNN`) counter | Fully implemented | Atomic `Counter` sequence + unique DB index |
| Admin + Staff RBAC & Staff Enquiry Detail | Fully implemented | Fixed populated `assignedTo` comparison in `ensureStaffAccess` + `_id` / `SAS-...` lookup |
| Auth Refresh & F5 Session Persistence | Fully implemented | Shared client `refreshSessionPromise` + server `inFlightRefreshMap` + 5s grace + `refreshLimiter` |
| CRM Listing, Kanban, Filters & Exports | Fully implemented | Table/Mobile/Kanban views, CSV & XLSX with formula sanitization |
| Pipeline Statuses, Notes, Follow-ups, Timeline | Fully implemented | 8 pipeline states, IST scheduler reminders, `Sale` conversion guard & reversal |
| Manual Walk-in Enquiry Modal (UI) | Not implemented in UI | Backend `POST /api/admin/enquiries` ready |
| Enquiry Soft-Delete Button (UI) | Not implemented in UI | Backend `DELETE /api/admin/enquiries/:id` ready |
| Automated SMS / Email / WA Business API Push | Not implemented / Requires external integration | In-app `Notification` + Socket.IO implemented instead |
