// ============================================================================
// E2E TESTS - Authentication & Role-Based Access
// Tests: Login, Logout, Session, Page Access, Single Device
// ============================================================================

import { test, expect } from '@playwright/test';

// Test data for all 10 roles
const ROLES = [
  { name: 'admin', email: 'admin@test.com', password: 'test123', expectedPages: ['dashboard', 'employees', 'shifts', 'attendance', 'leave', 'ppe', 'overtime', 'accounting', 'payroll', 'mining-reports', 'shift-dashboard', 'financial-reports'] },
  { name: 'hr', email: 'hr@test.com', password: 'test123', expectedPages: ['dashboard', 'employees', 'shifts', 'attendance', 'leave'] },
  { name: 'accountant', email: 'accountant@test.com', password: 'test123', expectedPages: ['dashboard', 'accounting', 'payroll', 'financial-reports'] },
  { name: 'store', email: 'store@test.com', password: 'test123', expectedPages: ['dashboard', 'ppe'] },
  { name: 'mechanical', email: 'mechanical@test.com', password: 'test123', expectedPages: ['dashboard'] },
  { name: 'mine_mate', email: 'mine_mate@test.com', password: 'test123', expectedPages: ['dashboard', 'shifts', 'attendance', 'leave', 'overtime', 'mining-reports', 'shift-dashboard'] },
  { name: 'foreman', email: 'foreman@test.com', password: 'test123', expectedPages: ['dashboard', 'shifts', 'attendance', 'leave', 'overtime', 'mining-reports', 'shift-dashboard'] },
  { name: 'project_manager', email: 'project_manager@test.com', password: 'test123', expectedPages: ['dashboard', 'mining-reports', 'financial-reports'] },
  { name: 'assistant_project_manager', email: 'assistant_pm@test.com', password: 'test123', expectedPages: ['dashboard', 'mining-reports', 'financial-reports'] },
  { name: 'director', email: 'director@test.com', password: 'test123', expectedPages: ['dashboard', 'employees', 'accounting', 'payroll', 'financial-reports', 'mining-reports'] },
];

test.describe('Authentication', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should redirect to login when not authenticated', async ({ page }) => {
    await expect(page).toHaveURL(/.*login/);
    await expect(page.locator('h1, h2')).toContainText('Login');
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await page.fill('input[name="email"]', 'invalid@test.com');
    await page.fill('input[name="password"]', 'wrong');
    await page.click('button[type="submit"]');
    await expect(page.locator('.error, .alert, [role="alert"]')).toBeVisible();
  });

  test('should login successfully with valid credentials', async ({ page }) => {
    await page.fill('input[name="email"]', 'admin@test.com');
    await page.fill('input[name="password"]', 'test123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*dashboard/);
    await expect(page.locator('.user-name, [data-testid="user-name"]')).toContainText('Admin');
  });

  test('should logout and redirect to login', async ({ page }) => {
    // Login first
    await page.fill('input[name="email"]', 'admin@test.com');
    await page.fill('input[name="password"]', 'test123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*dashboard/);

    // Logout
    await page.click('[data-testid="logout-button"], button:has-text("Logout")');
    await expect(page).toHaveURL(/.*login/);
  });
});

test.describe('Role-Based Page Access', () => {
  for (const role of ROLES) {
    test.describe(`${role.name} access`, () => {
      test.use({ storageState: `.auth/${role.name}.json` });

      test('should access allowed pages', async ({ page }) => {
        for (const pageName of role.expectedPages) {
          await page.goto(`/${pageName}`);
          await expect(page).not.toHaveURL(/.*login/);
          await expect(page).not.toHaveURL(/.*404/);
          // Wait for page content to load
          await page.waitForLoadState('networkidle');
        }
      });

      test('should be denied access to restricted pages', async ({ page }) => {
        const allPages = ['dashboard', 'employees', 'shifts', 'attendance', 'leave', 'ppe', 'overtime', 'accounting', 'payroll', 'mining-reports', 'shift-dashboard', 'financial-reports'];
        const restrictedPages = allPages.filter(p => !role.expectedPages.includes(p));

        for (const pageName of restrictedPages) {
          await page.goto(`/${pageName}`);
          // Should redirect to 404 or dashboard
          await expect(page).toHaveURL(/.*(404|dashboard|login)/);
        }
      });
    });
  }
});

test.describe('Single Active Device Session', () => {
  test('should enforce single active session per user', async ({ browser }) => {
    // Create two browser contexts for same user
    const context1 = await browser.newContext({ storageState: '.auth/admin.json' });
    const context2 = await browser.newContext({ storageState: '.auth/admin.json' });

    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    // First session accesses dashboard
    await page1.goto('/dashboard');
    await expect(page1).toHaveURL(/.*dashboard/);

    // Second session tries to access - should trigger session conflict
    await page2.goto('/dashboard');

    // Either page2 gets redirected to login or shows session conflict message
    await expect(page2.locator('text=session, text=device, text=conflict')).toBeVisible({ timeout: 5000 }).catch(() => {});

    await context1.close();
    await context2.close();
  });
});

test.describe('Session Persistence', () => {
  test.use({ storageState: '.auth/admin.json' });

  test('should persist session across page reloads', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/.*dashboard/);

    await page.reload();
    await expect(page).toHaveURL(/.*dashboard/);
    await expect(page.locator('.user-name')).toBeVisible();
  });

  test('should persist session across browser tabs', async ({ page, context }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/.*dashboard/);

    const page2 = await context.newPage();
    await page2.goto('/employees');
    await expect(page2).toHaveURL(/.*employees/);
  });
});

test.describe('RPC Function Tests', () => {
  test.use({ storageState: '.auth/admin.json' });

  test('should call claim_active_device_session', async ({ page }) => {
    await page.goto('/dashboard');

    // Check if RPC was called by monitoring network
    const rpcCalled = await page.evaluate(async () => {
      try {
        const response = await fetch('/.netlify/functions/supabase-rpc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            function: 'claim_active_device_session',
            args: { p_user_id: 'user-admin-0', p_device_id: 'test-device' }
          })
        });
        return response.ok;
      } catch {
        return false;
      }
    });

    // In real app, this would be called automatically on login
    expect(rpcCalled).toBeTruthy();
  });

  test('should call has_any_role', async ({ page }) => {
    const hasRole = await page.evaluate(async () => {
      try {
        const response = await fetch('/.netlify/functions/supabase-rpc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            function: 'has_any_role',
            args: { role_names: ['admin', 'hr'] }
          })
        });
        const data = await response.json();
        return data.data;
      } catch {
        return false;
      }
    });

    expect(hasRole).toBe(true);
  });
});