// ============================================================================
// E2E TESTS - Attendance CRUD
// Tests: Create, Read, Update, Delete, Bulk Operations
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('Attendance Management', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/attendance');
      await page.waitForLoadState('networkidle');
    });

    test('should display attendance table', async ({ page }) => {
      await expect(page.locator('table, [data-testid="attendance-table"]')).toBeVisible();
    });

    test('should create attendance record', async ({ page }) => {
      await page.click('[data-testid="add-attendance-btn"], button:has-text("Add Attendance")');

      await page.selectOption('[name="employeeId"], select[id="employeeId"]', { index: 1 });
      await page.fill('[name="date"], input[id="date"]', '2025-02-01');
      await page.selectOption('[name="status"], select[id="status"]', 'Present');
      await page.selectOption('[name="shift"], select[id="shift"]', 'first');
      await page.fill('[name="inTime"], input[id="inTime"]', '08:00');
      await page.fill('[name="outTime"], input[id="outTime"]', '16:00');
      await page.fill('[name="hoursWorked"], input[id="hoursWorked"]', '8');
      await page.fill('[name="overtimeHours"], input[id="overtimeHours"]', '0');
      await page.fill('[name="remarks"], textarea[id="remarks"]', 'On time');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Present')).toBeVisible({ timeout: 5000 });
    });

    test('should support bulk attendance entry', async ({ page }) => {
      await page.click('[data-testid="bulk-attendance-btn"], button:has-text("Bulk Entry")');

      await page.fill('[name="date"]', '2025-02-15');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="attendanceData"]', JSON.stringify([
        { employeeId: 'EMP-001', status: 'Present', inTime: '08:00', outTime: '16:00' },
        { employeeId: 'EMP-002', status: 'Absent' },
        { employeeId: 'EMP-003', status: 'Late', inTime: '09:30', outTime: '16:00' },
      ]));

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Bulk attendance saved')).toBeVisible({ timeout: 5000 });
    });

    test('should filter by date', async ({ page }) => {
      await page.fill('[data-testid="date-filter"], input[type="date"]', '2025-01-15');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toContainText('2025-01-15');
    });

    test('should filter by status', async ({ page }) => {
      await page.selectOption('[data-testid="status-filter"], select[id*="status" i]', 'Present');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toContainText('Present');
    });

    test('should edit attendance', async ({ page }) => {
      await page.click('table tbody tr:first-child [data-testid="edit-btn"], table tbody tr:first-child button:has-text("Edit")');
      await page.selectOption('[name="status"]', 'Late');
      await page.fill('[name="inTime"]', '09:00');
      await page.fill('[name="hoursWorked"]', '7');
      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Late')).toBeVisible({ timeout: 5000 });
    });

    test('should delete attendance', async ({ page }) => {
      await page.click('table tbody tr:first-child [data-testid="delete-btn"], table tbody tr:first-child button:has-text("Delete")');
      await page.click('[data-testid="confirm-delete"], button:has-text("Confirm")');
      await page.waitForTimeout(500);
    });
  });

  test.describe('HR Access', () => {
    test.use({ storageState: '.auth/hr.json' });

    test('should have full CRUD access', async ({ page }) => {
      await page.goto('/attendance');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Attendance")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="date"]', '2025-03-01');
      await page.selectOption('[name="status"]', 'Present');
      await page.selectOption('[name="shift"]', 'second');
      await page.fill('[name="inTime"]', '16:00');
      await page.fill('[name="outTime"]', '00:00');
      await page.fill('[name="hoursWorked"]', '8');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Present')).toBeVisible();
    });
  });

  test.describe('Mine Mate Access', () => {
    test.use({ storageState: '.auth/mine_mate.json' });

    test('should have full CRUD access', async ({ page }) => {
      await page.goto('/attendance');
      await expect(page.locator('table')).toBeVisible();
    });
  });

  test.describe('Mechanical Access', () => {
    test.use({ storageState: '.auth/mechanical.json' });

    test('should have read-only access', async ({ page }) => {
      await page.goto('/attendance');
      await expect(page.locator('table')).toBeVisible();
      await expect(page.locator('button:has-text("Add Attendance")')).not.toBeVisible();
    });
  });

  test.describe('Validation', () => {
    test.use({ storageState: '.auth/admin.json' });

    test('should prevent duplicate attendance for same employee on same date', async ({ page }) => {
      await page.goto('/attendance');
      await page.click('button:has-text("Add Attendance")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="date"]', '2025-05-01');
      await page.selectOption('[name="status"]', 'Present');
      await page.selectOption('[name="shift"]', 'first');
      await page.fill('[name="inTime"]', '08:00');
      await page.fill('[name="outTime"]', '16:00');
      await page.fill('[name="hoursWorked"]', '8');
      await page.click('button[type="submit"]:has-text("Save")');

      // Try duplicate
      await page.click('button:has-text("Add Attendance")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="date"]', '2025-05-01');
      await page.selectOption('[name="status"]', 'Absent');
      await page.selectOption('[name="shift"]', 'first');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=already exists, text=duplicate')).toBeVisible({ timeout: 5000 });
    });
  });
});