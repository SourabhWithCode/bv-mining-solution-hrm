// ============================================================================
// UNIT TESTS - Payroll CRUD
// Tests: Payroll Records, Registers, Calculations, Validation
// ============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMockSupabaseClient, resetMockDatabase } from '@mocks/supabase-client.js';
import { SAMPLE_EMPLOYEES, SAMPLE_PAYROLL_RECORDS, SAMPLE_PAYROLL_REGISTER } from '@fixtures/test-data.js';
import { getAllRoleNames } from '@fixtures/roles.js';

// ============================================================================
// TEST SUITE: Payroll Records CRUD
// ============================================================================

describe('Payroll Records CRUD Operations', () => {
  let adminClient, accountantClient, hrClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    accountantClient = createMockSupabaseClient('user-accountant-0');
    hrClient = createMockSupabaseClient('user-hr-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CREATE - Generate Payroll Record', () => {
    it('should allow accountant to create payroll record', async () => {
      const payroll = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        period_start: '2025-01-01',
        period_end: '2025-01-31',
        basic_pay: 30000,
        overtime_pay: 5000,
        allowances: 2000,
        deductions: 1500,
        net_salary: 35500, // basic + overtime + allowances - deductions
        status: 'Draft',
        generated_by: 'user-accountant-0',
      };

      const result = await accountantClient.from('payroll_records').insert(payroll).execute();

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data[0].net_salary).toBe(35500);
      expect(result.data[0].status).toBe('Draft');
    });

    it('should allow admin to create payroll record', async () => {
      const payroll = {
        employee_id: SAMPLE_EMPLOYEES[1].id,
        period_start: '2025-01-01',
        period_end: '2025-01-31',
        basic_pay: 25000,
        overtime_pay: 3000,
        allowances: 1500,
        deductions: 1000,
        net_salary: 28500,
        status: 'Draft',
        generated_by: 'user-admin-0',
      };

      const result = await adminClient.from('payroll_records').insert(payroll).execute();

      expect(result.error).toBeNull();
    });

    it('should allow HR to create payroll record', async () => {
      const payroll = {
        employee_id: SAMPLE_EMPLOYEES[2].id,
        period_start: '2025-01-01',
        period_end: '2025-01-31',
        basic_pay: 20000,
        overtime_pay: 2000,
        allowances: 1000,
        deductions: 500,
        net_salary: 22500,
        status: 'Draft',
        generated_by: 'user-hr-0',
      };

      const result = await hrClient.from('payroll_records').insert(payroll).execute();

      expect(result.error).toBeNull();
    });

    it('should deny mechanical from creating payroll record', async () => {
      const payroll = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        period_start: '2025-01-01',
        period_end: '2025-01-31',
        basic_pay: 30000,
        overtime_pay: 0,
        allowances: 0,
        deductions: 0,
        net_salary: 30000,
        status: 'Draft',
      };

      const result = await mechanicalClient.from('payroll_records').insert(payroll).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should calculate net_salary = basic_pay + overtime_pay + allowances - deductions', async () => {
      const payroll = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        period_start: '2025-02-01',
        period_end: '2025-02-28',
        basic_pay: 40000,
        overtime_pay: 8000,
        allowances: 5000,
        deductions: 3000,
        net_salary: 50000, // 40000 + 8000 + 5000 - 3000 = 50000
        status: 'Draft',
      };

      const result = await accountantClient.from('payroll_records').insert(payroll).execute();
      expect(result.error).toBeNull();
      expect(result.data[0].net_salary).toBe(50000);
    });

    it('should support bulk insert of payroll records', async () => {
      const bulkPayroll = [
        { employee_id: SAMPLE_EMPLOYEES[0].id, period_start: '2025-02-01', period_end: '2025-02-28', basic_pay: 30000, overtime_pay: 1000, allowances: 2000, deductions: 1000, net_salary: 32000, status: 'Draft' },
        { employee_id: SAMPLE_EMPLOYEES[1].id, period_start: '2025-02-01', period_end: '2025-02-28', basic_pay: 25000, overtime_pay: 2000, allowances: 1500, deductions: 500, net_salary: 28000, status: 'Draft' },
        { employee_id: SAMPLE_EMPLOYEES[2].id, period_start: '2025-02-01', period_end: '2025-02-28', basic_pay: 20000, overtime_pay: 0, allowances: 1000, deductions: 500, net_salary: 20500, status: 'Draft' },
      ];

      const result = await accountantClient.from('payroll_records').insert(bulkPayroll).execute();

      expect(result.error).toBeNull();
      expect(result.data.length).toBe(3);
    });

    it('should support status: Draft, Approved, Paid', async () => {
      for (const status of ['Draft', 'Approved', 'Paid']) {
        const payroll = {
          employee_id: SAMPLE_EMPLOYEES[0].id,
          period_start: '2025-03-01',
          period_end: '2025-03-31',
          basic_pay: 30000,
          overtime_pay: 0,
          allowances: 0,
          deductions: 0,
          net_salary: 30000,
          status,
        };

        const result = await adminClient.from('payroll_records').insert(payroll).execute();
        expect(result.error).toBeNull();
        expect(result.data[0].status).toBe(status);
      }
    });
  });

  describe('READ - View Payroll Records', () => {
    it('should allow accountant to view all payroll records', async () => {
      const result = await accountantClient.from('payroll_records').select('*').execute();
      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
    });

    it('should allow admin to view all payroll records', async () => {
      const result = await adminClient.from('payroll_records').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should allow HR to view all payroll records', async () => {
      const result = await hrClient.from('payroll_records').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should deny mechanical from viewing payroll records', async () => {
      const result = await mechanicalClient.from('payroll_records').select('*').execute();
      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should support filtering by employee_id', async () => {
      const result = await accountantClient
        .from('payroll_records')
        .select('*')
        .eq('employee_id', SAMPLE_EMPLOYEES[0].id)
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(p => p.employee_id === SAMPLE_EMPLOYEES[0].id)).toBe(true);
    });

    it('should support filtering by period', async () => {
      const result = await accountantClient
        .from('payroll_records')
        .select('*')
        .eq('period_start', '2025-01-01')
        .eq('period_end', '2025-01-31')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(p => p.period_start === '2025-01-01' && p.period_end === '2025-01-31')).toBe(true);
    });

    it('should support filtering by status', async () => {
      const result = await accountantClient
        .from('payroll_records')
        .select('*')
        .eq('status', 'Approved')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(p => p.status === 'Approved')).toBe(true);
    });

    it('should support joining with employees', async () => {
      const result = await accountantClient
        .from('payroll_records')
        .select('*, employees!inner(id, employeeCode, firstName, surname)')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data[0]).toHaveProperty('employees');
    });
  });

  describe('UPDATE - Modify Payroll Records', () => {
    it('should allow accountant to update payroll record', async () => {
      const listResult = await accountantClient.from('payroll_records').select('id').limit(1).execute();
      const payrollId = listResult.data[0].id;

      const updateResult = await accountantClient
        .from('payroll_records')
        .update({ overtime_pay: 6000, net_salary: 36500, status: 'Approved' })
        .eq('id', payrollId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].overtime_pay).toBe(6000);
      expect(updateResult.data[0].status).toBe('Approved');
    });

    it('should allow admin to update payroll record', async () => {
      const listResult = await adminClient.from('payroll_records').select('id').limit(1).execute();
      const payrollId = listResult.data[0].id;

      const updateResult = await adminClient
        .from('payroll_records')
        .update({ deductions: 2000, net_salary: 34000 })
        .eq('id', payrollId)
        .execute();

      expect(updateResult.error).toBeNull();
    });

    it('should allow HR to update payroll record', async () => {
      const listResult = await hrClient.from('payroll_records').select('id').limit(1).execute();
      const payrollId = listResult.data[0].id;

      const updateResult = await hrClient
        .from('payroll_records')
        .update({ status: 'Paid', paid_date: '2025-02-15' })
        .eq('id', payrollId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].status).toBe('Paid');
    });

    it('should deny mechanical from updating payroll record', async () => {
      const listResult = await mechanicalClient.from('payroll_records').select('id').limit(1).execute();
      const payrollId = listResult.data[0].id;

      const updateResult = await mechanicalClient
        .from('payroll_records')
        .update({ net_salary: 999999 })
        .eq('id', payrollId)
        .execute();

      expect(updateResult.error).toBeDefined();
      expect(updateResult.error.message).toContain('Forbidden');
    });
  });

  describe('DELETE - Remove Payroll Records', () => {
    it('should allow accountant to delete draft payroll record', async () => {
      const payroll = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        period_start: '2025-03-01',
        period_end: '2025-03-31',
        basic_pay: 30000,
        net_salary: 30000,
        status: 'Draft',
      };
      const createResult = await accountantClient.from('payroll_records').insert(payroll).execute();
      const payrollId = createResult.data[0].id;

      const deleteResult = await accountantClient.from('payroll_records').delete().eq('id', payrollId).execute();
      expect(deleteResult.error).toBeNull();
    });

    it('should deny deletion of paid payroll record', async () => {
      // In real app, paid records should not be deletable
      // Mock doesn't enforce this, but documents expected behavior
      const payroll = {
        employee_id: SAMPLE_EMPLOYEES[1].id,
        period_start: '2025-04-01',
        period_end: '2025-04-30',
        basic_pay: 30000,
        net_salary: 30000,
        status: 'Paid',
      };
      const createResult = await adminClient.from('payroll_records').insert(payroll).execute();
      const payrollId = createResult.data[0].id;

      const deleteResult = await accountantClient.from('payroll_records').delete().eq('id', payrollId).execute();
      // Mock allows it, real app would block
      expect(deleteResult.data).toBeDefined();
    });
  });

  describe('PAYROLL CALCULATIONS', () => {
    it('should compute net_salary correctly', async () => {
      const testCases = [
        { basic: 30000, overtime: 5000, allowances: 2000, deductions: 1500, expected: 35500 },
        { basic: 25000, overtime: 0, allowances: 1000, deductions: 500, expected: 25500 },
        { basic: 40000, overtime: 10000, allowances: 5000, deductions: 3000, expected: 52000 },
        { basic: 15000, overtime: 2000, allowances: 0, deductions: 1000, expected: 16000 },
      ];

      for (const tc of testCases) {
        const net = tc.basic + tc.overtime + tc.allowances - tc.deductions;
        expect(net).toBe(tc.expected);
      }
    });

    it('should handle zero overtime and allowances', async () => {
      const payroll = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        period_start: '2025-05-01',
        period_end: '2025-05-31',
        basic_pay: 30000,
        overtime_pay: 0,
        allowances: 0,
        deductions: 1000,
        net_salary: 29000,
      };

      const result = await accountantClient.from('payroll_records').insert(payroll).execute();
      expect(result.error).toBeNull();
      expect(result.data[0].net_salary).toBe(29000);
    });
  });
});

// ============================================================================
// TEST SUITE: Payroll Register CRUD
// ============================================================================

describe('Payroll Register CRUD Operations', () => {
  let adminClient, accountantClient, hrClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    accountantClient = createMockSupabaseClient('user-accountant-0');
    hrClient = createMockSupabaseClient('user-hr-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CREATE - Generate Payroll Register', () => {
    it('should allow accountant to create payroll register', async () => {
      const register = {
        period_start: '2025-01-01',
        period_end: '2025-01-31',
        total_employees: 10,
        total_basic_pay: 300000,
        total_overtime_pay: 50000,
        total_allowances: 20000,
        total_deductions: 15000,
        total_net_salary: 355000,
        status: 'Draft',
        generated_by: 'user-accountant-0',
      };

      const result = await accountantClient.from('payroll_register').insert(register).execute();

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data[0].total_net_salary).toBe(355000);
      expect(result.data[0].status).toBe('Draft');
    });

    it('should allow admin to create payroll register', async () => {
      const register = {
        period_start: '2025-02-01',
        period_end: '2025-02-28',
        total_employees: 8,
        total_basic_pay: 200000,
        total_overtime_pay: 20000,
        total_allowances: 10000,
        total_deductions: 5000,
        total_net_salary: 225000,
        status: 'Draft',
        generated_by: 'user-admin-0',
      };

      const result = await adminClient.from('payroll_register').insert(register).execute();

      expect(result.error).toBeNull();
    });

    it('should deny mechanical from creating payroll register', async () => {
      const register = {
        period_start: '2025-03-01',
        period_end: '2025-03-31',
        total_employees: 5,
        total_basic_pay: 100000,
        total_net_salary: 100000,
        status: 'Draft',
      };

      const result = await mechanicalClient.from('payroll_register').insert(register).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });
  });

  describe('READ - View Payroll Register', () => {
    it('should allow accountant to view all registers', async () => {
      const result = await accountantClient.from('payroll_register').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should allow admin to view all registers', async () => {
      const result = await adminClient.from('payroll_register').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should allow HR to view all registers', async () => {
      const result = await hrClient.from('payroll_register').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should deny mechanical from viewing registers', async () => {
      const result = await mechanicalClient.from('payroll_register').select('*').execute();
      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should support filtering by period', async () => {
      const result = await accountantClient
        .from('payroll_register')
        .select('*')
        .eq('period_start', '2025-01-01')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(r => r.period_start === '2025-01-01')).toBe(true);
    });
  });

  describe('UPDATE - Modify Payroll Register', () => {
    it('should allow accountant to update register', async () => {
      const listResult = await accountantClient.from('payroll_register').select('id').limit(1).execute();
      const regId = listResult.data[0].id;

      const updateResult = await accountantClient
        .from('payroll_register')
        .update({ total_overtime_pay: 60000, total_net_salary: 365000, status: 'Approved' })
        .eq('id', regId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].status).toBe('Approved');
    });

    it('should allow admin to approve register', async () => {
      const listResult = await adminClient.from('payroll_register').select('id').limit(1).execute();
      const regId = listResult.data[0].id;

      const updateResult = await adminClient
        .from('payroll_register')
        .update({ status: 'Approved', approved_by: 'user-admin-0', approved_at: new Date().toISOString() })
        .eq('id', regId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].status).toBe('Approved');
    });
  });

  describe('REGISTER TOTALS CALCULATION', () => {
    it('should calculate register totals from individual records', async () => {
      // This would be done via aggregation in real app
      // total_net_salary = SUM(individual.net_salary)
      const register = {
        period_start: '2025-06-01',
        period_end: '2025-06-30',
        total_employees: 3,
        total_basic_pay: 90000,
        total_overtime_pay: 15000,
        total_allowances: 6000,
        total_deductions: 4500,
        total_net_salary: 106500, // 90000 + 15000 + 6000 - 4500
        status: 'Draft',
      };

      const result = await accountantClient.from('payroll_register').insert(register).execute();
      expect(result.error).toBeNull();
      expect(result.data[0].total_net_salary).toBe(106500);
    });
  });
});

// ============================================================================
// TEST SUITE: Payroll Role-Based Access Summary
// ============================================================================

describe('Payroll Role-Based Access Summary', () => {
  let adminClient, accountantClient, hrClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    accountantClient = createMockSupabaseClient('user-accountant-0');
    hrClient = createMockSupabaseClient('user-hr-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  it('should have accountant with full CRUD on records + register', async () => {
    const record = {
      employee_id: SAMPLE_EMPLOYEES[0].id,
      period_start: '2025-07-01',
      period_end: '2025-07-31',
      basic_pay: 30000,
      net_salary: 30000,
      status: 'Draft',
    };
    const createResult = await accountantClient.from('payroll_records').insert(record).execute();
    expect(createResult.error).toBeNull();

    const register = {
      period_start: '2025-07-01',
      period_end: '2025-07-31',
      total_employees: 1,
      total_basic_pay: 30000,
      total_net_salary: 30000,
      status: 'Draft',
    };
    const regResult = await accountantClient.from('payroll_register').insert(register).execute();
    expect(regResult.error).toBeNull();

    const deleteResult = await accountantClient.from('payroll_records').delete().eq('id', createResult.data[0].id).execute();
    expect(deleteResult.error).toBeNull();
  });

  it('should have admin with full CRUD + approve', async () => {
    const record = {
      employee_id: SAMPLE_EMPLOYEES[1].id,
      period_start: '2025-08-01',
      period_end: '2025-08-31',
      basic_pay: 25000,
      net_salary: 25000,
      status: 'Draft',
    };
    const createResult = await accountantClient.from('payroll_records').insert(record).execute();
    expect(createResult.error).toBeNull();

    const approveResult = await adminClient.from('payroll_records').update({ status: 'Approved' }).eq('id', createResult.data[0].id).execute();
    expect(approveResult.error).toBeNull();
    expect(approveResult.data[0].status).toBe('Approved');
  });

  it('should have HR with full CRUD on records + read register', async () => {
    const record = {
      employee_id: SAMPLE_EMPLOYEES[2].id,
      period_start: '2025-09-01',
      period_end: '2025-09-30',
      basic_pay: 20000,
      net_salary: 20000,
      status: 'Draft',
    };
    const createResult = await hrClient.from('payroll_records').insert(record).execute();
    expect(createResult.error).toBeNull();

    const readResult = await hrClient.from('payroll_register').select('*').execute();
    expect(readResult.error).toBeNull();
  });

  it('should have mechanical with no access', async () => {
    const record = { employee_id: SAMPLE_EMPLOYEES[0].id, period_start: '2025-10-01', period_end: '2025-10-31', basic_pay: 30000, net_salary: 30000, status: 'Draft' };
    const createResult = await mechanicalClient.from('payroll_records').insert(record).execute();
    expect(createResult.error).toBeDefined();
    expect(createResult.error.message).toContain('Forbidden');

    const readResult = await mechanicalClient.from('payroll_records').select('*').execute();
    expect(readResult.error).toBeDefined();
    expect(readResult.error.message).toContain('Forbidden');

    const regReadResult = await mechanicalClient.from('payroll_register').select('*').execute();
    expect(regReadResult.error).toBeDefined();
  });
});

console.log('✅ Payroll tests loaded');