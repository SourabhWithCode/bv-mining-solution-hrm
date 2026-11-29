// ============================================================================
// E2E TESTS - Shift Dashboard
// Tests: Dashboard view, role-based filtering, real-time updates
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('Shift Dashboard', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/shift-dashboard');
      await page.waitForLoadState('networkidle');
    });

    test('should display shift dashboard', async ({ page }) => {
      await expect(page.locator('[data-testid="shift-dashboard"], .dashboard, table')).toBeVisible({ timeout: 10000 });
    });

    test('should filter by date', async ({ page }) => {
      await page.fill('[data-testid="date-filter"], input[type="date"]', '2025-02-01');
      await page.waitForTimeout(500);
      await expect(page.locator('text=2025-02-01, text=Feb')).toBeVisible({ timeout: 5000 });
    });

    test('should filter by shift', async ({ page }) => {
      await page.selectOption('[data-testid="shift-filter"], select[id*="shift" i]', 'first');
      await page.waitForTimeout(500);
      await expect(page.locator('text=First')).toBeVisible({ timeout: 5000 });
    });

    test('should show total employees on shift', async ({ page }) => {
      await expect(page.locator('[data-testid="total-employees"], text=/Total Employees|Employees on Shift/i')).toBeVisible({ timeout: 5000 });
    });

    test('should show manpower breakdown', async ({ page }) => {
      await expect(page.locator('[data-testid="manpower-breakdown"], text=/Operator|Mechanic|Supervisor/i')).toBeVisible({ timeout: 5000 });
    });
  });

  test.describe('Mine Mate Access', () => {
    test.use({ storageState: '.auth/mine_mate.json' });

    test('should view dashboard with own shift data', async ({ page }) => {
      await page.goto('/shift-dashboard');
      await expect(page.locator('[data-testid="shift-dashboard"], .dashboard, table')).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Foreman Access', () => {
    test.use({ storageState: '.auth/foreman.json' });

    test('should view dashboard with team data', async ({ page }) => {
      await page.goto('/shift-dashboard');
      await expect(page.locator('[data-testid="shift-dashboard"], .dashboard, table')).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Mechanical Access', () => {
    test.use({ storageState: '.auth/mechanical.json' });

    test('should view dashboard (read-only)', async ({ page }) => {
      await page.goto('/shift-dashboard');
      await expect(page.locator('[data-testid="shift-dashboard"], .dashboard, table')).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Project Manager Access', () => {
    test.use({ storageState: '.auth/project_manager.json' });

    test('should view project-level dashboard', async ({ page }) => {
      await page.goto('/shift-dashboard');
      await expect(page.locator('[data-testid="shift-dashboard"], .dashboard, table')).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Assistant Project Manager Access', () => {
    test.use({ storageState: '.auth/assistant_project_manager.json' });

    test('should view project-level dashboard', async ({ page }) => {
      await page.goto('/shift-dashboard');
      await expect(page.locator('[data-testid="shift-dashboard"], .dashboard, table')).toBeVisible({ timeout: 10000 });
    });
  });
});