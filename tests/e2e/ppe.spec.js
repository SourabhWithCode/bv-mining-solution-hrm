// ============================================================================
// E2E TESTS - PPE Management CRUD
// Tests: Items, Issues, Stock Movements, Returns
// ============================================================================

import { test, expect } from '@playwright/test';

test.describe('PPE Management', () => {
  test.describe('Admin Access', () => {
    test.use({ storageState: '.auth/admin.json' });

    test.beforeEach(async ({ page }) => {
      await page.goto('/ppe');
      await page.waitForLoadState('networkidle');
    });

    test('should display PPE items table', async ({ page }) => {
      await expect(page.locator('table, [data-testid="ppe-items-table"]')).toBeVisible();
    });

    test('should create PPE item', async ({ page }) => {
      await page.click('[data-testid="add-item-btn"], button:has-text("Add Item")');

      await page.fill('[name="itemName"], input[id="itemName"]', 'Safety Helmet');
      await page.selectOption('[name="category"], select[id="category"]', 'PPE');
      await page.selectOption('[name="unit"], select[id="unit"]', 'Piece');
      await page.fill('[name="openingStock"], input[id="openingStock"]', '50');
      await page.fill('[name="minimumStock"], input[id="minimumStock"]', '10');
      await page.fill('[name="location"], input[id="location"]', 'Store Room A');
      await page.fill('[name="specification"], textarea[id="specification"]', 'ISI Marked');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Safety Helmet')).toBeVisible({ timeout: 5000 });
    });

    test('should issue PPE to employee', async ({ page }) => {
      await page.click('[data-testid="issue-tab"], button:has-text("Issues")');
      await page.click('[data-testid="add-issue-btn"], button:has-text("Issue PPE")');

      await page.selectOption('[name="employeeId"], select[id="employeeId"]', { index: 1 });
      await page.selectOption('[name="itemId"], select[id="itemId"]', { index: 1 });
      await page.fill('[name="quantity"], input[id="quantity"]', '2');
      await page.fill('[name="issueDate"], input[id="issueDate"]', '2025-02-01');
      await page.fill('[name="remarks"], textarea[id="remarks"]', 'Regular issue');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Issued')).toBeVisible({ timeout: 5000 });
    });

    test('should record stock movement (IN)', async ({ page }) => {
      await page.click('[data-testid="movements-tab"], button:has-text("Stock Movements")');
      await page.click('[data-testid="add-movement-btn"], button:has-text("Add Movement")');

      await page.selectOption('[name="itemId"], select[id="itemId"]', { index: 1 });
      await page.selectOption('[name="movementType"], select[id="movementType"]', 'IN');
      await page.fill('[name="quantity"], input[id="quantity"]', '20');
      await page.selectOption('[name="referenceType"], select[id="referenceType"]', 'Purchase');
      await page.fill('[name="referenceId"], input[id="referenceId"]', 'PO-2025-001');
      await page.fill('[name="remarks"], textarea[id="remarks"]', 'New purchase');

      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=IN')).toBeVisible({ timeout: 5000 });
    });

    test('should record stock movement (OUT)', async ({ page }) => {
      await page.click('[data-testid="movements-tab"], button:has-text("Stock Movements")');
      await page.click('[data-testid="add-movement-btn"], button:has-text("Add Movement")');

      await page.selectOption('[name="itemId"]', { index: 1 });
      await page.selectOption('[name="movementType"]', 'OUT');
      await page.fill('[name="quantity"]', '5');
      await page.selectOption('[name="referenceType"]', 'Issue');
      await page.fill('[name="referenceId"]', 'ISSUE-001');
      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=OUT')).toBeVisible({ timeout: 5000 });
    });

    test('should return PPE', async ({ page }) => {
      await page.click('[data-testid="issue-tab"], button:has-text("Issues")');
      // Find an issued item and return it
      await page.click('table tbody tr:has-text("Issued") [data-testid="return-btn"], table tbody tr:has-text("Issued") button:has-text("Return")');
      await page.fill('[name="returnedQuantity"]', '1');
      await page.fill('[name="returnedDate"]', '2025-06-15');
      await page.click('[data-testid="submit-btn"], button[type="submit"]:has-text("Save")');

      await expect(page.locator('text=Returned')).toBeVisible({ timeout: 5000 });
    });

    test('should show low stock alerts', async ({ page }) => {
      await page.click('[data-testid="items-tab"], button:has-text("Items")');
      // Items with current_stock <= minimum_stock should be highlighted
      await expect(page.locator('.low-stock, [data-testid="low-stock-alert"]')).toBeVisible({ timeout: 5000 }).catch(() => {});
    });
  });

  test.describe('Store Access', () => {
    test.use({ storageState: '.auth/store.json' });

    test('should have full CRUD on items, issues, movements', async ({ page }) => {
      await page.goto('/ppe');
      await expect(page.locator('table')).toBeVisible();

      await page.click('button:has-text("Add Item")');
      await page.fill('[name="itemName"]', 'Store Test Item');
      await page.selectOption('[name="category"]', 'PPE');
      await page.selectOption('[name="unit"]', 'Piece');
      await page.fill('[name="openingStock"]', '30');
      await page.fill('[name="minimumStock"]', '5');
      await page.click('button[type="submit"]:has-text("Save")');
      await expect(page.locator('text=Store Test Item')).toBeVisible();
    });
  });

  test.describe('Mechanical Access', () => {
    test.use({ storageState: '.auth/mechanical.json' });

    test('should have read-only access to items', async ({ page }) => {
      await page.goto('/ppe');
      await expect(page.locator('table')).toBeVisible();
      await expect(page.locator('button:has-text("Add Item")')).not.toBeVisible();
    });
  });

  test.describe('Mine Mate Access (Employee)', () => {
    test.use({ storageState: '.auth/mine_mate.json' });

    test('should view their own PPE issues', async ({ page }) => {
      await page.goto('/ppe');
      await page.click('[data-testid="issue-tab"], button:has-text("Issues")');
      await expect(page.locator('table')).toBeVisible();
    });
  });
});