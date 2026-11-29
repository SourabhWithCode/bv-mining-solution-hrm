// ============================================================================
// PLAYWRIGHT AUTH SETUP TEST
// Creates authenticated sessions for all roles
// ============================================================================

import { test as setup, expect } from '@playwright/test';
import { resolve } from 'path';
import { writeFileSync, mkdirSync, existsSync } from 'fs';

// Test user credentials (these would match the mock Supabase users)
const TEST_USERS = [
  { name: 'admin', email: 'admin@test.bvmining.com', password: 'test123', role: 'admin' },
  { name: 'hr', email: 'hr@test.bvmining.com', password: 'test123', role: 'hr' },
  { name: 'accountant', email: 'accountant@test.bvmining.com', password: 'test123', role: 'accountant' },
  { name: 'store', email: 'store@test.bvmining.com', password: 'test123', role: 'store' },
  { name: 'mechanical', email: 'mechanical@test.bvmining.com', password: 'test123', role: 'mechanical' },
  { name: 'mine_mate', email: 'mine_mate@test.bvmining.com', password: 'test123', role: 'mine_mate' },
  { name: 'foreman', email: 'foreman@test.bvmining.com', password: 'test123', role: 'foreman' },
  { name: 'project_manager', email: 'project_manager@test.bvmining.com', password: 'test123', role: 'project_manager' },
  { name: 'assistant_project_manager', email: 'assistant_project_manager@test.bvmining.com', password: 'test123', role: 'assistant_project_manager' },
  { name: 'director', email: 'director@test.bvmining.com', password: 'test123', role: 'director' },
];

// Page access for each role
const ROLE_PAGES = {
  admin: ['dashboard', 'employee_records', 'employees_data', 'shift_board', 'mining_report', 'attendance', 'monthly_attendance', 'leave', 'stock_management', 'ppe_issue_records', 'stock_returns', 'reports', 'accounting', 'audit_log', 'user_management'],
  hr: ['dashboard', 'employee_records', 'employees_data', 'attendance', 'monthly_attendance', 'leave', 'reports', 'accounting'],
  accountant: ['dashboard', 'leave', 'accounting'],
  store: ['dashboard', 'leave', 'stock_management', 'ppe_issue_records', 'stock_returns'],
  mechanical: ['dashboard', 'leave'],
  mine_mate: ['dashboard', 'leave', 'shift_board', 'mining_report'],
  foreman: ['dashboard', 'leave', 'shift_board', 'mining_report'],
  project_manager: ['dashboard', 'leave'],
  assistant_project_manager: ['dashboard', 'leave'],
  director: ['dashboard', 'leave', 'accounting'],
};

setup.describe.configure({ retries: 0 });

for (const user of TEST_USERS) {
  setup(`authenticate as ${user.name}`, async ({ page }) => {
    console.log(`🔐 Authenticating as ${user.name} (${user.role})...`);

    // Go to login page
    await page.goto('/login.html', { waitUntil: 'networkidle' });

    // Wait for login form to be ready
    await page.waitForSelector('#email', { state: 'visible', timeout: 10000 });
    await page.waitForSelector('#password', { state: 'visible' });

    // Fill in credentials
    await page.fill('#email', user.email);
    await page.fill('#password', user.password);

    // Click login button
    await page.click('button[type="submit"]:has-text("Login")');

    // Wait for redirect to dashboard or error
    await page.waitForURL(/.*(dashboard|index\.html)/, { timeout: 15000 }).catch(() => {});

    // Check if login was successful by looking for dashboard elements
    const isLoggedIn = await page.locator('#userName, .user-name, [data-user-role]').isVisible({ timeout: 5000 }).catch(() => false);

    if (!isLoggedIn) {
      // Check for error message
      const errorMsg = await page.locator('.error-message, .alert-danger, #loginError').textContent().catch(() => '');
      console.log(`⚠️ Login may have failed for ${user.name}: ${errorMsg}`);
    }

    // Get the storage state
    const storageState = await page.context().storageState();

    // Ensure auth directory exists
    const authDir = resolve('./tests/e2e/.auth');
    if (!existsSync(authDir)) {
      mkdirSync(authDir, { recursive: true });
    }

    // Save auth state for this user
    writeFileSync(resolve(authDir, `${user.name}.json`), JSON.stringify(storageState, null, 2));

    console.log(`✅ Saved auth state for ${user.name}`);
  });
}

// Also create a teardown test
import { test as teardown } from '@playwright/test';

teardown('cleanup auth states', async () => {
  console.log('🧹 Teardown: Auth states preserved for debugging');
  // We keep the auth states for debugging purposes
});