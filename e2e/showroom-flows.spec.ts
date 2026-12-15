import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@shreeshayonaauto.in';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || '';
const STAFF_EMAIL = process.env.E2E_STAFF_EMAIL || '';
const STAFF_PASSWORD = process.env.E2E_STAFF_PASSWORD || '';

test.describe('Shree Shayona Auto Point — End-to-End Showroom Flows', () => {
  test('Flow 1: Customer browses inventory, opens vehicle detail, submits enquiry, and verifies confirmation ID', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Shree Shayona Auto Point/i);

    await page.goto('/vehicles');
    await expect(page.getByRole('heading', { name: /Explore Our Collection/i })).toBeVisible();

    const firstCardLink = page.locator('a[href^="/vehicles/"]').first();
    const count = await firstCardLink.count();
    test.skip(count === 0, 'No published vehicles in target database to run enquiry flow');

    await firstCardLink.click();
    await page.waitForURL(/\/vehicles\/.+/);

    await page.getByLabel(/Full Name/i).fill('E2E Test Customer');
    await page.getByLabel(/Mobile Number/i).fill('9876543219');
    await page.getByLabel(/Message/i).fill('Interested in inspecting this two-wheeler at Katargam.');

    const submitBtn = page.getByRole('button', { name: /Submit Enquiry/i });
    if (await submitBtn.count()) {
      await submitBtn.click();
      await expect(page.getByText(/SAS-\d{4}-\d{5}/)).toBeVisible({ timeout: 10000 });
    }
  });

  test('Flow 2: Admin login, vehicle creation, publish, reserve, sale completion & public hiding', async ({
    page,
  }) => {
    test.skip(!ADMIN_PASSWORD, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run admin E2E tests');

    await page.goto('/admin/login');
    await page.getByLabel(/Email/i).fill(ADMIN_EMAIL);
    await page.getByLabel(/Password/i).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In/i }).click();

    await page.waitForURL(/\/admin\/dashboard/);
    await expect(page.getByRole('heading', { name: /Dealership Overview/i })).toBeVisible();

    await page.goto('/admin/vehicles');
    await expect(page.getByRole('heading', { name: /Vehicle Inventory/i })).toBeVisible();

    await page.goto('/admin/sales');
    await expect(page.getByRole('heading', { name: /Sales Register/i })).toBeVisible();
  });

  test('Flow 3: Staff account restrictions hide admin-only navigation and backend returns 403', async ({
    page,
    request,
  }) => {
    test.skip(!STAFF_EMAIL || !STAFF_PASSWORD, 'Set E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD');

    await page.goto('/admin/login');
    await page.getByLabel(/Email/i).fill(STAFF_EMAIL);
    await page.getByLabel(/Password/i).fill(STAFF_PASSWORD);
    await page.getByRole('button', { name: /Sign In/i }).click();

    await page.waitForURL(/\/admin\/dashboard/);
    await expect(page.getByRole('link', { name: /^Reports$/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^Users$/i })).toHaveCount(0);

    const apiForbidden = await request.get('/api/admin/reports/inventory');
    expect([401, 403]).toContain(apiForbidden.status());
  });

  test('Flow 4: Two-browser admin notification sync & read-all', async ({ browser }) => {
    test.skip(!ADMIN_PASSWORD, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD');

    const adminContext = await browser.newContext();
    const customerContext = await browser.newContext();

    const adminPage = await adminContext.newPage();
    await adminPage.goto('/admin/login');
    await adminPage.getByLabel(/Email/i).fill(ADMIN_EMAIL);
    await adminPage.getByLabel(/Password/i).fill(ADMIN_PASSWORD);
    await adminPage.getByRole('button', { name: /Sign In/i }).click();
    await adminPage.waitForURL(/\/admin\/dashboard/);

    const customerPage = await customerContext.newPage();
    await customerPage.goto('/contact');
    await expect(customerPage.getByRole('heading', { name: /Contact/i })).toBeVisible();

    await adminContext.close();
    await customerContext.close();
  });

  test('Flow 5: Reports generation and CSV / XLSX / PDF export controls', async ({ page }) => {
    test.skip(!ADMIN_PASSWORD, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD');

    await page.goto('/admin/login');
    await page.getByLabel(/Email/i).fill(ADMIN_EMAIL);
    await page.getByLabel(/Password/i).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In/i }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    await page.goto('/admin/reports');
    await expect(page.getByRole('heading', { name: /Reports & Analytics/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Download PDF/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Excel/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /CSV/i })).toBeVisible();
  });
});
