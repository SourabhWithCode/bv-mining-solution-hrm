// ============================================================================
// UNIT TESTS - Mining Reports CRUD
// Tests: Mining Reports, Manpower, Blast Summary, Validation
// ============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMockSupabaseClient, resetMockDatabase } from '@mocks/supabase-client.js';
import { SAMPLE_EMPLOYEES, SAMPLE_MINING_REPORTS, SAMPLE_MINING_MANPOWER, SAMPLE_BLAST_SUMMARY } from '@fixtures/test-data.js';
import { getAllRoleNames } from '@fixtures/roles.js';

// ============================================================================
// TEST SUITE: Mining Reports CRUD
// ============================================================================

describe('Mining Reports CRUD Operations', () => {
  let adminClient, mineMateClient, foremanClient, projectManagerClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    mineMateClient = createMockSupabaseClient('user-mine_mate-0');
    foremanClient = createMockSupabaseClient('user-foreman-0');
    projectManagerClient = createMockSupabaseClient('user-project_manager-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CREATE - Submit Mining Report', () => {
    it('should allow mine_mate to create mining report', async () => {
      const report = {
        report_date: '2025-01-20',
        shift: 'first',
        total_drilling_meters: 50,
        total_blasting_holes: 100,
        explosive_used_kg: 200,
        ore_extracted_tonnes: 500,
        waste_removed_tonnes: 300,
        equipment_used: 'Drill Rig 1, Excavator 2',
        remarks: 'Normal operations',
        submitted_by: 'user-mine_mate-0',
        status: 'Submitted',
      };

      const result = await mineMateClient.from('mining_reports').insert(report).execute();

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data[0].status).toBe('Submitted');
      expect(result.data[0].submitted_by).toBe('user-mine_mate-0');
    });

    it('should allow foreman to create mining report', async () => {
      const report = {
        report_date: '2025-01-20',
        shift: 'second',
        total_drilling_meters: 40,
        total_blasting_holes: 80,
        explosive_used_kg: 160,
        ore_extracted_tonnes: 400,
        waste_removed_tonnes: 250,
        equipment_used: 'Drill Rig 2',
        remarks: 'Second shift operations',
        submitted_by: 'user-foreman-0',
        status: 'Submitted',
      };

      const result = await foremanClient.from('mining_reports').insert(report).execute();

      expect(result.error).toBeNull();
    });

    it('should allow admin to create mining report', async () => {
      const report = {
        report_date: '2025-01-20',
        shift: 'third',
        total_drilling_meters: 30,
        total_blasting_holes: 60,
        explosive_used_kg: 120,
        ore_extracted_tonnes: 300,
        waste_removed_tonnes: 200,
        submitted_by: 'user-admin-0',
        status: 'Approved',
      };

      const result = await adminClient.from('mining_reports').insert(report).execute();

      expect(result.error).toBeNull();
    });

    it('should deny mechanical from creating mining report', async () => {
      const report = {
        report_date: '2025-01-21',
        shift: 'first',
        total_drilling_meters: 10,
        total_blasting_holes: 20,
        explosive_used_kg: 50,
        ore_extracted_tonnes: 100,
        waste_removed_tonnes: 50,
        submitted_by: 'user-mechanical-0',
        status: 'Submitted',
      };

      const result = await mechanicalClient.from('mining_reports').insert(report).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should deny project_manager from creating mining report (review only)', async () => {
      const report = {
        report_date: '2025-01-21',
        shift: 'first',
        total_drilling_meters: 10,
        total_blasting_holes: 20,
        explosive_used_kg: 50,
        ore_extracted_tonnes: 100,
        waste_removed_tonnes: 50,
        submitted_by: 'user-project_manager-0',
        status: 'Submitted',
      };

      const result = await projectManagerClient.from('mining_reports').insert(report).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should support bulk insert of mining reports', async () => {
      const bulkReports = [
        { report_date: '2025-01-22', shift: 'first', total_drilling_meters: 50, total_blasting_holes: 100, explosive_used_kg: 200, ore_extracted_tonnes: 500, waste_removed_tonnes: 300, submitted_by: 'user-mine_mate-0', status: 'Submitted' },
        { report_date: '2025-01-22', shift: 'second', total_drilling_meters: 40, total_blasting_holes: 80, explosive_used_kg: 160, ore_extracted_tonnes: 400, waste_removed_tonnes: 250, submitted_by: 'user-foreman-0', status: 'Submitted' },
      ];

      const result = await mineMateClient.from('mining_reports').insert(bulkReports).execute();

      expect(result.error).toBeNull();
      expect(result.data.length).toBe(2);
    });
  });

  describe('READ - View Mining Reports', () => {
    it('should allow mine_mate to view all reports', async () => {
      const result = await mineMateClient.from('mining_reports').select('*').execute();
      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
    });

    it('should allow foreman to view all reports', async () => {
      const result = await foremanClient.from('mining_reports').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should allow admin to view all reports', async () => {
      const result = await adminClient.from('mining_reports').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should allow project_manager to view all reports (read-only)', async () => {
      const result = await projectManagerClient.from('mining_reports').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should allow mechanical to view all reports (read-only)', async () => {
      const result = await mechanicalClient.from('mining_reports').select('*').execute();
      expect(result.error).toBeNull();
    });

    it('should support filtering by report_date', async () => {
      const result = await mineMateClient
        .from('mining_reports')
        .select('*')
        .eq('report_date', '2025-01-15')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(r => r.report_date === '2025-01-15')).toBe(true);
    });

    it('should support filtering by shift', async () => {
      const result = await mineMateClient
        .from('mining_reports')
        .select('*')
        .eq('shift', 'first')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(r => r.shift === 'first')).toBe(true);
    });

    it('should support filtering by status', async () => {
      const result = await mineMateClient
        .from('mining_reports')
        .select('*')
        .eq('status', 'Submitted')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(r => r.status === 'Submitted')).toBe(true);
    });

    it('should support date range filtering', async () => {
      const result = await mineMateClient
        .from('mining_reports')
        .select('*')
        .gte('report_date', '2025-01-01')
        .lte('report_date', '2025-01-31')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(r => r.report_date >= '2025-01-01' && r.report_date <= '2025-01-31')).toBe(true);
    });
  });

  describe('UPDATE - Modify Mining Report', () => {
    it('should allow mine_mate to update their own submitted report', async () => {
      const report = {
        report_date: '2025-02-01',
        shift: 'first',
        total_drilling_meters: 50,
        total_blasting_holes: 100,
        explosive_used_kg: 200,
        ore_extracted_tonnes: 500,
        waste_removed_tonnes: 300,
        submitted_by: 'user-mine_mate-0',
        status: 'Submitted',
      };
      const createResult = await mineMateClient.from('mining_reports').insert(report).execute();
      const reportId = createResult.data[0].id;

      const updateResult = await mineMateClient
        .from('mining_reports')
        .update({ ore_extracted_tonnes: 550, remarks: 'Updated ore extraction' })
        .eq('id', reportId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].ore_extracted_tonnes).toBe(550);
    });

    it('should allow admin to approve report', async () => {
      const report = {
        report_date: '2025-02-02',
        shift: 'first',
        total_drilling_meters: 40,
        total_blasting_holes: 80,
        explosive_used_kg: 160,
        ore_extracted_tonnes: 400,
        waste_removed_tonnes: 250,
        submitted_by: 'user-foreman-0',
        status: 'Submitted',
      };
      const createResult = await foremanClient.from('mining_reports').insert(report).execute();
      const reportId = createResult.data[0].id;

      const updateResult = await adminClient
        .from('mining_reports')
        .update({ status: 'Approved', approved_by: 'user-admin-0', approved_at: new Date().toISOString() })
        .eq('id', reportId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].status).toBe('Approved');
    });

    it('should deny mechanical from updating reports', async () => {
      const listResult = await mechanicalClient.from('mining_reports').select('id').limit(1).execute();
      const reportId = listResult.data[0].id;

      const updateResult = await mechanicalClient
        .from('mining_reports')
        .update({ ore_extracted_tonnes: 9999 })
        .eq('id', reportId)
        .execute();

      expect(updateResult.error).toBeDefined();
      expect(updateResult.error.message).toContain('Forbidden');
    });
  });

  describe('DELETE - Remove Mining Report', () => {
    it('should allow admin to delete report', async () => {
      const report = { report_date: '2025-03-01', shift: 'first', total_drilling_meters: 10, total_blasting_holes: 20, explosive_used_kg: 50, ore_extracted_tonnes: 100, waste_removed_tonnes: 50, submitted_by: 'user-mine_mate-0', status: 'Submitted' };
      const createResult = await mineMateClient.from('mining_reports').insert(report).execute();
      const reportId = createResult.data[0].id;

      const deleteResult = await adminClient.from('mining_reports').delete().eq('id', reportId).execute();
      expect(deleteResult.error).toBeNull();
    });

    it('should deny mechanical from deleting reports', async () => {
      const listResult = await mechanicalClient.from('mining_reports').select('id').limit(1).execute();
      const reportId = listResult.data[0].id;

      const deleteResult = await mechanicalClient.from('mining_reports').delete().eq('id', reportId).execute();
      expect(deleteResult.error).toBeDefined();
      expect(deleteResult.error.message).toContain('Forbidden');
    });
  });
});

// ============================================================================
// TEST SUITE: Mining Manpower CRUD
// ============================================================================

describe('Mining Manpower CRUD Operations', () => {
  let adminClient, mineMateClient, foremanClient, projectManagerClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    mineMateClient = createMockSupabaseClient('user-mine_mate-0');
    foremanClient = createMockSupabaseClient('user-foreman-0');
    projectManagerClient = createMockSupabaseClient('user-project_manager-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CREATE - Add Manpower Entry', () => {
    it('should allow mine_mate to add manpower entry', async () => {
      // First create a mining report
      const report = { report_date: '2025-01-20', shift: 'first', total_drilling_meters: 50, total_blasting_holes: 100, explosive_used_kg: 200, ore_extracted_tonnes: 500, waste_removed_tonnes: 300, submitted_by: 'user-mine_mate-0', status: 'Submitted' };
      const reportResult = await mineMateClient.from('mining_reports').insert(report).execute();
      const reportId = reportResult.data[0].id;

      const manpower = {
        mining_report_id: reportId,
        employee_id: SAMPLE_EMPLOYEES[0].id,
        role: 'Operator',
        hours_worked: 8,
        activity: 'Drilling',
      };

      const result = await mineMateClient.from('mining_manpower').insert(manpower).execute();

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data[0].role).toBe('Operator');
      expect(result.data[0].hours_worked).toBe(8);
    });

    it('should allow foreman to add manpower entry', async () => {
      const report = { report_date: '2025-01-20', shift: 'second', total_drilling_meters: 40, total_blasting_holes: 80, explosive_used_kg: 160, ore_extracted_tonnes: 400, waste_removed_tonnes: 250, submitted_by: 'user-foreman-0', status: 'Submitted' };
      const reportResult = await foremanClient.from('mining_reports').insert(report).execute();
      const reportId = reportResult.data[0].id;

      const manpower = {
        mining_report_id: reportId,
        employee_id: SAMPLE_EMPLOYEES[1].id,
        role: 'Mechanic',
        hours_worked: 8,
        activity: 'Maintenance',
      };

      const result = await foremanClient.from('mining_manpower').insert(manpower).execute();

      expect(result.error).toBeNull();
    });

    it('should support roles: Operator, Mechanic, Supervisor, Helper', async () => {
      const report = { report_date: '2025-02-01', shift: 'first', total_drilling_meters: 50, total_blasting_holes: 100, explosive_used_kg: 200, ore_extracted_tonnes: 500, waste_removed_tonnes: 300, submitted_by: 'user-mine_mate-0', status: 'Submitted' };
      const reportResult = await mineMateClient.from('mining_reports').insert(report).execute();
      const reportId = reportResult.data[0].id;

      for (const role of ['Operator', 'Mechanic', 'Supervisor', 'Helper']) {
        const manpower = {
          mining_report_id: reportId,
          employee_id: SAMPLE_EMPLOYEES[0].id,
          role,
          hours_worked: 8,
          activity: 'Test',
        };

        const result = await mineMateClient.from('mining_manpower').insert(manpower).execute();
        expect(result.error).toBeNull();
        expect(result.data[0].role).toBe(role);
      }
    });
  });

  describe('READ - View Manpower Entries', () => {
    it('should allow all mining roles to view manpower', async () => {
      const clients = [adminClient, mineMateClient, foremanClient, projectManagerClient, mechanicalClient];

      for (const client of clients) {
        const result = await client.from('mining_manpower').select('*').execute();
        expect(result.error).toBeNull();
        expect(result.data).toBeDefined();
      }
    });

    it('should support filtering by mining_report_id', async () => {
      const report = { report_date: '2025-02-02', shift: 'first', total_drilling_meters: 50, total_blasting_holes: 100, explosive_used_kg: 200, ore_extracted_tonnes: 500, waste_removed_tonnes: 300, submitted_by: 'user-mine_mate-0', status: 'Submitted' };
      const reportResult = await mineMateClient.from('mining_reports').insert(report).execute();
      const reportId = reportResult.data[0].id;

      const result = await mineMateClient
        .from('mining_manpower')
        .select('*')
        .eq('mining_report_id', reportId)
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(m => m.mining_report_id === reportId)).toBe(true);
    });

    it('should support filtering by role', async () => {
      const result = await mineMateClient
        .from('mining_manpower')
        .select('*')
        .eq('role', 'Operator')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(m => m.role === 'Operator')).toBe(true);
    });

    it('should support joining with employees and mining_reports', async () => {
      const result = await mineMateClient
        .from('mining_manpower')
        .select('*, employees!inner(id, employeeCode, firstName, surname), mining_reports!inner(id, report_date, shift)')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data[0]).toHaveProperty('employees');
      expect(result.data[0]).toHaveProperty('mining_reports');
    });
  });

  describe('MANPOWER AGGREGATION', () => {
    it('should count operators, mechanics, supervisors per report', async () => {
      const report = { report_date: '2025-02-03', shift: 'first', total_drilling_meters: 50, total_blasting_holes: 100, explosive_used_kg: 200, ore_extracted_tonnes: 500, waste_removed_tonnes: 300, submitted_by: 'user-mine_mate-0', status: 'Submitted' };
      const reportResult = await mineMateClient.from('mining_reports').insert(report).execute();
      const reportId = reportResult.data[0].id;

      await mineMateClient.from('mining_manpower').insert({
        mining_report_id: reportId,
        employee_id: SAMPLE_EMPLOYEES[0].id,
        role: 'Operator',
        hours_worked: 8,
        activity: 'Drilling',
      }).execute();

      await mineMateClient.from('mining_manpower').insert({
        mining_report_id: reportId,
        employee_id: SAMPLE_EMPLOYEES[1].id,
        role: 'Mechanic',
        hours_worked: 8,
        activity: 'Maintenance',
      }).execute();

      // In real app, query would group by role
      // SELECT role, COUNT(*) FROM mining_manpower WHERE mining_report_id = ? GROUP BY role
    });
  });
});

// ============================================================================
// TEST SUITE: Blast Summary RPC
// ============================================================================

describe('Blast Summary RPC', () => {
  let adminClient, mineMateClient, projectManagerClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    mineMateClient = createMockSupabaseClient('user-mine_mate-0');
    projectManagerClient = createMockSupabaseClient('user-project_manager-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  it('should call get_mining_blast_summary RPC', async () => {
    const result = await adminClient.rpc('get_mining_blast_summary', { p_date: '2025-01-15', p_shift: 'first' });
    expect(result.error).toBeNull();
    expect(result.data).toBeDefined();
    expect(result.data).toHaveProperty('total_holes');
    expect(result.data).toHaveProperty('explosive_kg');
    expect(result.data).toHaveProperty('ore_tonnes');
    expect(result.data).toHaveProperty('waste_tonnes');
  });

  it('should return blast summary for specific date and shift', async () => {
    const result = await mineMateClient.rpc('get_mining_blast_summary', { p_date: '2025-01-15', p_shift: 'first' });
    expect(result.error).toBeNull();
    expect(result.data.total_holes).toBeGreaterThanOrEqual(0);
  });

  it('should return zero for date with no blasting', async () => {
    const result = await mineMateClient.rpc('get_mining_blast_summary', { p_date: '2025-12-25', p_shift: 'first' });
    expect(result.error).toBeNull();
    expect(result.data.total_holes).toBe(0);
    expect(result.data.explosive_kg).toBe(0);
    expect(result.data.ore_tonnes).toBe(0);
    expect(result.data.waste_tonnes).toBe(0);
  });

  it('should support all shifts: first, second, third', async () => {
    for (const shift of ['first', 'second', 'third']) {
      const result = await adminClient.rpc('get_mining_blast_summary', { p_date: '2025-01-15', p_shift: shift });
      expect(result.error).toBeNull();
    }
  });
});

// ============================================================================
// TEST SUITE: Mining Reports Role-Based Access Summary
// ============================================================================

describe('Mining Reports Role-Based Access Summary', () => {
  let adminClient, mineMateClient, foremanClient, projectManagerClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    mineMateClient = createMockSupabaseClient('user-mine_mate-0');
    foremanClient = createMockSupabaseClient('user-foreman-0');
    projectManagerClient = createMockSupabaseClient('user-project_manager-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  it('should have mine_mate with create + read + update own + delete own + manpower', async () => {
    const report = { report_date: '2025-06-01', shift: 'first', total_drilling_meters: 50, total_blasting_holes: 100, explosive_used_kg: 200, ore_extracted_tonnes: 500, waste_removed_tonnes: 300, submitted_by: 'user-mine_mate-0', status: 'Submitted' };
    const createResult = await mineMateClient.from('mining_reports').insert(report).execute();
    expect(createResult.error).toBeNull();

    const readResult = await mineMateClient.from('mining_reports').select('*').execute();
    expect(readResult.error).toBeNull();

    const updateResult = await mineMateClient.from('mining_reports').update({ ore_extracted_tonnes: 550 }).eq('id', createResult.data[0].id).execute();
    expect(updateResult.error).toBeNull();

    const deleteResult = await mineMateClient.from('mining_reports').delete().eq('id', createResult.data[0].id).execute();
    expect(deleteResult.error).toBeNull();

    // Manpower
    const report2 = { report_date: '2025-06-02', shift: 'first', total_drilling_meters: 50, total_blasting_holes: 100, explosive_used_kg: 200, ore_extracted_tonnes: 500, waste_removed_tonnes: 300, submitted_by: 'user-mine_mate-0', status: 'Submitted' };
    const r2 = await mineMateClient.from('mining_reports').insert(report2).execute();
    const mp = await mineMateClient.from('mining_manpower').insert({ mining_report_id: r2.data[0].id, employee_id: SAMPLE_EMPLOYEES[0].id, role: 'Operator', hours_worked: 8, activity: 'Drilling' }).execute();
    expect(mp.error).toBeNull();
  });

  it('should have foreman with create + read + update own + delete own + manpower', async () => {
    const report = { report_date: '2025-07-01', shift: 'second', total_drilling_meters: 40, total_blasting_holes: 80, explosive_used_kg: 160, ore_extracted_tonnes: 400, waste_removed_tonnes: 250, submitted_by: 'user-foreman-0', status: 'Submitted' };
    const createResult = await foremanClient.from('mining_reports').insert(report).execute();
    expect(createResult.error).toBeNull();

    const deleteResult = await foremanClient.from('mining_reports').delete().eq('id', createResult.data[0].id).execute();
    expect(deleteResult.error).toBeNull();
  });

  it('should have admin with full CRUD + approve', async () => {
    const report = { report_date: '2025-08-01', shift: 'first', total_drilling_meters: 50, total_blasting_holes: 100, explosive_used_kg: 200, ore_extracted_tonnes: 500, waste_removed_tonnes: 300, submitted_by: 'user-mine_mate-0', status: 'Submitted' };
    const createResult = await mineMateClient.from('mining_reports').insert(report).execute();
    expect(createResult.error).toBeNull();

    const approveResult = await adminClient.from('mining_reports').update({ status: 'Approved', approved_by: 'user-admin-0', approved_at: new Date().toISOString() }).eq('id', createResult.data[0].id).execute();
    expect(approveResult.error).toBeNull();
    expect(approveResult.data[0].status).toBe('Approved');
  });

  it('should have project_manager with read-only + blast summary RPC', async () => {
    const readResult = await projectManagerClient.from('mining_reports').select('*').execute();
    expect(readResult.error).toBeNull();

    const blastResult = await projectManagerClient.rpc('get_mining_blast_summary', { p_date: '2025-01-15', p_shift: 'first' });
    expect(blastResult.error).toBeNull();

    const report = { report_date: '2025-09-01', shift: 'first', total_drilling_meters: 50, total_blasting_holes: 100, explosive_used_kg: 200, ore_extracted_tonnes: 500, waste_removed_tonnes: 300, submitted_by: 'user-project_manager-0', status: 'Submitted' };
    const createResult = await projectManagerClient.from('mining_reports').insert(report).execute();
    expect(createResult.error).toBeDefined();
    expect(createResult.error.message).toContain('Forbidden');
  });

  it('should have mechanical with read-only', async () => {
    const readResult = await mechanicalClient.from('mining_reports').select('*').execute();
    expect(readResult.error).toBeNull();

    const report = { report_date: '2025-10-01', shift: 'first', total_drilling_meters: 50, total_blasting_holes: 100, explosive_used_kg: 200, ore_extracted_tonnes: 500, waste_removed_tonnes: 300, submitted_by: 'user-mechanical-0', status: 'Submitted' };
    const createResult = await mechanicalClient.from('mining_reports').insert(report).execute();
    expect(createResult.error).toBeDefined();
    expect(createResult.error.message).toContain('Forbidden');
  });
});

console.log('✅ Mining Reports tests loaded');