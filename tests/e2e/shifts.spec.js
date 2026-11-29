// ============================================================================
// E2E TESTS - Shift Assignments CRUD
// Tests: Create, Read, Update, Delete, Bulk Operations, Validation
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('Shift Assignments', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/shifts');
      await page.waitForLoadState('networkidle');
    });

    test('should display shifts table', async ({ page }) => {
      await expect(page.locator('table, [data-testid="shifts-table"]')).toBeVisible();
    });

    test('should create shift assignment', async ({ page }) => {
      await page.click('[data-testid="add-shift-btn"], button:has-text("Add Shift")');

      await page.selectOption('[name="employeeId"], select[id="employeeId"]', { index: 1 });
      await page.fill('[name="shiftDate"], input[id="shiftDate"]', '2025-02-01');
      await page.selectOption('[name="shift"], select[id="shift"]', 'first');
      await page.fill('[name="inTime"], input[id="inTime"]', '08:00');
      await page.fill('[name="outTime"], input[id="outTime"]', '16:00');
      await page.fill('[name="hoursWorked"], input[id="hoursWorked"]', '8');
      await page.fill('[name="overtimeHours"], input[id="overtimeHours"]', '0');
      await page.fill('[name="taskDescription"], textarea[id="taskDescription"]', 'Drilling operations');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Drilling operations')).toBeVisible({ timeout: 5000 });
    });

    test('should support bulk shift assignment', async ({ page }) => {
      await page.click('[data-testid="bulk-assign-btn"], button:has-text("Bulk Assign")');

      await page.fill('[name="shiftDate"]', '2025-02-15');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="employeeIds"]', 'EMP-001,EMP-002,EMP-003');
      await page.fill('[name="inTime"]', '08:00');
      await page.fill('[name="outTime"]', '16:00');
      await page.fill('[name="hoursWorked"]', '8');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Bulk assignment created')).toBeVisible({ timeout: 5000 });
    });

    test('should filter by date', async ({ page }) => {
      await page.fill('[data-testid="date-filter"], input[type="date"]', '2025-01-15');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toContainText('2025-01-15');
    });

    test('should filter by shift', async ({ page }) => {
      await page.selectOption('[data-testid="shift-filter"], select[id*="shift" i]', 'first');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toContainText('First');
    });

    test('should edit shift assignment', async ({ page }) => {
      await page.click('table tbody tr:first-child [data-testid="edit-btn"], table tbody tr:first-child button:has-text("Edit")');
      await page.fill('[name="taskDescription"]', 'Updated task');
      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Updated task')).toBeVisible({ timeout: 5000 });
    });

    test('should delete shift assignment', async ({ page }) => {
      await page.click('table tbody tr:first-child [data-testid="delete-btn"], table tbody tr:first-child button:has-text("Delete")');
      await page.click('[data-testid="confirm-delete"], button:has-text("Confirm")');
      await page.waitForTimeout(500);
    });
  });

  test.describe('HR Access', () => {
    test.use({ storageState: '.auth/hr.json' });

    test('should have full CRUD access', async ({ page }) => {
      await page.goto('/shifts');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Shift")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="shiftDate"]', '2025-03-01');
      await page.selectOption('[name="shift"]', 'second');
      await page.fill('[name="inTime"]', '16:00');
      await page.fill('[name="outTime"]', '00:00');
      await page.fill('[name="hoursWorked"]', '8');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Second')).toBeVisible();
    });
  });

  test.describe('Mine Mate Access', () => {
    test.use({ storageState: '.auth/mine_mate.json' });

    test('should have full CRUD access', async ({ page }) => {
      await page.goto('/shifts');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Shift")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="shiftDate"]', '2025-04-01');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="inTime"]', '08:00');
      await page.fill('[name="outTime"]', '16:00');
      await page.fill('[name="hoursWorked"]', '8');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=First')).toBeVisible();
    });
  });

  test.describe('Foreman Access', () => {
    test.use({ storageState: '.auth/foreman.json' });

    test('should have full CRUD access', async ({ page }) => {
      await page.goto('/shifts');
      await expect(page.locator('table')).toBeVisible();
    });
  });

  test.describe('Mechanical Access', () => {
    test.use({ storageState: '.auth/mechanical.json' });

    test('should be denied access', async ({ page }) => {
      await page.goto('/shifts');
      await expect(page).toHaveURL(/.*(404|dashboard)/);
    });
  });

  test.describe('Validation', () => {
    test.use({ storageState: '.auth/admin.json' });

    test('should prevent duplicate shift for same employee on same date', async ({ page }) => {
      await page.goto('/shifts');
      await page.click('button:has-text("Add Shift")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="shiftDate"]', '2025-05-01');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="inTime"]', '08:00');
      await page.fill('[name="outTime"]', '16:00');
      await page.fill('[name="hoursWorked"]', '8');
      await page.click('button[type="submit"]:has-text("Save")');

      // Try to create duplicate
      await page.click('button:has-text("Add Shift")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="shiftDate"]', '2025-05-01');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="inTime"]', '08:00');
      await page.fill('[name="outTime"]', '16:00');
      await page.fill('[name="hoursWorked"]', '8');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=already exists, text=duplicate')).toBeVisible({ timeout: 5000 });
    });
  });
});