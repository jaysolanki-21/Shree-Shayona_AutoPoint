# SHREE SHAYONA AUTO POINT — Owner & Staff Daily Operations Guide

Welcome to your dealership control panel at `/admin/login`. Keep this one-page guide handy for daily operations.

---

## 1. Logging In
1. Visit `https://<your-domain>/admin/login`.
2. Enter your registered **Email** and **Password**.
3. Click **Sign In**. Use **Profile -> Change Password** in the top-right menu anytime to update your password.

---

## 2. Adding & Publishing a New Bike or Scooter
1. Click **Vehicles** in the left sidebar → click **Add New Vehicle**.
2. Fill in **Basic Info** (Brand, Model, Variant, Category, Year, Colour, and private Full Registration Number — only masked RTO info like `GJ05 ••••` ever appears publicly).
3. Enter **Pricing** (Selling Price, optional Private Purchase Price, Negotiable toggle) and **Specifications** (Engine CC, KM Driven, Fuel, Transmission, Ownership).
4. Enter **Condition** & **Documents** (Insurance / PUC dates and verification status).
5. In **Images**, drag & drop clear showroom photos, set the **Main Image**, and reorder thumbnails.
6. Click **Save Draft** or **Preview** to inspect the public layout, then click **Publish** so customers see it live.

---

## 3. Handling Customer Enquiries (CRM)
1. Click **Enquiries** in the left sidebar (switch anytime between **Table** and **Kanban** views).
2. Click any lead to open its full CRM page (`/admin/enquiries/:id`).
3. Use **Call Customer** or **Open WhatsApp** to speak with the customer.
4. Update the **CRM Pipeline Status** (`New` → `Contacted` → `Interested` → `Negotiation`), add **Private Notes** (never visible to customers), and **Schedule a Follow-up** date/time so you receive automatic due/overdue reminders.
5. Managers can assign/reassign leads under **Staff Assignment**.

---

## 4. Completing a Showroom Sale
> Never change a sold bike to `Sold` manually without recording its sale!

1. Open **Vehicles** and click **Mark Sold** on the bike (or open the customer's Enquiry and click **Mark Sold / Convert**).
2. Enter the **Final Selling Price (₹)**, **Sale Date**, **Payment Mode**, link the matching customer **Enquiry** if applicable, and enter private **Buyer Details** (Name, `+91` Mobile, optional Address).
3. Click **Confirm & Record Sale**.
   - The system automatically marks the bike **Sold**, hides it from public listings, converts the linked enquiry, and logs the transaction under **Sales**.

---

## 5. Updating Website Content & Showroom Details
1. Open **Content** (for Hero banner text/photo, Testimonials with customer consent, About Us text) or **Settings** (Phone, WhatsApp number, Address, Hours, Google Maps embed URL).
2. Edit and click **Save Draft** → **Publish** so changes appear live immediately with zero code changes.

---

## 6. Viewing & Exporting Reports
1. Open **Reports** in the left sidebar.
2. Select any of the 10 live reports (*Complete Inventory*, *Available Vehicles*, *Sold Vehicles*, *Reserved Vehicles*, *Enquiries*, *Lead Conversion*, *Monthly Sales*, *Categories*, *Brands*, *Pending Follow-ups*).
3. Apply optional date range or search filters and click **CSV**, **Excel**, **Download PDF**, or **Print**.

---

## Important Dealership Rules
- **Never share admin passwords** — give each staff member their own `Staff` login so actions are audited accurately.
- **Never delete historical sales** — use authorized **Reverse Sale** (Admin/Super Admin) only if a showroom deal genuinely fell through.
- **Protect customer privacy** — never share private buyer numbers, RC documents, or internal CRM notes publicly.
- **Keep genuine reviews only** — only publish testimonials with real customer consent.
- **Verify monthly MongoDB Atlas backups** before any major bulk edits.
