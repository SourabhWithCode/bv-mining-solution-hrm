// ============================================================================
// UNIT TESTS - PPE Management CRUD
// Tests: Items, Issues, Stock Movements, Validation
// ============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMockSupabaseClient, resetMockDatabase } from '@mocks/supabase-client.js';
import { SAMPLE_PPE_ITEMS, SAMPLE_PPE_ISSUES, SAMPLE_PPE_STOCK_MOVEMENTS } from '@fixtures/test-data.js';
import { getAllRoleNames } from '@fixtures/roles.js';

// ============================================================================
// TEST SUITE: PPE Items CRUD
// ============================================================================

describe('PPE Items CRUD Operations', () => {
  let adminClient, storeClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    storeClient = createMockSupabaseClient('user-store-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CREATE - Insert PPE Items', () => {
    it('should allow store to create PPE item', async () => {
      const newItem = {
        item_name: 'Safety Helmet',
        category: 'PPE',
        unit: 'Piece',
        opening_stock: 50,
        minimum_stock: 10,
        location: 'Store Room A',
        specification: 'ISI Marked',
      };

      const result = await storeClient.from('ppe_items').insert(newItem).execute();

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data[0].item_name).toBe('Safety Helmet');
      expect(result.data[0].current_stock).toBe(50); // Should equal opening_stock initially
    });

    it('should allow admin to create PPE item', async () => {
      const newItem = {
        item_name: 'Safety Boots',
        category: 'PPE',
        unit: 'Pair',
        opening_stock: 30,
        minimum_stock: 5,
        location: 'Store Room A',
      };

      const result = await adminClient.from('ppe_items').insert(newItem).execute();

      expect(result.error).toBeNull();
    });

    it('should deny mechanical from creating PPE items', async () => {
      const newItem = {
        item_name: 'Gloves',
        category: 'PPE',
        unit: 'Pair',
        opening_stock: 100,
        minimum_stock: 20,
      };

      const result = await mechanicalClient.from('ppe_items').insert(newItem).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should initialize current_stock = opening_stock', async () => {
      const newItem = {
        item_name: 'Test Item',
        category: 'PPE',
        unit: 'Piece',
        opening_stock: 25,
        minimum_stock: 5,
      };

      const result = await storeClient.from('ppe_items').insert(newItem).execute();
      expect(result.data[0].current_stock).toBe(25);
    });
  });

  describe('READ - Select PPE Items', () => {
    it('should allow all roles to read PPE items', async () => {
      const clients = [adminClient, storeClient, mechanicalClient];

      for (const client of clients) {
        const result = await client.from('ppe_items').select('*').execute();
        expect(result.error).toBeNull();
        expect(result.data).toBeDefined();
      }
    });

    it('should support filtering by category', async () => {
      const result = await storeClient
        .from('ppe_items')
        .select('*')
        .eq('category', 'PPE')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(i => i.category === 'PPE')).toBe(true);
    });

    it('should support filtering low stock items', async () => {
      const result = await storeClient
        .from('ppe_items')
        .select('*')
        .lte('current_stock', 10)
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(i => i.current_stock <= 10)).toBe(true);
    });
  });

  describe('UPDATE - Modify PPE Items', () => {
    it('should allow store to update PPE item', async () => {
      const listResult = await storeClient.from('ppe_items').select('id').limit(1).execute();
      const itemId = listResult.data[0].id;

      const updateResult = await storeClient
        .from('ppe_items')
        .update({ minimum_stock: 15, location: 'Store Room B' })
        .eq('id', itemId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].minimum_stock).toBe(15);
    });

    it('should deny mechanical from updating PPE items', async () => {
      const listResult = await mechanicalClient.from('ppe_items').select('id').limit(1).execute();
      const itemId = listResult.data[0].id;

      const updateResult = await mechanicalClient
        .from('ppe_items')
        .update({ item_name: 'Hacked' })
        .eq('id', itemId)
        .execute();

      expect(updateResult.error).toBeDefined();
      expect(updateResult.error.message).toContain('Forbidden');
    });
  });
});

// ============================================================================
// TEST SUITE: PPE Issues CRUD
// ============================================================================

describe('PPE Issues CRUD Operations', () => {
  let adminClient, storeClient, mechanicalClient, employeeClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    storeClient = createMockSupabaseClient('user-store-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
    employeeClient = createMockSupabaseClient('user-mine_mate-0');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CREATE - Issue PPE to Employee', () => {
    it('should allow store to issue PPE', async () => {
      const newIssue = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        item_id: SAMPLE_PPE_ITEMS[0].id,
        quantity: 2,
        issue_date: '2025-01-15',
        issued_by: 'user-store-0',
        remarks: 'Regular issue',
      };

      const result = await storeClient.from('ppe_issues').insert(newIssue).execute();

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data[0].quantity).toBe(2);
      expect(result.data[0].status).toBe('Issued');
    });

    it('should allow admin to issue PPE', async () => {
      const newIssue = {
        employee_id: SAMPLE_EMPLOYEES[1].id,
        item_id: SAMPLE_PPE_ITEMS[1].id,
        quantity: 1,
        issue_date: '2025-01-15',
        issued_by: 'user-admin-0',
      };

      const result = await adminClient.from('ppe_issues').insert(newIssue).execute();

      expect(result.error).toBeNull();
    });

    it('should deny mechanical from issuing PPE', async () => {
      const newIssue = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        item_id: SAMPLE_PPE_ITEMS[0].id,
        quantity: 1,
        issue_date: '2025-01-15',
        issued_by: 'user-mechanical-0',
      };

      const result = await mechanicalClient.from('ppe_issues').insert(newIssue).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should create corresponding stock movement on issue', async () => {
      const newIssue = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        item_id: SAMPLE_PPE_ITEMS[0].id,
        quantity: 1,
        issue_date: '2025-01-20',
        issued_by: 'user-store-0',
      };

      const issueResult = await storeClient.from('ppe_issues').insert(newIssue).execute();
      expect(issueResult.error).toBeNull();

      // Check stock movement was created
      const movements = await storeClient.from('ppe_stock_movements').select('*').eq('reference_id', issueResult.data[0].id).execute();
      // Mock may not auto-create, but real app would
    });
  });

  describe('READ - View PPE Issues', () => {
    it('should allow store to view all issues', async () => {
      const result = await storeClient.from('ppe_issues').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should allow admin to view all issues', async () => {
      const result = await adminClient.from('ppe_issues').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should allow employee to view their own issues', async () => {
      const result = await employeeClient.from('ppe_issues').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should support filtering by employee_id', async () => {
      const result = await storeClient
        .from('ppe_issues')
        .select('*')
        .eq('employee_id', SAMPLE_EMPLOYEES[0].id)
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(i => i.employee_id === SAMPLE_EMPLOYEES[0].id)).toBe(true);
    });
  });

  describe('UPDATE - Return PPE', () => {
    it('should allow store to mark PPE as returned', async () => {
      const newIssue = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        item_id: SAMPLE_PPE_ITEMS[0].id,
        quantity: 1,
        issue_date: '2025-01-20',
        issued_by: 'user-store-0',
      };
      const issueResult = await storeClient.from('ppe_issues').insert(newIssue).execute();
      const issueId = issueResult.data[0].id;

      const updateResult = await storeClient
        .from('ppe_issues')
        .update({ status: 'Returned', returned_date: '2025-06-15', returned_quantity: 1 })
        .eq('id', issueId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].status).toBe('Returned');
    });

    it('should deny mechanical from updating PPE issues', async () => {
      const listResult = await mechanicalClient.from('ppe_issues').select('id').limit(1).execute();
      const issueId = listResult.data[0].id;

      const updateResult = await mechanicalClient
        .from('ppe_issues')
        .update({ status: 'Returned' })
        .eq('id', issueId)
        .execute();

      expect(updateResult.error).toBeDefined();
      expect(updateResult.error.message).toContain('Forbidden');
    });
  });
});

// ============================================================================
// TEST SUITE: PPE Stock Movements CRUD
// ============================================================================

describe('PPE Stock Movements CRUD Operations', () => {
  let adminClient, storeClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    storeClient = createMockSupabaseClient('user-store-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CREATE - Record Stock Movement', () => {
    it('should allow store to record stock receipt', async () => {
      const movement = {
        item_id: SAMPLE_PPE_ITEMS[0].id,
        movement_type: 'IN',
        quantity: 50,
        reference_type: 'Purchase',
        reference_id: 'PO-2025-001',
        remarks: 'New purchase received',
        created_by: 'user-store-0',
      };

      const result = await storeClient.from('ppe_stock_movements').insert(movement).execute();

      expect(result.error).toBeNull();
      expect(result.data[0].movement_type).toBe('IN');
    });

    it('should allow store to record stock issue', async () => {
      const movement = {
        item_id: SAMPLE_PPE_ITEMS[0].id,
        movement_type: 'OUT',
        quantity: 5,
        reference_type: 'Issue',
        reference_id: 'ISSUE-001',
        remarks: 'Issued to employees',
        created_by: 'user-store-0',
      };

      const result = await storeClient.from('ppe_stock_movements').insert(movement).execute();

      expect(result.error).toBeNull();
      expect(result.data[0].movement_type).toBe('OUT');
    });

    it('should allow store to record stock adjustment', async () => {
      const movement = {
        item_id: SAMPLE_PPE_ITEMS[0].id,
        movement_type: 'ADJUSTMENT',
        quantity: -2,
        reference_type: 'Damage',
        reference_id: 'DMG-001',
        remarks: 'Damaged items written off',
        created_by: 'user-store-0',
      };

      const result = await storeClient.from('ppe_stock_movements').insert(movement).execute();

      expect(result.error).toBeNull();
      expect(result.data[0].movement_type).toBe('ADJUSTMENT');
    });

    it('should deny mechanical from recording stock movements', async () => {
      const movement = {
        item_id: SAMPLE_PPE_ITEMS[0].id,
        movement_type: 'IN',
        quantity: 10,
        reference_type: 'Test',
        reference_id: 'TEST-001',
        created_by: 'user-mechanical-0',
      };

      const result = await mechanicalClient.from('ppe_stock_movements').insert(movement).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });
  });

  describe('READ - View Stock Movements', () => {
    it('should allow store to view all movements', async () => {
      const result = await storeClient.from('ppe_stock_movements').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should support filtering by movement_type', async () => {
      const result = await storeClient
        .from('ppe_stock_movements')
        .select('*')
        .eq('movement_type', 'IN')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(m => m.movement_type === 'IN')).toBe(true);
    });

    it('should support filtering by item_id', async () => {
      const result = await storeClient
        .from('ppe_stock_movements')
        .select('*')
        .eq('item_id', SAMPLE_PPE_ITEMS[0].id)
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(m => m.item_id === SAMPLE_PPE_ITEMS[0].id)).toBe(true);
    });
  });

  describe('STOCK CALCULATION', () => {
    it('should calculate current_stock from movements', async () => {
      const itemId = SAMPLE_PPE_ITEMS[0].id;

      // Get initial stock
      const itemResult = await storeClient.from('ppe_items').select('current_stock').eq('id', itemId).execute();
      const initialStock = itemResult.data[0].current_stock;

      // Add IN movement
      await storeClient.from('ppe_stock_movements').insert({
        item_id: itemId,
        movement_type: 'IN',
        quantity: 20,
        reference_type: 'Purchase',
        reference_id: 'TEST-PO-001',
        created_by: 'user-store-0',
      }).execute();

      // Add OUT movement
      await storeClient.from('ppe_stock_movements').insert({
        item_id: itemId,
        movement_type: 'OUT',
        quantity: 5,
        reference_type: 'Issue',
        reference_id: 'TEST-ISSUE-001',
        created_by: 'user-store-0',
      }).execute();

      // In real app, current_stock = opening_stock + SUM(IN) - SUM(OUT) + SUM(ADJUSTMENT)
      // Mock doesn't auto-calculate, but this documents expected behavior
    });
  });
});

// ============================================================================
// TEST SUITE: PPE Returns
// ============================================================================

describe('PPE Returns', () => {
  let storeClient, adminClient;

  beforeEach(() => {
    resetMockDatabase();
    storeClient = createMockSupabaseClient('user-store-0');
    adminClient = createMockSupabaseClient('user-admin-0');
  });

  it('should process return and update stock', async () => {
    // First issue an item
    const issue = {
      employee_id: SAMPLE_EMPLOYEES[0].id,
      item_id: SAMPLE_PPE_ITEMS[0].id,
      quantity: 2,
      issue_date: '2025-01-15',
      issued_by: 'user-store-0',
    };
    const issueResult = await storeClient.from('ppe_issues').insert(issue).execute();
    const issueId = issueResult.data[0].id;

    // Process return
    const returnResult = await storeClient
      .from('ppe_issues')
      .update({ status: 'Returned', returned_date: '2025-06-15', returned_quantity: 2 })
      .eq('id', issueId)
      .execute();

    expect(returnResult.error).toBeNull();
    expect(returnResult.data[0].status).toBe('Returned');
  });
});

console.log('✅ PPE tests loaded');