// ============================================================================
// E2E TESTS - Overtime CRUD
// Tests: Create, Read, Update, Delete, Approval Workflow
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('Overtime Management', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/overtime');
      await page.waitForLoadState('networkidle');
    });

    test('should display overtime table', async ({ page }) => {
      await expect(page.locator('table, [data-testid="overtime-table"]')).toBeVisible();
    });

    test('should create overtime entry (any status)', async ({ page }) => {
      await page.click('[data-testid="add-overtime-btn"], button:has-text("Add Overtime")');

      await page.selectOption('[name="employeeId"], select[id="employeeId"]', { index: 1 });
      await page.fill('[name="workDate"], input[id="workDate"]', '2025-02-01');
      await page.fill('[name="hours"], input[id="hours"]', '3');
      await page.fill('[name="reason"], textarea[id="reason"]', 'Emergency repair');
      await page.selectOption('[name="approvalStatus"], select[id="approvalStatus"]', 'Approved');
      await page.fill('[name="approvedBy"]', 'user-admin-0');
      await page.fill('[name="approvedAt"]', new Date().toISOString());

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Approved')).toBeVisible({ timeout: 5000 });
    });

    test('should approve pending overtime', async ({ page }) => {
      await page.click('button:has-text("Add Overtime")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="workDate"]', '2025-03-01');
      await page.fill('[name="hours"]', '2');
      await page.fill('[name="reason"]', 'Pending approval test');
      await page.selectOption('[name="approvalStatus"]', 'Pending');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Pending approval test')).toBeVisible();

      await page.click('table tbody tr:has-text("Pending approval test") [data-testid="approve-btn"], table tbody tr:has-text("Pending approval test") button:has-text("Approve")');
      await expect(page.locator('text=Approved')).toBeVisible({ timeout: 5000 });
    });

    test('should reject pending overtime', async ({ page }) => {
      await page.click('button:has-text("Add Overtime")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="workDate"]', '2025-04-01');
      await page.fill('[name="hours"]', '4');
      await page.fill('[name="reason"]', 'Reject test');
      await page.selectOption('[name="approvalStatus"]', 'Pending');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Reject test')).toBeVisible();

      await page.click('table tbody tr:has-text("Reject test") [data-testid="reject-btn"], table tbody tr:has-text("Reject test") button:has-text("Reject")');
      await expect(page.locator('text=Rejected')).toBeVisible({ timeout: 5000 });
    });

    test('should filter by approval status', async ({ page }) => {
      await page.selectOption('[data-testid="status-filter"], select[id*="status" i]', 'Pending');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toContainText('Pending');
    });

    test('should delete overtime', async ({ page }) => {
      await page.click('table tbody tr:first-child [data-testid="delete-btn"], table tbody tr:first-child button:has-text("Delete")');
      await page.click('[data-testid="confirm-delete"], button:has-text("Confirm")');
      await page.waitForTimeout(500);
    });
  });

  test.describe('Mine Mate Access', () => {
    test.use({ storageState: '.auth/mine_mate.json' });

    test('should create pending overtime only', async ({ page }) => {
      await page.goto('/overtime');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Overtime")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="workDate"]', '2025-05-01');
      await page.fill('[name="hours"]', '2');
      await page.fill('[name="reason"]', 'Mine mate overtime');
      // Should only be able to select Pending
      await page.selectOption('[name="approvalStatus"]', 'Pending');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Pending')).toBeVisible();
    });

    test('should be denied from creating approved overtime', async ({ page }) => {
      await page.goto('/overtime');
      await page.click('button:has-text("Add Overtime")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="workDate"]', '2025-05-02');
      await page.fill('[name="hours"]', '2');
      await page.fill('[name="reason"]', 'Attempt approved');
      await page.selectOption('[name="approvalStatus"]', 'Approved');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Can only insert pending, text=Forbidden, text=not allowed')).toBeVisible({ timeout: 5000 });
    });

    test('should update own pending overtime', async ({ page }) => {
      await page.goto('/overtime');
      await page.click('button:has-text("Add Overtime")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="workDate"]', '2025-06-01');
      await page.fill('[name="hours"]', '2');
      await page.fill('[name="reason"]', 'Original');
      await page.selectOption('[name="approvalStatus"]', 'Pending');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Original')).toBeVisible();

      await page.click('table tbody tr:has-text("Original") button:has-text("Edit")');
      await page.fill('[name="hours"]', '3');
      await page.fill('[name="reason"]', 'Updated');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Updated')).toBeVisible();
    });
  });

  test.describe('Foreman Access', () => {
    test.use({ storageState: '.auth/foreman.json' });

    test('should have same access as mine_mate', async ({ page }) => {
      await page.goto('/overtime');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Overtime")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="workDate"]', '2025-07-01');
      await page.fill('[name="hours"]', '2');
      await page.fill('[name="reason"]', 'Foreman overtime');
      await page.selectOption('[name="approvalStatus"]', 'Pending');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Pending')).toBeVisible();
    });
  });

  test.describe('Mechanical Access', () => {
    test.use({ storageState: '.auth/mechanical.json' });

    test('should have read-only access', async ({ page }) => {
      await page.goto('/overtime');
      await expect(page.locator('table')).toBeVisible();
      await expect(page.locator('button:has-text("Add Overtime")')).not.toBeVisible();
    });
  });

  test.describe('Validation', () => {
    test.use({ storageState: '.auth/admin.json' });

    test('should validate hours > 0', async ({ page }) => {
      await page.goto('/overtime');
      await page.click('button:has-text("Add Overtime")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="workDate"]', '2025-08-01');
      await page.fill('[name="hours"]', '0');
      await page.fill('[name="reason"]', 'Invalid hours');
      await page.selectOption('[name="approvalStatus"]', 'Pending');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=hours, text=greater than, text=invalid')).toBeVisible({ timeout: 5000 });
    });

    test('should validate hours <= 24', async ({ page }) => {
      await page.goto('/overtime');
      await page.click('button:has-text("Add Overtime")');
      await page.selectOption('[name="employeeId"]', { index: 1 });
      await page.fill('[name="workDate"]', '2025-09-01');
      await page.fill('[name="hours"]', '25');
      await page.fill('[name="reason"]', 'Invalid hours');
      await page.selectOption('[name="approvalStatus"]', 'Pending');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=24, text=maximum, text=invalid')).toBeVisible({ timeout: 5000 });
    });
  });
});