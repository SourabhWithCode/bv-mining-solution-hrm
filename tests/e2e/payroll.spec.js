// ============================================================================
// E2E TESTS - Payroll CRUD
// Tests: Payroll Records, Registers, Calculations
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('Payroll Management', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/payroll');
      await page.waitForLoadState('networkidle');
    });

    test('should display payroll register', async ({ page }) => {
      await expect(page.locator('table, [data-testid="payroll-table"]')).toBeVisible();
    });

    test('should create payroll register', async ({ page }) => {
      await page.click('[data-testid="add-register-btn"], button:has-text("Add Register")');

      await page.fill('[name="period"], input[id="period"]', '2025-02');
      await page.fill('[name="periodLabel"], input[id="periodLabel"]', 'February 2025');
      await page.selectOption('[name="status"], select[id="status"]', 'Draft');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=February 2025')).toBeVisible({ timeout: 5000 });
    });

    test('should generate payroll for register', async ({ page }) => {
      await page.click('button:has-text("Add Register")');
      await page.fill('[name="period"]', '2025-03');
      await page.fill('[name="periodLabel"]', 'March 2025');
      await page.selectOption('[name="status"]', 'Draft');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=March 2025')).toBeVisible();

      await page.click('table tbody tr:has-text("March 2025") [data-testid="generate-btn"], table tbody tr:has-text("March 2025") button:has-text("Generate")');
      await page.waitForTimeout(2000);
      await expect(page.locator('text=Generated, text=Calculated')).toBeVisible({ timeout: 10000 });
    });

    test('should view payroll details', async ({ page }) => {
      await page.click('table tbody tr:first-child [data-testid="view-btn"], table tbody tr:first-child button:has-text("View")');
      await expect(page.locator('[data-testid="payroll-details"], table:has-text("Basic Pay")')).toBeVisible({ timeout: 5000 });
    });

    test('should approve payroll register', async ({ page }) => {
      await page.click('button:has-text("Add Register")');
      await page.fill('[name="period"]', '2025-04');
      await page.fill('[name="periodLabel"]', 'April 2025');
      await page.selectOption('[name="status"]', 'Draft');
      await page.click('button[type="submit"]:has-text("Save")');

      await page.click('table tbody tr:has-text("April 2025") [data-testid="approve-btn"], table tbody tr:has-text("April 2025") button:has-text("Approve")');
      await expect(page.locator('text=Approved')).toBeVisible({ timeout: 5000 });
    });

    test('should filter by period', async ({ page }) => {
      await page.fill('[data-testid="period-filter"], input[id*="period" i]', '2025-01');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toContainText('2025-01');
    });
  });

  test.describe('Accountant Access', () => {
    test.use({ storageState: '.auth/accountant.json' });

    test('should have full CRUD on payroll', async ({ page }) => {
      await page.goto('/payroll');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Register")');
      await page.fill('[name="period"]', '2025-05');
      await page.fill('[name="periodLabel"]', 'May 2025');
      await page.selectOption('[name="status"]', 'Draft');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=May 2025')).toBeVisible();
    });
  });

  test.describe('HR Access', () => {
    test.use({ storageState: '.auth/hr.json' });

    test('should have read-only access', async ({ page }) => {
      await page.goto('/payroll');
      await expect(page.locator('table')).toBeVisible();
      await expect(page.locator('button:has-text("Add Register")')).not.toBeVisible();
    });
  });

  test.describe('Employee Self-Service', () => {
    test.use({ storageState: '.auth/mine_mate.json' });

    test('should view own payslips only', async ({ page }) => {
      await page.goto('/payroll');
      await expect(page.locator('table')).toBeVisible();
      // Should only see their own records
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toBeVisible();
    });
  });

  test.describe('Validation', () => {
    test.use({ storageState: '.auth/admin.json' });

    test('should validate unique period per register', async ({ page }) => {
      await page.goto('/payroll');
      await page.click('button:has-text("Add Register")');
      await page.fill('[name="period"]', '2025-06');
      await page.fill('[name="periodLabel"]', 'June 2025');
      await page.selectOption('[name="status"]', 'Draft');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=June 2025')).toBeVisible();

      await page.click('button:has-text("Add Register")');
      await page.fill('[name="period"]', '2025-06');
      await page.fill('[name="periodLabel"]', 'June 2025 Duplicate');
      await page.selectOption('[name="status"]', 'Draft');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=already exists, text=duplicate, text=unique')).toBeVisible({ timeout: 5000 });
    });
  });
});