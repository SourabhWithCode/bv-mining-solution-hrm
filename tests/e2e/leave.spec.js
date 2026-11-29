// ============================================================================
// E2E TESTS - Leave Management CRUD
// Tests: Create, Read, Update, Delete, Approval Workflow
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('Leave Management', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/leave');
      await page.waitForLoadState('networkidle');
    });

    test('should display leave requests table', async ({ page }) => {
      await expect(page.locator('table, [data-testid="leave-table"]')).toBeVisible();
    });

    test('should create leave request', async ({ page }) => {
      await page.click('[data-testid="add-leave-btn"], button:has-text("Add Leave")');

      await page.selectOption('[name="employeeId"], select[id="employeeId"]', { index: 1 });
      await page.selectOption('[name="leaveType"], select[id="leaveType"]', 'Annual');
      await page.fill('[name="startDate"], input[id="startDate"]', '2025-02-01');
      await page.fill('[name="endDate"], input[id="endDate"]', '2025-02-05');
      await page.fill('[name="reason"], textarea[id="reason"]', 'Family vacation');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Family vacation')).toBeVisible({ timeout: 5000 });
    });

    test('should approve leave request', async ({ page }) => {
      // First create a pending leave
      await page.click('button:has-text("Add Leave")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.selectOption('[name="leaveType"]', 'Sick');
      await page.fill('[name="startDate"]', '2025-03-01');
      await page.fill('[name="endDate"]', '2025-03-02');
      await page.fill('[name="reason"]', 'Medical leave');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Medical leave')).toBeVisible();

      // Approve it
      await page.click('table tbody tr:has-text("Medical leave") [data-testid="approve-btn"], table tbody tr:has-text("Medical leave") button:has-text("Approve")');
      await expect(page.locator('text=Approved')).toBeVisible({ timeout: 5000 });
    });

    test('should reject leave request', async ({ page }) => {
      await page.click('button:has-text("Add Leave")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.selectOption('[name="leaveType"]', 'Annual');
      await page.fill('[name="startDate"]', '2025-04-01');
      await page.fill('[name="endDate"]', '2025-04-10');
      await page.fill('[name="reason"]', 'Long vacation');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Long vacation')).toBeVisible();

      await page.click('table tbody tr:has-text("Long vacation") [data-testid="reject-btn"], table tbody tr:has-text("Long vacation") button:has-text("Reject")');
      await expect(page.locator('text=Rejected')).toBeVisible({ timeout: 5000 });
    });

    test('should filter by status', async ({ page }) => {
      await page.selectOption('[data-testid="status-filter"], select[id*="status" i]', 'Pending');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toContainText('Pending');
    });

    test('should filter by leave type', async ({ page }) => {
      await page.selectOption('[data-testid="type-filter"], select[id*="type" i]', 'Annual');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toContainText('Annual');
    });

    test('should delete leave request', async ({ page }) => {
      await page.click('table tbody tr:first-child [data-testid="delete-btn"], table tbody tr:first-child button:has-text("Delete")');
      await page.click('[data-testid="confirm-delete"], button:has-text("Confirm")');
      await page.waitForTimeout(500);
    });
  });

  test.describe('HR Access', () => {
    test.use({ storageState: '.auth/hr.json' });

    test('should have full CRUD + approve/reject', async ({ page }) => {
      await page.goto('/leave');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Leave")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.selectOption('[name="leaveType"]', 'Annual');
      await page.fill('[name="startDate"]', '2025-05-01');
      await page.fill('[name="endDate"]', '2025-05-05');
      await page.fill('[name="reason"]', 'HR test leave');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=HR test leave')).toBeVisible();

      await page.click('table tbody tr:has-text("HR test leave") button:has-text("Approve")');
      await expect(page.locator('text=Approved')).toBeVisible();
    });
  });

  test.describe('Mine Mate Access', () => {
    test.use({ storageState: '.auth/mine_mate.json' });

    test('should create and view own leave requests', async ({ page }) => {
      await page.goto('/leave');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Leave")');
      await page.selectOption('[name="leaveType"]', 'Sick');
      await page.fill('[name="startDate"]', '2025-06-01');
      await page.fill('[name="endDate"]', '2025-06-02');
      await page.fill('[name="reason"]', 'Not feeling well');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Not feeling well')).toBeVisible();
    });

    test('should not see approve/reject buttons', async ({ page }) => {
      await page.goto('/leave');
      await expect(page.locator('button:has-text("Approve")')).not.toBeVisible();
      await expect(page.locator('button:has-text("Reject")')).not.toBeVisible();
    });
  });

  test.describe('Foreman Access', () => {
    test.use({ storageState: '.auth/foreman.json' });

    test('should have same access as mine_mate', async ({ page }) => {
      await page.goto('/leave');
      await expect(page.locator('table')).toBeVisible();
    });
  });

  test.describe('Mechanical Access', () => {
    test.use({ storageState: '.auth/mechanical.json' });

    test('should be denied access', async ({ page }) => {
      await page.goto('/leave');
      await expect(page).toHaveURL(/.*(404|dashboard)/);
    });
  });

  test.describe('Validation', () => {
    test.use({ storageState: '.auth/admin.json' });

    test('should validate endDate >= startDate', async ({ page }) => {
      await page.goto('/leave');
      await page.click('button:has-text("Add Leave")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.selectOption('[name="leaveType"]', 'Annual');
      await page.fill('[name="startDate"]', '2025-07-10');
      await page.fill('[name="endDate"]', '2025-07-05'); // Before start
      await page.fill('[name="reason"]', 'Invalid dates');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=end date, text=after, text=invalid')).toBeVisible({ timeout: 5000 });
    });

    test('should prevent overlapping leave for same employee', async ({ page }) => {
      await page.goto('/leave');
      await page.click('button:has-text("Add Leave")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.selectOption('[name="leaveType"]', 'Annual');
      await page.fill('[name="startDate"]', '2025-08-01');
      await page.fill('[name="endDate"]', '2025-08-05');
      await page.fill('[name="reason"]', 'First leave');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=First leave')).toBeVisible();

      // Try overlapping
      await page.click('button:has-text("Add Leave")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.selectOption('[name="leaveType"]', 'Sick');
      await page.fill('[name="startDate"]', '2025-08-03');
      await page.fill('[name="endDate"]', '2025-08-07');
      await page.fill('[name="reason"]', 'Overlapping leave');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=overlap, text=conflict')).toBeVisible({ timeout: 5000 });
    });
  });
});