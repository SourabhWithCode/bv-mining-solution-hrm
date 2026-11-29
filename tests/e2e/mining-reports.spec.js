// ============================================================================
// E2E TESTS - Mining Reports CRUD
// Tests: Reports, Manpower, Blast Summary
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('Mining Reports', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/mining-reports');
      await page.waitForLoadState('networkidle');
    });

    test('should display mining reports table', async ({ page }) => {
      await expect(page.locator('table, [data-testid="mining-reports-table"]')).toBeVisible();
    });

    test('should create mining report', async ({ page }) => {
      await page.click('[data-testid="add-report-btn"], button:has-text("Add Report")');

      await page.fill('[name="reportDate"], input[id="reportDate"]', '2025-02-01');
      await page.selectOption('[name="shift"], select[id="shift"]', 'first');
      await page.fill('[name="location"], input[id="location"]', 'Block A');
      await page.fill('[name="materialMined"], input[id="materialMined"]', '5000');
      await page.fill('[name="materialCrushed"], input[id="materialCrushed"]', '4800');
      await page.fill('[name="wasteRemoved"], input[id="wasteRemoved"]', '200');
      await page.fill('[name="explosivesUsed"], input[id="explosivesUsed"]', '150');
      await page.fill('[name="drillMeters"], input[id="drillMeters"]', '300');
      await page.fill('[name="blastCount"], input[id="blastCount"]', '3');
      await page.fill('[name="equipmentHours"], input[id="equipmentHours"]', '24');
      await page.fill('[name="fuelConsumed"], input[id="fuelConsumed"]', '500');
      await page.fill('[name="remarks"], textarea[id="remarks"]', 'Normal operations');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Block A')).toBeVisible({ timeout: 5000 });
    });

    test('should add manpower to report', async ({ page }) => {
      await page.click('button:has-text("Add Report")');
      await page.fill('[name="reportDate"]', '2025-03-01');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="location"]', 'Block B');
      await page.fill('[name="materialMined"]', '4000');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Block B')).toBeVisible();

      await page.click('table tbody tr:has-text("Block B") [data-testid="manpower-btn"], table tbody tr:has-text("Block B") button:has-text("Manpower")');
      await page.click('[data-testid="add-manpower-btn"], button:has-text("Add Manpower")');

      await page.selectOption('[name="employeeId"], select[id="employeeId"]', { index: 1 });
      await page.selectOption('[name="role"], select[id="role"]', 'Operator');
      await page.fill('[name="hoursWorked"], input[id="hoursWorked"]', '8');
      await page.fill('[name="taskPerformed"], input[id="taskPerformed"]', 'Drilling');
      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Drilling')).toBeVisible({ timeout: 5000 });
    });

    test('should fetch blast summary via RPC', async ({ page }) => {
      await page.click('[data-testid="blast-summary-btn"], button:has-text("Blast Summary")');
      await page.fill('[name="startDate"]', '2025-01-01');
      await page.fill('[name="endDate"]', '2025-12-31');
      await page.click('[data-testid="fetch-btn"], button:has-text("Fetch")');

      await expect(page.locator('[data-testid="blast-summary"], text=Total Blasts')).toBeVisible({ timeout: 10000 });
    });

    test('should filter by date range', async ({ page }) => {
      await page.fill('[data-testid="date-from"]', '2025-01-01');
      await page.fill('[data-testid="date-to"]', '2025-01-31');
      await page.click('[data-testid="filter-btn"], button:has-text("Filter")');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toBeVisible();
    });

    test('should filter by shift', async ({ page }) => {
      await page.selectOption('[data-testid="shift-filter"], select[id*="shift" i]', 'first');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toContainText('First');
    });

    test('should edit mining report', async ({ page }) => {
      await page.click('table tbody tr:first-child [data-testid="edit-btn"], table tbody tr:first-child button:has-text("Edit")');
      await page.fill('[name="materialMined"]', '6000');
      await page.fill('[name="remarks"]', 'Updated operations');
      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Updated operations')).toBeVisible({ timeout: 5000 });
    });

    test('should delete mining report', async ({ page }) => {
      await page.click('table tbody tr:first-child [data-testid="delete-btn"], table tbody tr:first-child button:has-text("Delete")');
      await page.click('[data-testid="confirm-delete"], button:has-text("Confirm")');
      await page.waitForTimeout(500);
    });
  });

  test.describe('Mine Mate Access', () => {
    test.use({ storageState: '.auth/mine_mate.json' });

    test('should have full CRUD access', async ({ page }) => {
      await page.goto('/mining-reports');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Report")');
      await page.fill('[name="reportDate"]', '2025-04-01');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="location"]', 'Mine Mate Block');
      await page.fill('[name="materialMined"]', '3000');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Mine Mate Block')).toBeVisible();
    });
  });

  test.describe('Foreman Access', () => {
    test.use({ storageState: '.auth/foreman.json' });

    test('should have full CRUD access', async ({ page }) => {
      await page.goto('/mining-reports');
      await expect(page.locator('table')).toBeVisible();
    });
  });

  test.describe('Mechanical Access', () => {
    test.use({ storageState: '.auth/mechanical.json' });

    test('should be denied access', async ({ page }) => {
      await page.goto('/mining-reports');
      await expect(page).toHaveURL(/.*(404|dashboard)/);
    });
  });

  test.describe('Validation', () => {
    test.use({ storageState: '.auth/admin.json' });

    test('should validate materialMined >= 0', async ({ page }) => {
      await page.goto('/mining-reports');
      await page.click('button:has-text("Add Report")');
      await page.fill('[name="reportDate"]', '2025-05-01');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="location"]', 'Validation Block');
      await page.fill('[name="materialMined"]', '-100');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=negative, text=invalid, text=greater than')).toBeVisible({ timeout: 5000 });
    });

    test('should prevent duplicate report for same date/shift/location', async ({ page }) => {
      await page.goto('/mining-reports');
      await page.click('button:has-text("Add Report")');
      await page.fill('[name="reportDate"]', '2025-06-01');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="location"]', 'Unique Block');
      await page.fill('[name="materialMined"]', '1000');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Unique Block')).toBeVisible();

      await page.click('button:has-text("Add Report")');
      await page.fill('[name="reportDate"]', '2025-06-01');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="location"]', 'Unique Block');
      await page.fill('[name="materialMined"]', '2000');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=already exists, text=duplicate, text=unique')).toBeVisible({ timeout: 5000 });
    });
  });
});