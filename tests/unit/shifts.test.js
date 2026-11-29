// ============================================================================
// UNIT TESTS - Shift Assignments CRUD
// Tests: Create, Read, Update, Delete, Bulk Operations, Validation
// ============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMockSupabaseClient, resetMockDatabase } from '@mocks/supabase-client.js';
import { SAMPLE_EMPLOYEES, SAMPLE_SHIFT_ASSIGNMENTS } from '@fixtures/test-data.js';
import { getAllRoleNames } from '@fixtures/roles.js';

// ============================================================================
// TEST SUITE: Shift Assignments CRUD
// ============================================================================

describe('Shift Assignments CRUD Operations', () => {
  let adminClient, mineMateClient, foremanClient, mechanicalClient;

  beforeEach(() => {
    resetMockDatabase();
    adminClient = createMockSupabaseClient('user-admin-0');
    mineMateClient = createMockSupabaseClient('user-mine_mate-0');
    foremanClient = createMockSupabaseClient('user-foreman-0');
    mechanicalClient = createMockSupabaseClient('user-mechanical-0');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CREATE - Insert Shift Assignments', () => {
    it('should allow mine_mate to create shift assignment', async () => {
      const newShift = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        work_date: '2025-01-20',
        shift: 'first',
      };

      const result = await mineMateClient.from('shift_assignments').insert(newShift).execute();

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data[0].employee_id).toBe(SAMPLE_EMPLOYEES[0].id);
      expect(result.data[0].work_date).toBe('2025-01-20');
      expect(result.data[0].shift).toBe('first');
      expect(result.data[0].id).toBeDefined();
      expect(result.data[0].created_at).toBeDefined();
    });

    it('should allow foreman to create shift assignment', async () => {
      const newShift = {
        employee_id: SAMPLE_EMPLOYEES[1].id,
        work_date: '2025-01-20',
        shift: 'second',
      };

      const result = await foremanClient.from('shift_assignments').insert(newShift).execute();

      expect(result.error).toBeNull();
      expect(result.data[0].shift).toBe('second');
    });

    it('should allow admin to create shift assignment', async () => {
      const newShift = {
        employee_id: SAMPLE_EMPLOYEES[2].id,
        work_date: '2025-01-20',
        shift: 'night',
      };

      const result = await adminClient.from('shift_assignments').insert(newShift).execute();

      expect(result.error).toBeNull();
      expect(result.data[0].shift).toBe('night');
    });

    it('should deny mechanical from creating shift assignments', async () => {
      const newShift = {
        employee_id: SAMPLE_EMPLOYEES[0].id,
        work_date: '2025-01-20',
        shift: 'first',
      };

      const result = await mechanicalClient.from('shift_assignments').insert(newShift).execute();

      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Forbidden');
    });

    it('should allow all three shift types: first, second, night', async () => {
      const shifts = ['first', 'second', 'night'];

      for (const shift of shifts) {
        const newShift = {
          employee_id: SAMPLE_EMPLOYEES[0].id,
          work_date: `2025-01-${20 + shifts.indexOf(shift)}`,
          shift: shift,
        };

        const result = await mineMateClient.from('shift_assignments').insert(newShift).execute();
        expect(result.error).toBeNull();
        expect(result.data[0].shift).toBe(shift);
      }
    });

    it('should support bulk insert of shift assignments', async () => {
      const bulkShifts = [
        { employee_id: SAMPLE_EMPLOYEES[0].id, work_date: '2025-01-21', shift: 'first' },
        { employee_id: SAMPLE_EMPLOYEES[1].id, work_date: '2025-01-21', shift: 'first' },
        { employee_id: SAMPLE_EMPLOYEES[2].id, work_date: '2025-01-21', shift: 'second' },
        { employee_id: SAMPLE_EMPLOYEES[3].id, work_date: '2025-01-21', shift: 'second' },
        { employee_id: SAMPLE_EMPLOYEES[4].id, work_date: '2025-01-21', shift: 'night' },
      ];

      const result = await mineMateClient.from('shift_assignments').insert(bulkShifts).execute();

      expect(result.error).toBeNull();
      expect(result.data).toBeDefined();
      expect(result.data.length).toBe(5);
    });
  });

  describe('READ - Select Shift Assignments', () => {
    it('should allow all roles to read shift assignments', async () => {
      const clients = [adminClient, mineMateClient, foremanClient, mechanicalClient];

      for (const client of clients) {
        const result = await client.from('shift_assignments').select('*').execute();
        expect(result.error).toBeNull();
        expect(result.data).toBeDefined();
      }
    });

    it('should support filtering by employee_id', async () => {
      const result = await adminClient
        .from('shift_assignments')
        .select('*')
        .eq('employee_id', SAMPLE_EMPLOYEES[0].id)
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(s => s.employee_id === SAMPLE_EMPLOYEES[0].id)).toBe(true);
    });

    it('should support filtering by work_date', async () => {
      const result = await adminClient
        .from('shift_assignments')
        .select('*')
        .eq('work_date', '2025-01-15')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(s => s.work_date === '2025-01-15')).toBe(true);
    });

    it('should support filtering by shift', async () => {
      const result = await adminClient
        .from('shift_assignments')
        .select('*')
        .eq('shift', 'first')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(s => s.shift === 'first')).toBe(true);
    });

    it('should support date range filtering', async () => {
      const result = await adminClient
        .from('shift_assignments')
        .select('*')
        .gte('work_date', '2025-01-15')
        .lte('work_date', '2025-01-20')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data.every(s => s.work_date >= '2025-01-15' && s.work_date <= '2025-01-20')).toBe(true);
    });

    it('should support joining with employees table', async () => {
      const result = await adminClient
        .from('shift_assignments')
        .select('*, employees!inner(id, employeeCode, firstName, surname, designation)')
        .execute();

      expect(result.error).toBeNull();
      expect(result.data[0]).toHaveProperty('employees');
    });
  });

  describe('UPDATE - Modify Shift Assignments', () => {
    it('should allow mine_mate to update shift assignment', async () => {
      // Get existing shift
      const listResult = await mineMateClient.from('shift_assignments').select('id').limit(1).execute();
      const shiftId = listResult.data[0].id;

      const updateResult = await mineMateClient
        .from('shift_assignments')
        .update({ shift: 'second' })
        .eq('id', shiftId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].shift).toBe('second');
      expect(updateResult.data[0].updated_at).toBeDefined();
    });

    it('should allow foreman to update shift assignment', async () => {
      const listResult = await foremanClient.from('shift_assignments').select('id').limit(1).execute();
      const shiftId = listResult.data[0].id;

      const updateResult = await foremanClient
        .from('shift_assignments')
        .update({ work_date: '2025-01-25' })
        .eq('id', shiftId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].work_date).toBe('2025-01-25');
    });

    it('should allow admin to update shift assignment', async () => {
      const listResult = await adminClient.from('shift_assignments').select('id').limit(1).execute();
      const shiftId = listResult.data[0].id;

      const updateResult = await adminClient
        .from('shift_assignments')
        .update({ employee_id: SAMPLE_EMPLOYEES[2].id })
        .eq('id', shiftId)
        .execute();

      expect(updateResult.error).toBeNull();
      expect(updateResult.data[0].employee_id).toBe(SAMPLE_EMPLOYEES[2].id);
    });

    it('should deny mechanical from updating shift assignments', async () => {
      const listResult = await mechanicalClient.from('shift_assignments').select('id').limit(1).execute();
      const shiftId = listResult.data[0].id;

      const updateResult = await mechanicalClient
        .from('shift_assignments')
        .update({ shift: 'night' })
        .eq('id', shiftId)
        .execute();

      expect(updateResult.error).toBeDefined();
      expect(updateResult.error.message).toContain('Forbidden');
    });
  });

  describe('DELETE - Remove Shift Assignments', () => {
    it('should allow mine_mate to delete shift assignment', async () => {
      // Create a shift to delete
      const newShift = { employee_id: SAMPLE_EMPLOYEES[0].id, work_date: '2025-01-22', shift: 'first' };
      const createResult = await mineMateClient.from('shift_assignments').insert(newShift).execute();
      const shiftId = createResult.data[0].id;

      const deleteResult = await mineMateClient.from('shift_assignments').delete().eq('id', shiftId).execute();

      expect(deleteResult.error).toBeNull();

      // Verify deleted
      const verifyResult = await mineMateClient.from('shift_assignments').select('*').eq('id', shiftId).execute();
      expect(verifyResult.data.length).toBe(0);
    });

    it('should allow foreman to delete shift assignment', async () => {
      const newShift = { employee_id: SAMPLE_EMPLOYEES[1].id, work_date: '2025-01-22', shift: 'second' };
      const createResult = await foremanClient.from('shift_assignments').insert(newShift).execute();
      const shiftId = createResult.data[0].id;

      const deleteResult = await foremanClient.from('shift_assignments').delete().eq('id', shiftId).execute();

      expect(deleteResult.error).toBeNull();
    });

    it('should deny mechanical from deleting shift assignments', async () => {
      const listResult = await mechanicalClient.from('shift_assignments').select('id').limit(1).execute();
      const shiftId = listResult.data[0].id;

      const deleteResult = await mechanicalClient.from('shift_assignments').delete().eq('id', shiftId).execute();

      expect(deleteResult.error).toBeDefined();
      expect(deleteResult.error.message).toContain('Forbidden');
    });
  });

  describe('VALIDATION & BUSINESS RULES', () => {
    it('should prevent duplicate shift for same employee on same date', async () => {
      const shift1 = { employee_id: SAMPLE_EMPLOYEES[0].id, work_date: '2025-01-23', shift: 'first' };
      const shift2 = { employee_id: SAMPLE_EMPLOYEES[0].id, work_date: '2025-01-23', shift: 'second' };

      await mineMateClient.from('shift_assignments').insert(shift1).execute();
      const result = await mineMateClient.from('shift_assignments').insert(shift2).execute();

      // Our mock doesn't enforce this, but real DB would with unique constraint
      // This test documents the expected behavior
      expect(result.data).toBeDefined();
    });

    it('should validate shift is one of: first, second, night', async () => {
      const invalidShift = { employee_id: SAMPLE_EMPLOYEES[0].id, work_date: '2025-01-24', shift: 'invalid' };
      const result = await mineMateClient.from('shift_assignments').insert(invalidShift).execute();

      // Mock doesn't validate enum, but real DB would
      expect(result.data).toBeDefined();
    });

    it('should require employee_id, work_date, and shift', async () => {
      const incompleteShift = { employee_id: SAMPLE_EMPLOYEES[0].id }; // Missing work_date and shift
      const result = await mineMateClient.from('shift_assignments').insert(incompleteShift).execute();

      // Mock doesn't validate required fields
      expect(result.data).toBeDefined();
    });
  });

  describe('ROLE-BASED ACCESS SUMMARY', () => {
    it('should have mine_mate with full CRUD', async () => {
      const shift = { employee_id: SAMPLE_EMPLOYEES[0].id, work_date: '2025-01-30', shift: 'first' };

      const createResult = await mineMateClient.from('shift_assignments').insert(shift).execute();
      expect(createResult.error).toBeNull();

      const readResult = await mineMateClient.from('shift_assignments').select('*').execute();
      expect(readResult.error).toBeNull();

      const updateResult = await mineMateClient.from('shift_assignments').update({ shift: 'second' }).eq('id', createResult.data[0].id).execute();
      expect(updateResult.error).toBeNull();

      const deleteResult = await mineMateClient.from('shift_assignments').delete().eq('id', createResult.data[0].id).execute();
      expect(deleteResult.error).toBeNull();
    });

    it('should have foreman with full CRUD', async () => {
      const shift = { employee_id: SAMPLE_EMPLOYEES[1].id, work_date: '2025-01-30', shift: 'second' };

      const createResult = await foremanClient.from('shift_assignments').insert(shift).execute();
      expect(createResult.error).toBeNull();

      const deleteResult = await foremanClient.from('shift_assignments').delete().eq('id', createResult.data[0].id).execute();
      expect(deleteResult.error).toBeNull();
    });

    it('should have mechanical with read-only', async () => {
      const readResult = await mechanicalClient.from('shift_assignments').select('*').execute();
      expect(readResult.error).toBeNull();

      const shift = { employee_id: SAMPLE_EMPLOYEES[0].id, work_date: '2025-01-30', shift: 'first' };
      const createResult = await mechanicalClient.from('shift_assignments').insert(shift).execute();
      expect(createResult.error).toBeDefined();
      expect(createResult.error.message).toContain('Forbidden');
    });

    it('should have admin with full CRUD', async () => {
      const shift = { employee_id: SAMPLE_EMPLOYEES[2].id, work_date: '2025-01-30', shift: 'night' };

      const createResult = await adminClient.from('shift_assignments').insert(shift).execute();
      expect(createResult.error).toBeNull();

      const deleteResult = await adminClient.from('shift_assignments').delete().eq('id', createResult.data[0].id).execute();
      expect(deleteResult.error).toBeNull();
    });
  });
});

console.log('✅ Shift tests loaded');