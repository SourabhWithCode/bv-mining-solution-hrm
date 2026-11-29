// ============================================================================
// E2E TESTS - Financial Reports
// Tests: Report generation, filtering, role-based access
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('Financial Reports', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/financial-reports');
      await page.waitForLoadState('networkidle');
    });

    test('should display financial reports page', async ({ page }) => {
      await expect(page.locator('[data-testid="financial-reports"], .reports, table')).toBeVisible({ timeout: 10000 });
    });

    test('should generate income statement', async ({ page }) => {
      await page.click('[data-testid="income-statement-btn"], button:has-text("Income Statement")');
      await page.fill('[name="startDate"]', '2025-01-01');
      await page.fill('[name="endDate"]', '2025-12-31');
      await page.click('[data-testid="generate-btn"], button:has-text("Generate")');

      await expect(page.locator('[data-testid="income-statement"], text=Revenue, text=Expenses, text=Net Profit')).toBeVisible({ timeout: 10000 });
    });

    test('should generate balance sheet', async ({ page }) => {
      await page.click('[data-testid="balance-sheet-btn"], button:has-text("Balance Sheet")');
      await page.fill('[name="asOfDate"]', '2025-12-31');
      await page.click('[data-testid="generate-btn"], button:has-text("Generate")');

      await expect(page.locator('[data-testid="balance-sheet"], text=Assets, text=Liabilities, text=Equity')).toBeVisible({ timeout: 10000 });
    });

    test('should generate cash flow statement', async ({ page }) => {
      await page.click('[data-testid="cash-flow-btn"], button:has-text("Cash Flow")');
      await page.fill('[name="startDate"]', '2025-01-01');
      await page.fill('[name="endDate"]', '2025-12-31');
      await page.click('[data-testid="generate-btn"], button:has-text("Generate")');

      await expect(page.locator('[data-testid="cash-flow"], text=Operating, text=Investing, text=Financing')).toBeVisible({ timeout: 10000 });
    });

    test('should filter by date range', async ({ page }) => {
      await page.fill('[data-testid="date-from"]', '2025-01-01');
      await page.fill('[data-testid="date-to"]', '2025-03-31');
      await page.click('[data-testid="filter-btn"], button:has-text("Filter")');
      await page.waitForTimeout(500);
      await expect(page.locator('table tbody tr, [data-testid="report-row"]')).toBeVisible({ timeout: 5000 });
    });

    test('should export report', async ({ page }) => {
      await page.click('[data-testid="export-btn"], button:has-text("Export")');
      // Check download or export modal appears
      await expect(page.locator('[data-testid="export-modal"], text=Export, text=Download')).toBeVisible({ timeout: 5000 });
    });
  });

  test.describe('Accountant Access', () => {
    test.use({ storageState: '.auth/accountant.json' });

    test('should have full access to all reports', async ({ page }) => {
      await page.goto('/financial-reports');
      await expect(page.locator('[data-testid="financial-reports"], .reports, table')).toBeVisible({ timeout: 10000 });

      await page.click('button:has-text("Income Statement")');
      await page.fill('[name="startDate"]', '2025-01-01');
      await page.fill('[name="endDate"]', '2025-12-31');
      await page.click('button:has-text("Generate")');
      await expect(page.locator('text=Revenue, text=Net Profit')).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Director Access', () => {
    test.use({ storageState: '.auth/director.json' });

    test('should have full access to all reports', async ({ page }) => {
      await page.goto('/financial-reports');
      await expect(page.locator('[data-testid="financial-reports"], .reports, table')).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Project Manager Access', () => {
    test.use({ storageState: '.auth/project_manager.json' });

    test('should have read-only access to reports', async ({ page }) => {
      await page.goto('/financial-reports');
      await expect(page.locator('[data-testid="financial-reports"], .reports, table')).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Assistant Project Manager Access', () => {
    test.use({ storageState: '.auth/assistant_project_manager.json' });

    test('should have read-only access to reports', async ({ page }) => {
      await page.goto('/financial-reports');
      await expect(page.locator('[data-testid="financial-reports"], .reports, table')).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('HR/Store/Mechanical/Mine Mate/Foreman Access', () => {
    const roles = ['hr', 'store', 'mechanical', 'mine_mate', 'foreman'];

    for (const role of roles) {
      test.describe(`${role} Access`, () => {
        test.use({ storageState: `.auth/${role}.json` });

        test('should be denied access', async ({ page }) => {
          await page.goto('/financial-reports');
          await expect(page).toHaveURL(/.*(404|dashboard)/);
        });
      });
    }
  });
});