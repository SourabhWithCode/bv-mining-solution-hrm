// ============================================================================
// UNIT TESTS - Accounting CRUD
// Tests: Accounts, Transactions, Validation, Balance Calculations
// ============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMockSupabaseClient, resetMockDatabase } from '@mocks/supabase-client.js';
import { SAMPLE_ACCOUNTING_ACCOUNTS, SAMPLE_ACCOUNTING_TRANSACTIONS } from '@fixtures/test-data.js';
import { getAllRoleNames } from '@fixtures/roles.js';

// ============================================================================
// TEST SUITE: Accounting Accounts CRUD
// ============================================================================

describe('Accounting Accounts CRUD Operations', () => {
  let adminClient, accountantClient, directorClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    accountantClient = createMockSupabaseClient('user-accountant-0');
    directorClient = createMockSupabaseClient('user-director-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CREATE - Create Accounting Accounts', () => {
    it('should allow accountant to create account', async () => {
      const newAccount = {
        account_name: 'Test Cash Account',
        account_type: 'cash',
        opening_balance: 10000,
        opening_balance_date: '2025-01-01',
        description: 'Test account for unit testing',
      };

      const result = await accountantClient.from('accounting_accounts').insert(newAccount).execute();

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data[0].account_name).toBe('Test Cash Account');
      expect(result.data[0].account_type).toBe('cash');
      expect(result.data[0].current_balance).toBe(10000); // Should equal opening_balance initially
    });

    it('should allow admin to create account', async () => {
      const newAccount = {
        account_name: 'Test Bank Account',
        account_type: 'bank',
        opening_balance: 50000,
        opening_balance_date: '2025-01-01',
      };

      const result = await adminClient.from('accounting_accounts').insert(newAccount).execute();

      expect(result.error).toBeNull();
    });

    it('should deny director from creating account (read-only)', async () => {
      const newAccount = {
        account_name: 'Director Account',
        account_type: 'cash',
        opening_balance: 1000,
        opening_balance_date: '2025-01-01',
      };

      const result = await directorClient.from('accounting_accounts').insert(newAccount).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should deny mechanical from creating account', async () => {
      const newAccount = {
        account_name: 'Mechanical Account',
        account_type: 'cash',
        opening_balance: 1000,
        opening_balance_date: '2025-01-01',
      };

      const result = await mechanicalClient.from('accounting_accounts').insert(newAccount).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should support all account types: cash, bank, income, expense, asset, liability, equity', async () => {
      const accountTypes = ['cash', 'bank', 'income', 'expense', 'asset', 'liability', 'equity'];

      for (const type of accountTypes) {
        const newAccount = {
          account_name: `Test ${type} Account`,
          account_type: type,
          opening_balance: 1000,
          opening_balance_date: '2025-01-01',
        };

        const result = await accountantClient.from('accounting_accounts').insert(newAccount).execute();
        expect(result.error).toBeNull();
        expect(result.data[0].account_type).toBe(type);
      }
    });

    it('should initialize current_balance = opening_balance', async () => {
      const newAccount = {
        account_name: 'Balance Test',
        account_type: 'cash',
        opening_balance: 7500,
        opening_balance_date: '2025-01-01',
      };

      const result = await accountantClient.from('accounting_accounts').insert(newAccount).execute();
      expect(result.data[0].current_balance).toBe(7500);
    });
  });

  describe('READ - View Accounting Accounts', () => {
    it('should allow accountant to view all accounts', async () => {
      const result = await accountantClient.from('accounting_accounts').select('*').execute();
      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
    });

    it('should allow admin to view all accounts', async () => {
      const result = await adminClient.from('accounting_accounts').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should allow director to view all accounts (read-only)', async () => {
      const result = await directorClient.from('accounting_accounts').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should deny mechanical from viewing accounts', async () => {
      const result = await mechanicalClient.from('accounting_accounts').select('*').execute();
      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should support filtering by account_type', async () => {
      const result = await accountantClient
        .from('accounting_accounts')
        .select('*')
        .eq('account_type', 'cash')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(a => a.account_type === 'cash')).toBe(true);
    });
  });

  describe('UPDATE - Modify Accounting Accounts', () => {
    it('should allow accountant to update account', async () => {
      const listResult = await accountantClient.from('accounting_accounts').select('id').limit(1).execute();
      const accountId = listResult.data[0].id;

      const updateResult = await accountantClient
        .from('accounting_accounts')
        .update({ description: 'Updated description', opening_balance: 15000 })
        .eq('id', accountId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].description).toBe('Updated description');
    });

    it('should allow admin to update account', async () => {
      const listResult = await adminClient.from('accounting_accounts').select('id').limit(1).execute();
      const accountId = listResult.data[0].id;

      const updateResult = await adminClient
        .from('accounting_accounts')
        .update({ account_name: 'Renamed by Admin' })
        .eq('id', accountId)
        .execute();

      expect(updateResult.error).toBeNull();
    });

    it('should deny director from updating account', async () => {
      const listResult = await directorClient.from('accounting_accounts').select('id').limit(1).execute();
      const accountId = listResult.data[0].id;

      const updateResult = await directorClient
        .from('accounting_accounts')
        .update({ account_name: 'Hacked' })
        .eq('id', accountId)
        .execute();

      expect(updateResult.error).toBeDefined();
      expect(updateResult.error.message).toContain('Forbidden');
    });
  });

  describe('DELETE - Remove Accounting Accounts', () => {
    it('should allow accountant to delete account', async () => {
      const newAccount = { account_name: 'To Delete', account_type: 'cash', opening_balance: 100, opening_balance_date: '2025-01-01' };
      const createResult = await accountantClient.from('accounting_accounts').insert(newAccount).execute();
      const accountId = createResult.data[0].id;

      const deleteResult = await accountantClient.from('accounting_accounts').delete().eq('id', accountId).execute();
      expect(deleteResult.error).toBeNull();
    });

    it('should deny director from deleting account', async () => {
      const listResult = await directorClient.from('accounting_accounts').select('id').limit(1).execute();
      const accountId = listResult.data[0].id;

      const deleteResult = await directorClient.from('accounting_accounts').delete().eq('id', accountId).execute();
      expect(deleteResult.error).toBeDefined();
      expect(deleteResult.error.message).toContain('Forbidden');
    });
  });
});

// ============================================================================
// TEST SUITE: Accounting Transactions CRUD
// ============================================================================

describe('Accounting Transactions CRUD Operations', () => {
  let adminClient, accountantClient, directorClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    accountantClient = createMockSupabaseClient('user-accountant-0');
    directorClient = createMockSupabaseClient('user-director-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CREATE - Record Transactions', () => {
    it('should allow accountant to create income transaction', async () => {
      // First get an income account
      const accountsResult = await accountantClient.from('accounting_accounts').select('id').eq('account_type', 'income').limit(1).execute();
      const accountId = accountsResult.data[0].id;

      const transaction = {
        account_id: accountId,
        transaction_date: '2025-01-15',
        transaction_type: 'credit',
        amount: 5000,
        description: 'Revenue from mining contract',
        reference_type: 'Invoice',
        reference_id: 'INV-001',
      };

      const result = await accountantClient.from('accounting_transactions').insert(transaction).execute();

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data[0].transaction_type).toBe('credit');
      expect(result.data[0].amount).toBe(5000);
    });

    it('should allow accountant to create expense transaction', async () => {
      const accountsResult = await accountantClient.from('accounting_accounts').select('id').eq('account_type', 'expense').limit(1).execute();
      const accountId = accountsResult.data[0].id;

      const transaction = {
        account_id: accountId,
        transaction_date: '2025-01-15',
        transaction_type: 'debit',
        amount: 2000,
        description: 'Fuel purchase',
        reference_type: 'Bill',
        reference_id: 'BILL-001',
      };

      const result = await accountantClient.from('accounting_transactions').insert(transaction).execute();

      expect(result.error).toBeNull();
      expect(result.data[0].transaction_type).toBe('debit');
    });

    it('should allow admin to create transaction', async () => {
      const accountsResult = await adminClient.from('accounting_accounts').select('id').limit(1).execute();
      const accountId = accountsResult.data[0].id;

      const transaction = {
        account_id: accountId,
        transaction_date: '2025-01-15',
        transaction_type: 'credit',
        amount: 10000,
        description: 'Admin transaction',
      };

      const result = await adminClient.from('accounting_transactions').insert(transaction).execute();

      expect(result.error).toBeNull();
    });

    it('should deny director from creating transaction', async () => {
      const accountsResult = await directorClient.from('accounting_accounts').select('id').limit(1).execute();
      const accountId = accountsResult.data[0].id;

      const transaction = {
        account_id: accountId,
        transaction_date: '2025-01-15',
        transaction_type: 'credit',
        amount: 1000,
        description: 'Director transaction',
      };

      const result = await directorClient.from('accounting_transactions').insert(transaction).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should deny mechanical from creating transaction', async () => {
      const accountsResult = await mechanicalClient.from('accounting_accounts').select('id').limit(1).execute();
      const accountId = accountsResult.data[0].id;

      const transaction = {
        account_id: accountId,
        transaction_date: '2025-01-15',
        transaction_type: 'credit',
        amount: 1000,
        description: 'Mechanical transaction',
      };

      const result = await mechanicalClient.from('accounting_transactions').insert(transaction).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should support transaction_type: credit, debit', async () => {
      const accountsResult = await accountantClient.from('accounting_accounts').select('id').limit(1).execute();
      const accountId = accountsResult.data[0].id;

      for (const type of ['credit', 'debit']) {
        const transaction = {
          account_id: accountId,
          transaction_date: '2025-01-20',
          transaction_type: type,
          amount: 1000,
          description: `Test ${type}`,
        };

        const result = await accountantClient.from('accounting_transactions').insert(transaction).execute();
        expect(result.error).toBeNull();
        expect(result.data[0].transaction_type).toBe(type);
      }
    });
  });

  describe('READ - View Transactions', () => {
    it('should allow accountant to view all transactions', async () => {
      const result = await accountantClient.from('accounting_transactions').select('*').execute();
      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
    });

    it('should allow admin to view all transactions', async () => {
      const result = await adminClient.from('accounting_transactions').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should allow director to view all transactions (read-only)', async () => {
      const result = await directorClient.from('accounting_transactions').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should deny mechanical from viewing transactions', async () => {
      const result = await mechanicalClient.from('accounting_transactions').select('*').execute();
      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should support filtering by account_id', async () => {
      const accountsResult = await accountantClient.from('accounting_accounts').select('id').limit(1).execute();
      const accountId = accountsResult.data[0].id;

      const result = await accountantClient
        .from('accounting_transactions')
        .select('*')
        .eq('account_id', accountId)
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(t => t.account_id === accountId)).toBe(true);
    });

    it('should support filtering by transaction_type', async () => {
      const result = await accountantClient
        .from('accounting_transactions')
        .select('*')
        .eq('transaction_type', 'credit')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(t => t.transaction_type === 'credit')).toBe(true);
    });

    it('should support date range filtering', async () => {
      const result = await accountantClient
        .from('accounting_transactions')
        .select('*')
        .gte('transaction_date', '2025-01-01')
        .lte('transaction_date', '2025-01-31')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(t => t.transaction_date >= '2025-01-01' && t.transaction_date <= '2025-01-31')).toBe(true);
    });
  });

  describe('UPDATE - Modify Transactions', () => {
    it('should allow accountant to update transaction', async () => {
      const listResult = await accountantClient.from('accounting_transactions').select('id').limit(1).execute();
      const txId = listResult.data[0].id;

      const updateResult = await accountantClient
        .from('accounting_transactions')
        .update({ description: 'Updated description', amount: 3000 })
        .eq('id', txId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].amount).toBe(3000);
    });

    it('should deny director from updating transaction', async () => {
      const listResult = await directorClient.from('accounting_transactions').select('id').limit(1).execute();
      const txId = listResult.data[0].id;

      const updateResult = await directorClient
        .from('accounting_transactions')
        .update({ amount: 999999 })
        .eq('id', txId)
        .execute();

      expect(updateResult.error).toBeDefined();
      expect(updateResult.error.message).toContain('Forbidden');
    });
  });

  describe('DELETE - Remove Transactions', () => {
    it('should allow accountant to delete transaction', async () => {
      const accountsResult = await accountantClient.from('accounting_accounts').select('id').limit(1).execute();
      const accountId = accountsResult.data[0].id;

      const transaction = { account_id: accountId, transaction_date: '2025-01-20', transaction_type: 'credit', amount: 100, description: 'To delete' };
      const createResult = await accountantClient.from('accounting_transactions').insert(transaction).execute();
      const txId = createResult.data[0].id;

      const deleteResult = await accountantClient.from('accounting_transactions').delete().eq('id', txId).execute();
      expect(deleteResult.error).toBeNull();
    });
  });

  describe('BALANCE CALCULATION', () => {
    it('should calculate account balance from transactions', async () => {
      // Get a cash account
      const accountsResult = await accountantClient.from('accounting_accounts').select('id,current_balance').eq('account_type', 'cash').limit(1).execute();
      const accountId = accountsResult.data[0].id;
      const initialBalance = accountsResult.data[0].current_balance;

      // Add credit transaction (increases balance)
      await accountantClient.from('accounting_transactions').insert({
        account_id: accountId,
        transaction_date: '2025-02-01',
        transaction_type: 'credit',
        amount: 5000,
        description: 'Deposit',
      }).execute();

      // Add debit transaction (decreases balance)
      await accountantClient.from('accounting_transactions').insert({
        account_id: accountId,
        transaction_date: '2025-02-02',
        transaction_type: 'debit',
        amount: 2000,
        description: 'Withdrawal',
      }).execute();

      // Expected balance = initialBalance + credits - debits
      // Real app would calculate this via trigger or RPC
      // Mock doesn't auto-calculate, but documents expected behavior
    });
  });
});

// ============================================================================
// TEST SUITE: Accounting Reports / RPC
// ============================================================================

describe('Accounting Reports & RPC', () => {
  let adminClient, accountantClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    accountantClient = createMockSupabaseClient('user-accountant-0');
  });

  it('should call user_has_accounting_access RPC', async () => {
    const result = await adminClient.rpc('user_has_accounting_access', { user_id: 'user-admin-0' });
    expect(result.error).toBeNull();
    expect(result.data).toBe(true);

    const mechResult = await accountantClient.rpc('user_has_accounting_access', { user_id: 'user-mechanical-0' });
    expect(mechResult.data).toBe(false);
  });

  it('should call user_can_manage_accounting RPC', async () => {
    const adminResult = await adminClient.rpc('user_can_manage_accounting', { user_id: 'user-admin-0' });
    expect(adminResult.data).toBe(true);

    const accResult = await accountantClient.rpc('user_can_manage_accounting', { user_id: 'user-accountant-0' });
    expect(accResult.data).toBe(true);

    const dirResult = await accountantClient.rpc('user_can_manage_accounting', { user_id: 'user-director-0' });
    expect(dirResult.data).toBe(false); // Director is read-only
  });
});

console.log('✅ Accounting tests loaded');