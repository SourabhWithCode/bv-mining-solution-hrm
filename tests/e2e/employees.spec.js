// ============================================================================
// E2E TESTS - Employees CRUD
// Tests: Create, Read, Update, Delete, Search, Filter, Role Access
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('Employees Management', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/employees');
      await page.waitForLoadState('networkidle');
    });

    test('should display employees table', async ({ page }) => {
      await expect(page.locator('table, [data-testid="employees-table"]')).toBeVisible();
    });

    test('should create new employee', async ({ page }) => {
      await page.click('[data-testid="add-employee-btn"], button:has-text("Add Employee")');

      // Fill form
      await page.fill('[name="employeeCode"], input[id="employeeCode"]', 'EMP-TEST-001');
      await page.fill('[name="firstName"], input[id="firstName"]', 'Test');
      await page.fill('[name="surname"], input[id="surname"]', 'Employee');
      await page.fill('[name="email"], input[id="email"]', 'test.employee@test.com');
      await page.fill('[name="phone"], input[id="phone"]', '9876543210');
      await page.selectOption('[name="department"], select[id="department"]', 'Mining');
      await page.selectOption('[name="role"], select[id="role"]', 'Operator');
      await page.fill('[name="dateOfJoining"], input[id="dateOfJoining"]', '2025-01-15');
      await page.fill('[name="basicSalary"], input[id="basicSalary"]', '25000');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      // Verify success
      await expect(page.locator('text=EMP-TEST-001')).toBeVisible({ timeout: 5000 });
    });

    test('should search employees', async ({ page }) => {
      await page.fill('[data-testid="search-input"], input[placeholder*="search" i]', 'EMP-');
      await page.waitForTimeout(500);
      await expect(page.locator('table tbody tr')).toHaveCountGreaterThan(0);
    });

    test('should filter by department', async ({ page }) => {
      await page.selectOption('[data-testid="dept-filter"], select[id*="department" i]', 'Mining');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toContainText('Mining');
    });

    test('should edit employee', async ({ page }) => {
      // Click edit on first row
      await page.click('table tbody tr:first-child [data-testid="edit-btn"], table tbody tr:first-child button:has-text("Edit")');

      await page.fill('[name="firstName"], input[id="firstName"]', 'Updated');
      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Updated')).toBeVisible({ timeout: 5000 });
    });

    test('should delete employee', async ({ page }) => {
      // Create a test employee first
      await page.click('[data-testid="add-employee-btn"], button:has-text("Add Employee")');
      await page.fill('[name="employeeCode"]', 'EMP-DELETE-001');
      await page.fill('[name="firstName"]', 'Delete');
      await page.fill('[name="surname"]', 'Me');
      await page.fill('[name="email"]', 'delete@test.com');
      await page.fill('[name="phone"]', '9876543211');
      await page.selectOption('[name="department"]', 'Mining');
      await page.selectOption('[name="role"]', 'Helper');
      await page.fill('[name="dateOfJoining"]', '2025-01-15');
      await page.fill('[name="basicSalary"]', '20000');
      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=EMP-DELETE-001')).toBeVisible();

      // Now delete it
      await page.click('table tbody tr:has-text("EMP-DELETE-001") [data-testid="delete-btn"], table tbody tr:has-text("EMP-DELETE-001") button:has-text("Delete")');
      await page.click('[data-testid="confirm-delete"], button:has-text("Confirm")');

      await expect(page.locator('text=EMP-DELETE-001')).not.toBeVisible({ timeout: 5000 });
    });
  });

  test.describe('HR Access', () => {
    test.use({ storageState: '.auth/hr.json' });

    test('should have full CRUD access', async ({ page }) => {
      await page.goto('/employees');
      await expect(page.locator('table')).toBeVisible();

      // Create
      await page.click('button:has-text("Add Employee")');
      await page.fill('[name="employeeCode"]', 'EMP-HR-001');
      await page.fill('[name="firstName"]', 'HR');
      await page.fill('[name="surname"]', 'Created');
      await page.fill('[name="email"]', 'hr.created@test.com');
      await page.fill('[name="phone"]', '9876543212');
      await page.selectOption('[name="department"]', 'HR');
      await page.selectOption('[name="role"]', 'HR Assistant');
      await page.fill('[name="dateOfJoining"]', '2025-01-15');
      await page.fill('[name="basicSalary"]', '30000');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=EMP-HR-001')).toBeVisible();

      // Delete
      await page.click('table tbody tr:has-text("EMP-HR-001") button:has-text("Delete")');
      await page.click('button:has-text("Confirm")');
      await expect(page.locator('text=EMP-HR-001')).not.toBeVisible();
    });
  });

  test.describe('Mine Mate Access', () => {
    test.use({ storageState: '.auth/mine_mate.json' });

    test('should have read-only access', async ({ page }) => {
      await page.goto('/employees');
      await expect(page.locator('table')).toBeVisible();

      // Should not see add button
      await expect(page.locator('button:has-text("Add Employee")')).not.toBeVisible();
      // Or if visible, should be disabled
    });

    test('should not be able to edit', async ({ page }) => {
      await page.goto('/employees');
      await expect(page.locator('table tbody tr:first-child button:has-text("Edit")')).not.toBeVisible();
    });
  });

  test.describe('Mechanical Access', () => {
    test.use({ storageState: '.auth/mechanical.json' });

    test('should be denied access to employees page', async ({ page }) => {
      await page.goto('/employees');
      // Should redirect to 404 or dashboard
      await expect(page).toHaveURL(/.*(404|dashboard)/);
    });
  });
});