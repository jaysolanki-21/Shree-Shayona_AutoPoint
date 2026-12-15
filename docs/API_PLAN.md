# API Plan – Shree Shayona Auto Point

Base URL: `/api/v1`

Standard response envelope:
```json
{
  "success": true,
  "data": {},
  "message": "Optional human-readable message",
  "meta": {}
}
```

## Roles & Permission Matrix

| Role | Scope |
| --- | --- |
| `super_admin` | All permissions (`*`), including user management and audit logs |
| `admin` | Vehicles, brands/categories, all enquiries, sales, website settings, uploads, notifications, reports |
| `staff` | Read internal vehicles (`vehicle:read`), read/update/note/follow-up **only assigned enquiries** (`enquiry:read:assigned`, `enquiry:note`, `enquiry:followup`, `enquiry:status:assigned`), read own notifications (`notification:read`) |

---

## Endpoint Plan Table

### 1. System & Health

| Method | Path | Auth | Role / Permission | Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | None | Server & DB readiness status |

### 2. Authentication (`/api/v1/auth`)

| Method | Path | Auth | Role / Permission | Notes |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Public (Strict Rate Limit) | None | Issues 15m JWT access token + httpOnly refresh cookie; enforces account lockout |
| `POST` | `/api/v1/auth/refresh` | Refresh Cookie | Active user | Rotates refresh token & issues fresh access token |
| `POST` | `/api/v1/auth/logout` | Refresh Cookie / Bearer | Authenticated | Revokes refresh token & clears cookie |
| `POST` | `/api/v1/auth/change-password` | Bearer JWT | Any authenticated role | Verifies current password, revokes older refresh sessions |
| `GET` | `/api/v1/auth/me` | Bearer JWT | Any authenticated role | Returns profile & effective permissions |

### 3. Public Showroom (`/api/v1/public`)

| Method | Path | Auth | Role / Permission | Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/public/settings` (also `/api/settings/public`) | Public | None | Safe storefront & business contact settings (hours, Katargam address, phone, WhatsApp, map, hero, SEO) |
| `GET` | `/api/v1/public/brands` | Public | None | Active, non-deleted brands ordered by `order` |
| `GET` | `/api/v1/public/categories` | Public | None | Active, non-deleted categories ordered by `order` |
| `GET` | `/api/v1/public/vehicles` (also `/api/vehicles`) | Public | None | Only `isPublished=true`, `isDeleted=false`, `status in [available, reserved]`. Multi-select filters, dynamic facets, masked RTO only |
| `GET` | `/api/v1/public/vehicles/batch` (also `/api/vehicles/batch`) | Public | None | Fetches live public records for stored Recently Viewed / Compare IDs |
| `GET` | `/api/v1/public/vehicles/:id/similar` (also `/api/vehicles/:id/similar`) | Public | None | Up to 4 scored similar available/reserved vehicles |
| `GET` | `/api/v1/public/vehicles/:slug` (also `/api/vehicles/:slug`) | Public | None | Public vehicle detail; excludes `sold`, unpublished, full reg no., internal fields |
| `POST` | `/api/enquiries/vehicle` (also `/api/v1/public/enquiries/vehicle`) | Public (Vehicle Rate Limit) | None | Vehicle enquiry (`SAS-YYYY-XXXXX`), idempotency + 10m duplicate check, Socket.IO `enquiry:new` |
| `POST` | `/api/enquiries/contact` (also `/api/v1/public/enquiries/contact`) | Public (Contact Rate Limit) | None | Contact enquiry submission |
| `POST` | `/api/enquiries/callback` (also `/api/v1/public/enquiries/callback`) | Public (Callback Rate Limit) | None | Callback request with preferred time slot |
| `POST` | `/api/enquiries/whatsapp-click` (also `/api/v1/public/enquiries/whatsapp-click`) | Public (Click Rate Limit) | None | Non-blocking WhatsApp click analytics event |
| `GET` | `/sitemap.xml` | Public | None | Dynamic XML sitemap including only published available/reserved vehicle URLs |

### 4. Uploads (`/api/v1/uploads`)

| Method | Path | Auth | Role / Permission | Notes |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/uploads/image` | Bearer JWT | `upload:write` (`super_admin`, `admin`) | Validates jpeg/png/webp & `<= 8 MB`, uploads to ImageKit |
| `DELETE` | `/api/v1/uploads/:fileId` | Bearer JWT | `upload:delete` (`super_admin`, `admin`) | Deletes image from ImageKit by `fileId` |

### 5. Admin Inventory & Catalog (`/api/v1/admin`)

| Method | Path | Auth | Role / Permission | Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/admin/dashboard/stats` (also `/api/admin/dashboard/stats`) | Bearer JWT | `dashboard:read` | Real MongoDB KPI counts & status breakdowns |
| `GET` | `/api/v1/admin/dashboard/recent-activity` | Bearer JWT | `dashboard:read` | Recent vehicles, enquiries, sales & audit feed (role-scoped) |
| `GET` | `/api/v1/admin/search` | Bearer JWT | Authenticated | Global admin search across authorized vehicles & enquiries |
| `GET` | `/api/v1/admin/vehicles` (also `/api/admin/vehicles`) | Bearer JWT | `vehicle:read` (`super_admin`, `admin`, `staff`) | Full listing incl. draft/sold/deleted filter & reg search for authorized roles |
| `POST` | `/api/v1/admin/vehicles/check-slug` | Bearer JWT | `vehicle:write` | Checks slug uniqueness |
| `PATCH` | `/api/v1/admin/vehicles/bulk` | Bearer JWT | `vehicle:write` | Bulk publish/unpublish/status/feature with per-item result report |
| `GET` | `/api/v1/admin/vehicles/:id` | Bearer JWT | `vehicle:read` (`super_admin`, `admin`, `staff`) | Full vehicle details; sensitive fields only with `vehicle:read:sensitive` |
| `POST` | `/api/v1/admin/vehicles` | Bearer JWT | `vehicle:write` (`super_admin`, `admin`) | Creates vehicle, auto-generates unique slug & masked registration |
| `PATCH` | `/api/v1/admin/vehicles/:id` | Bearer JWT | `vehicle:write` (`super_admin`, `admin`) | Updates vehicle, preserves old published slugs, logs audit trail |
| `PATCH` | `/api/v1/admin/vehicles/:id/status` | Bearer JWT | `vehicle:write` (`super_admin`, `admin`) | Updates `available \| reserved \| sold` |
| `PATCH` | `/api/v1/admin/vehicles/:id/publication` | Bearer JWT | `vehicle:publish` (`super_admin`, `admin`) | Independent publish/unpublish control |
| `POST` | `/api/v1/admin/vehicles/:id/restore` | Bearer JWT | `vehicle:restore` (`super_admin`, `admin`) | Restores soft-deleted vehicle |
| `DELETE` | `/api/v1/admin/vehicles/:id` | Bearer JWT | `vehicle:delete` (`super_admin`, `admin`) | Soft-deletes vehicle (`isDeleted=true`) |
| `GET` | `/api/v1/admin/brands` | Bearer JWT | `catalog:read` (`super_admin`, `admin`, `staff`) | List all non-deleted brands |
| `POST` | `/api/v1/admin/brands` | Bearer JWT | `catalog:write` (`super_admin`, `admin`) | Create brand |
| `PATCH` | `/api/v1/admin/brands/:id` | Bearer JWT | `catalog:write` (`super_admin`, `admin`) | Update brand |
| `DELETE` | `/api/v1/admin/brands/:id` | Bearer JWT | `catalog:write` (`super_admin`, `admin`) | Soft-delete brand |
| `GET` | `/api/v1/admin/categories` | Bearer JWT | `catalog:read` (`super_admin`, `admin`, `staff`) | List all non-deleted categories |
| `POST` | `/api/v1/admin/categories` | Bearer JWT | `catalog:write` (`super_admin`, `admin`) | Create category |
| `PATCH` | `/api/v1/admin/categories/:id` | Bearer JWT | `catalog:write` (`super_admin`, `admin`) | Update category |
| `DELETE` | `/api/v1/admin/categories/:id` | Bearer JWT | `catalog:write` (`super_admin`, `admin`) | Soft-delete category |

### 6. Admin & Staff Enquiries (`/api/v1/admin/enquiries`)

| Method | Path | Auth | Role / Permission | Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/admin/enquiries` | Bearer JWT | `enquiry:read` OR `enquiry:read:assigned` | `staff` only sees enquiries where `assignedTo === req.user.id` |
| `GET` | `/api/v1/admin/enquiries/:id` | Bearer JWT | `enquiry:read` OR `enquiry:read:assigned` | Ownership check enforced on backend for `staff` |
| `POST` | `/api/v1/admin/enquiries` | Bearer JWT | `enquiry:write` (`super_admin`, `admin`) | Walk-in / phone lead creation |
| `PATCH` | `/api/v1/admin/enquiries/:id/assign` | Bearer JWT | `enquiry:assign` (`super_admin`, `admin`) | Assigns enquiry to staff/admin & notifies assignee |
| `PATCH` | `/api/v1/admin/enquiries/:id/status` | Bearer JWT | `enquiry:write` OR `enquiry:status:assigned` | `staff` can update status only on assigned enquiries |
| `POST` | `/api/v1/admin/enquiries/:id/notes` | Bearer JWT | `enquiry:write` OR `enquiry:note` | Appends note & history entry (`staff` restricted to assigned) |
| `PATCH` | `/api/v1/admin/enquiries/:id/follow-up` | Bearer JWT | `enquiry:write` OR `enquiry:followup` | Sets `followUpAt` (`staff` restricted to assigned) |
| `DELETE` | `/api/v1/admin/enquiries/:id` | Bearer JWT | `enquiry:delete` (`super_admin`, `admin`) | Soft-delete enquiry |

### 7. Sales, Settings, Users, Notifications & Audit (`/api/v1/admin`)

| Method | Path | Auth | Role / Permission | Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/admin/sales` | Bearer JWT | `sale:read` (`super_admin`, `admin`) | Lists recorded showroom sales |
| `POST` | `/api/v1/admin/sales` | Bearer JWT | `sale:write` (`super_admin`, `admin`) | Records sale, marks vehicle `sold`, optionally marks enquiry `Converted` |
| `GET` | `/api/v1/admin/content` (also `/api/admin/content`) | Bearer JWT | `content:manage` | Reads live & draft CMS content state |
| `PATCH` | `/api/v1/admin/content` | Bearer JWT | `content:manage` | Saves CMS draft without modifying live public website |
| `POST` | `/api/v1/admin/content/publish` | Bearer JWT | `content:manage` | Publishes CMS draft live & stores previous version snapshot |
| `POST` | `/api/v1/admin/content/restore` | Bearer JWT | `content:manage` | Restores previous published CMS version |
| `GET` | `/api/v1/admin/settings` | Bearer JWT | `settings:read` (`super_admin`, `admin`) | Reads singleton `WebsiteSettings` + `imagekitConfigured` |
| `PUT` / `PATCH` | `/api/v1/admin/settings` | Bearer JWT | `settings:write` (`super_admin`, `admin`) | Updates singleton `WebsiteSettings` |
| `GET` | `/api/v1/admin/users` | Bearer JWT | `user:read` (`super_admin`) | Lists staff/admin accounts |
| `GET` | `/api/v1/admin/users/:id` | Bearer JWT | `user:read` (`super_admin`) | Get user profile |
| `POST` | `/api/v1/admin/users` | Bearer JWT | `user:write` (`super_admin`) | Creates admin or staff user |
| `PATCH` | `/api/v1/admin/users/:id` | Bearer JWT | `user:write` (`super_admin`) | Updates user role/details |
| `PATCH` | `/api/v1/admin/users/:id/status` | Bearer JWT | `user:write` (`super_admin`) | Activates/deactivates user & revokes sessions |
| `POST` | `/api/v1/admin/users/:id/reset-password` | Bearer JWT | `user:write` (`super_admin`) | Resets password & revokes sessions |
| `GET` | `/api/v1/admin/notifications` | Bearer JWT | `notification:read` (all authenticated) | Scoped to user's ID or role |
| `PATCH` | `/api/v1/admin/notifications/:id/read` | Bearer JWT | `notification:read` (all authenticated) | Marks notification read by current user |
| `GET` | `/api/v1/admin/audit-logs` | Bearer JWT | `audit:read` (`super_admin`) | Paginated audit trail |
