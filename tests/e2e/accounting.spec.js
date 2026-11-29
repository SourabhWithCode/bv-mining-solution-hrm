// ============================================================================
// E2E TESTS - Accounting CRUD
// Tests: Chart of Accounts, Transactions, Balance Calculations
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('Accounting Management', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/accounting');
      await page.waitForLoadState('networkidle');
    });

    test('should display chart of accounts', async ({ page }) => {
      await expect(page.locator('table, [data-testid="accounts-table"]')).toBeVisible();
    });

    test('should create account', async ({ page }) => {
      await page.click('[data-testid="add-account-btn"], button:has-text("Add Account")');

      await page.fill('[name="code"], input[id="code"]', 'TEST-001');
      await page.fill('[name="name"], input[id="name"]', 'Test Account');
      await page.selectOption('[name="type"], select[id="type"]', 'Expense');
      await page.selectOption('[name="parentId"], select[id="parentId"]', { index: 0 });
      await page.fill('[name="description"], textarea[id="description"]', 'Test description');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Test Account')).toBeVisible({ timeout: 5000 });
    });

    test('should create transaction (income)', async ({ page }) => {
      await page.click('[data-testid="transactions-tab"], button:has-text("Transactions")');
      await page.click('[data-testid="add-transaction-btn"], button:has-text("Add Transaction")');

      await page.fill('[name="date"], input[id="date"]', '2025-02-01');
      await page.selectOption('[name="accountId"], select[id="accountId"]', { index: 1 });
      await page.selectOption('[name="type"], select[id="type"]', 'Income');
      await page.fill('[name="amount"], input[id="amount"]', '50000');
      await page.fill('[name="description"], textarea[id="description"]', 'Revenue from mining');
      await page.fill('[name="reference"], input[id="reference"]', 'INV-2025-001');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Income')).toBeVisible({ timeout: 5000 });
    });

    test('should create transaction (expense)', async ({ page }) => {
      await page.click('[data-testid="transactions-tab"], button:has-text("Transactions")');
      await page.click('[data-testid="add-transaction-btn"], button:has-text("Add Transaction")');

      await page.fill('[name="date"]', '2025-02-02');
      await page.selectOption('[name="accountId"]', { index: 1 });
      await page.selectOption('[name="type"]', 'Expense');
      await page.fill('[name="amount"]', '15000');
      await page.fill('[name="description"]', 'Equipment maintenance');
      await page.fill('[name="reference"]', 'EXP-2025-001');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Expense')).toBeVisible({ timeout: 5000 });
    });

    test('should show account balances', async ({ page }) => {
      await page.click('[data-testid="accounts-tab"], button:has-text("Accounts")');
      // Wait for balance calculations
      await page.waitForTimeout(1000);
      const balanceCells = page.locator('[data-testid="balance"], td:has-text("₹")');
      await expect(balanceCells.first()).toBeVisible({ timeout: 5000 });
    });

    test('should filter transactions by date range', async ({ page }) => {
      await page.click('[data-testid="transactions-tab"], button:has-text("Transactions")');
      await page.fill('[data-testid="date-from"]', '2025-01-01');
      await page.fill('[data-testid="date-to"]', '2025-12-31');
      await page.click('[data-testid="filter-btn"], button:has-text("Filter")');
      await page.waitForTimeout(500);
      const rows = page.locator('table tbody tr');
      await expect(rows.first()).toBeVisible();
    });

    test('should delete account', async ({ page }) => {
      await page.click('table tbody tr:first-child [data-testid="delete-btn"], table tbody tr:first-child button:has-text("Delete")');
      await page.click('[data-testid="confirm-delete"], button:has-text("Confirm")');
      await page.waitForTimeout(500);
    });
  });

  test.describe('Accountant Access', () => {
    test.use({ storageState: '.auth/accountant.json' });

    test('should have full CRUD on accounts and transactions', async ({ page }) => {
      await page.goto('/accounting');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Account")');
      await page.fill('[name="code"]', 'ACC-001');
      await page.fill('[name="name"]', 'Accountant Test');
      await page.selectOption('[name="type"]', 'Asset');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Accountant Test')).toBeVisible();
    });
  });

  test.describe('HR Access', () => {
    test.use({ storageState: '.auth/hr.json' });

    test('should have read-only access', async ({ page }) => {
      await page.goto('/accounting');
      await expect(page.locator('table')).toBeVisible();
      await expect(page.locator('button:has-text("Add Account")')).not.toBeVisible();
      await expect(page.locator('button:has-text("Add Transaction")')).not.toBeVisible();
    });
  });

  test.describe('Validation', () => {
    test.use({ storageState: '.auth/admin.json' });

    test('should validate unique account code', async ({ page }) => {
      await page.goto('/accounting');
      await page.click('button:has-text("Add Account")');
      await page.fill('[name="code"]', 'DUPLICATE');
      await page.fill('[name="name"]', 'First');
      await page.selectOption('[name="type"]', 'Asset');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=First')).toBeVisible();

      await page.click('button:has-text("Add Account")');
      await page.fill('[name="code"]', 'DUPLICATE');
      await page.fill('[name="name"]', 'Second');
      await page.selectOption('[name="type"]', 'Liability');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=already exists, text=duplicate, text=unique')).toBeVisible({ timeout: 5000 });
    });

    test('should validate amount > 0', async ({ page }) => {
      await page.goto('/accounting');
      await page.click('[data-testid="transactions-tab"], button:has-text("Transactions")');
      await page.click('button:has-text("Add Transaction")');
      await page.fill('[name="date"]', '2025-03-01');
      await page.selectOption('[name="accountId"]', { index: 1 });
      await page.selectOption('[name="type"]', 'Income');
      await page.fill('[name="amount"]', '0');
      await page.click('button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=amount, text=greater than, text=invalid')).toBeVisible({ timeout: 5000 });
    });
  });
});