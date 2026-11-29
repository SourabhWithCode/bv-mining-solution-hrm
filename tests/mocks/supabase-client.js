import { http, HttpResponse, delay } from 'msw';
import { vi } from 'vitest';

// ============================================================================
// MSW-BASED SUPABASE MOCK CLIENT
// ============================================================================

// In-memory database state
const dbState = {
  users: new Map(),
  profiles: new Map(),
  employees: new Map(),
  shift_assignments: new Map(),
  attendance: new Map(),
  leave_requests: new Map(),
  ppe_items: new Map(),
  ppe_issues: new Map(),
  ppe_stock_movements: new Map(),
  overtime_entries: new Map(),
  accounting_accounts: new Map(),
  accounting_transactions: new Map(),
  payroll_records: new Map(),
  mining_reports: new Map(),
  mining_report_manpower: new Map(),
  audit_logs: new Map(),
  sessions: new Map(),
};

// Default role definitions
const ROLE_DEFINITIONS = {
  admin: {
    pages: ['dashboard', 'employee_records', 'employees_data', 'shift_board', 'mining_report', 'attendance', 'monthly_attendance', 'leave', 'stock_management', 'ppe_issue_records', 'stock_returns', 'reports', 'accounting', 'audit_log', 'user_management'],
    canManageAccounting: true,
    canManageEmployees: true,
    canApproveOvertime: true,
    canManagePPE: true,
  },
  hr: {
    pages: ['dashboard', 'employee_records', 'employees_data', 'attendance', 'monthly_attendance', 'leave', 'reports', 'accounting'],
    canManageAccounting: false,
    canManageEmployees: true,
    canApproveOvertime: false,
    canManagePPE: false,
  },
  accountant: {
    pages: ['dashboard', 'leave', 'accounting'],
    canManageAccounting: true,
    canManageEmployees: false,
    canApproveOvertime: false,
    canManagePPE: false,
  },
  store: {
    pages: ['dashboard', 'leave', 'stock_management', 'ppe_issue_records', 'stock_returns'],
    canManageAccounting: false,
    canManageEmployees: false,
    canApproveOvertime: false,
    canManagePPE: true,
  },
  mechanical: {
    pages: ['dashboard', 'leave'],
    canManageAccounting: false,
    canManageEmployees: false,
    canApproveOvertime: false,
    canManagePPE: false,
  },
  mine_mate: {
    pages: ['dashboard', 'leave', 'shift_board', 'mining_report'],
    canManageAccounting: false,
    canManageEmployees: false,
    canApproveOvertime: false,
    canManagePPE: false,
  },
  foreman: {
    pages: ['dashboard', 'leave', 'shift_board', 'mining_report'],
    canManageAccounting: false,
    canManageEmployees: false,
    canApproveOvertime: false,
    canManagePPE: false,
  },
  project_manager: {
    pages: ['dashboard', 'leave'],
    canManageAccounting: false,
    canManageEmployees: false,
    canApproveOvertime: false,
    canManagePPE: false,
  },
  assistant_project_manager: {
    pages: ['dashboard', 'leave'],
    canManageAccounting: false,
    canManageEmployees: false,
    canApproveOvertime: false,
    canManagePPE: false,
  },
  director: {
    pages: ['dashboard', 'leave', 'accounting'],
    canManageAccounting: false, // read-only
    canManageEmployees: false,
    canApproveOvertime: false,
    canManagePPE: false,
  },
};

// Helper to generate UUIDs
function generateId(prefix = '') {
  return `${prefix}${Math.random().toString(36).substr(2, 9)}-${Date.now().toString(36)}`;
}

// Helper to check role permissions
function hasRole(userId, allowedRoles) {
  const profile = dbState.profiles.get(userId);
  if (!profile) return false;
  return allowedRoles.includes(profile.role);
}

function userHasAccountingAccess(userId) {
  const profile = dbState.profiles.get(userId);
  if (!profile) return false;
  return ['admin', 'hr', 'accountant', 'director'].includes(profile.role);
}

function userCanManageAccounting(userId) {
  const profile = dbState.profiles.get(userId);
  if (!profile) return false;
  return ['admin', 'accountant'].includes(profile.role);
}

function userCanManageEmployees(userId) {
  const profile = dbState.profiles.get(userId);
  if (!profile) return false;
  return ['admin', 'hr'].includes(profile.role);
}

function userCanManagePPE(userId) {
  const profile = dbState.profiles.get(userId);
  if (!profile) return false;
  return ['admin', 'store'].includes(profile.role);
}

function userCanInsertOvertime(userId) {
  const profile = dbState.profiles.get(userId);
  if (!profile) return false;
  return ['admin', 'mine_mate', 'foreman'].includes(profile.role);
}

function userCanApproveOvertime(userId) {
  const profile = dbState.profiles.get(userId);
  if (!profile) return false;
  return ['admin'].includes(profile.role);
}

// Initialize with default test data
function initializeTestData() {
  // Create test users for each role
  const roles = Object.keys(ROLE_DEFINITIONS);
  roles.forEach((role, index) => {
    const userId = `user-${role}-${index}`;
    const email = `${role}@test.com`;

    dbState.users.set(userId, {
      id: userId,
      email,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    dbState.profiles.set(userId, {
      id: userId,
      role,
      email,
      full_name: `Test ${role.charAt(0).toUpperCase() + role.slice(1)}`,
      designation: role.replace('_', ' ').toUpperCase(),
      page_access: Object.fromEntries(ROLE_DEFINITIONS[role].pages.map((p) => [p, true])),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  });

  // Add some employees
  for (let i = 1; i <= 5; i++) {
    const empId = `emp-${i.toString().padStart(3, '0')}`;
    dbState.employees.set(empId, {
      id: empId,
      srNo: i,
      employeeCode: `EMP${i.toString().padStart(3, '0')}`,
      employeeNameAadhaar: `Employee ${i}`,
      firstName: `Employee`,
      surname: `${i}`,
      gender: i % 2 === 0 ? 'Female' : 'Male',
      fatherName: `Father ${i}`,
      spouseName: '',
      dob: '1990-01-01',
      nationality: 'Indian',
      educationLevel: 'Graduate',
      dojDcs: '2020-01-01',
      designation: ['Operator', 'Mechanic', 'Helper', 'Supervisor', 'Foreman'][i % 5],
      department: 'Mining',
      categoryAddressHs: '',
      employmentType: 'Permanent',
      employmentStatus: 'Active',
      mobile: `987654321${i}`,
      uanNumber: `12345678901${i}`,
      pan: `ABCDE1234${String.fromCharCode(65 + i)}`,
      esic: '',
      ip: '',
      lwf: '',
      aadhaar: `12345678901${i}`,
      bankAccount: `123456789${i}`,
      bank: 'Test Bank',
      branchIfsc: 'TEST0001234',
      presentAddress: 'Test Address',
      permanentAddress: 'Test Address',
      identificationMark: '',
      tokenNumber: '',
      firstAppointmentOwner: '',
      ageFitnessCertificate: '',
      medical: '',
      placeOfEmployment: 'Underground',
      vocationalTrainingNumber: '',
      vocationalTrainingDate: '',
      vocationalTrainingExpiryDate: '',
      nominee: '',
      nomineeAddress: '',
      emergencyContactName: '',
      emergencyContactRelation: '',
      emergencyContactAddress: '',
      emergencyContactNumber: '',
      remarks: '',
      location: 'Mine Site A',
      bloodGroup: 'O+',
      medicalDate: '',
      medicalExpiryDate: '',
      vtBasic: '',
      vtSpecial: '',
      authorisation: '',
      authorisationDate: '',
      authorisationExpiryDate: '',
      newAppointments: '',
      addressCategory: '',
      isActive: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }

  // Add some PPE items
  const ppeItems = [
    { name: 'Hard Hat', category: 'PPE', opening: 100, min: 10 },
    { name: 'Safety Boots', category: 'PPE', opening: 50, min: 5 },
    { name: 'Reflective Vest', category: 'PPE', opening: 75, min: 10 },
    { name: 'Gloves', category: 'PPE', opening: 200, min: 20 },
    { name: 'Ear Plugs', category: 'PPE', opening: 500, min: 50 },
  ];

  ppeItems.forEach((item, i) => {
    const id = `item-${i + 1}`;
    dbState.ppe_items.set(id, {
      id,
      item_name: item.name,
      category: item.category,
      opening_stock: item.opening,
      minimum_stock: item.min,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  });

  // Add some accounting accounts
  const accounts = [
    { name: 'Cash Account', type: 'cash', balance: 100000 },
    { name: 'HDFC Bank', type: 'bank', balance: 500000, bank: 'HDFC' },
    { name: 'ICICI Bank', type: 'bank', balance: 300000, bank: 'ICICI' },
    { name: 'Petty Cash', type: 'cash', balance: 10000 },
  ];

  accounts.forEach((acc, i) => {
    const id = `acc-${i + 1}`;
    dbState.accounting_accounts.set(id, {
      id,
      account_name: acc.name,
      account_type: acc.type,
      bank_name: acc.bank || null,
      opening_balance: acc.balance,
      opening_balance_date: new Date().toISOString().split('T')[0],
      is_active: true,
      created_by: 'user-admin-0',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  });
}

// RPC function handlers
const rpcHandlers = {
  claim_active_device_session: async ({ user_id }) => {
    const existing = Array.from(dbState.sessions.values()).find(
      (s) => s.user_id === user_id && s.is_active
    );

    if (existing) {
      existing.is_active = false;
      existing.ended_at = new Date().toISOString();
    }

    const sessionId = generateId('sess-');
    const session = {
      id: sessionId,
      user_id,
      device_fingerprint: `fp-${generateId()}`,
      is_active: true,
      claimed_at: new Date().toISOString(),
      last_heartbeat: new Date().toISOString(),
      ended_at: null,
    };
    dbState.sessions.set(sessionId, session);
    return { data: session, error: null };
  },

  get_mining_blast_summary: async ({ p_report_date }) => {
    // Return mock blast summary per shift
    const shifts = ['first', 'second', 'night'];
    return {
      data: shifts.map((shift) => ({
        shift,
        blast_count: Math.floor(Math.random() * 5) + 1,
        explosive_used: `${Math.floor(Math.random() * 100) + 50}kg`,
        holes_drilled: Math.floor(Math.random() * 20) + 10,
        meters_drilled: Math.floor(Math.random() * 100) + 50,
      })),
      error: null,
    };
  },

  has_any_role: async ({ user_id, roles }) => {
    const profile = dbState.profiles.get(user_id);
    if (!profile) return { data: false, error: null };
    return { data: roles.includes(profile.role), error: null };
  },

  user_has_accounting_access: async ({ user_id }) => {
    return { data: userHasAccountingAccess(user_id), error: null };
  },

  user_can_manage_accounting: async ({ user_id }) => {
    return { data: userCanManageAccounting(user_id), error: null };
  },

  capture_audit_event: async ({ p_table, p_operation, p_old_data, p_new_data, p_changed_by }) => {
    const logId = generateId('audit-');
    const log = {
      id: logId,
      table_name: p_table,
      operation: p_operation,
      old_data: p_old_data,
      new_data: p_new_data,
      changed_by: p_changed_by,
      changed_at: new Date().toISOString(),
    };
    dbState.audit_logs.set(logId, log);
    return { data: logId, error: null };
  },
};

// Query builder mock
class MockQueryBuilder {
  constructor(table, userId = null) {
    this.table = table;
    this.userId = userId;
    this.operations = [];
    this.filters = [];
    this.limits = null;
    this.orders = [];
    this.rangeStart = 0;
    this.rangeEnd = null;
    this.singleResult = false;
    this.maybeSingle = false;
  }

  select(columns = '*') {
    this.operations.push({ type: 'select', columns });
    return this;
  }

  insert(data, options = {}) {
    this.operations.push({ type: 'insert', data, options });
    return this;
  }

  update(data) {
    this.operations.push({ type: 'update', data });
    return this;
  }

  delete() {
    this.operations.push({ type: 'delete' });
    return this;
  }

  upsert(data) {
    this.operations.push({ type: 'upsert', data });
    return this;
  }

  eq(column, value) {
    this.filters.push({ column, operator: 'eq', value });
    return this;
  }

  neq(column, value) {
    this.filters.push({ column, operator: 'neq', value });
    return this;
  }

  gt(column, value) {
    this.filters.push({ column, operator: 'gt', value });
    return this;
  }

  gte(column, value) {
    this.filters.push({ column, operator: 'gte', value });
    return this;
  }

  lt(column, value) {
    this.filters.push({ column, operator: 'lt', value });
    return this;
  }

  lte(column, value) {
    this.filters.push({ column, operator: 'lte', value });
    return this;
  }

  like(column, value) {
    this.filters.push({ column, operator: 'like', value });
    return this;
  }

  ilike(column, value) {
    this.filters.push({ column, operator: 'ilike', value });
    return this;
  }

  in(column, values) {
    this.filters.push({ column, operator: 'in', values });
    return this;
  }

  contains(column, value) {
    this.filters.push({ column, operator: 'contains', value });
    return this;
  }

  containedBy(column, value) {
    this.filters.push({ column, operator: 'containedBy', value });
    return this;
  }

  range(start, end) {
    this.rangeStart = start;
    this.rangeEnd = end;
    return this;
  }

  limit(count) {
    this.limits = count;
    return this;
  }

  order(column, { ascending = true } = {}) {
    this.orders.push({ column, ascending });
    return this;
  }

  single() {
    this.singleResult = true;
    return this;
  }

  maybeSingle() {
    this.maybeSingle = true;
    return this;
  }

  // Execute the query
  async then(onFulfilled) {
    const result = await this.execute();
    return Promise.resolve(onFulfilled(result));
  }

  async execute() {
    // Simulate network delay
    await new Promise((r) => setTimeout(r, 10));

    const tableData = dbState[this.table];
    if (!tableData) {
      return { data: null, error: { message: `Table ${this.table} not found` }, status: 404 };
    }

    // Check RLS policies
    const authCheck = this.checkRLS();
    if (authCheck) return authCheck;

    let results = Array.from(tableData.values());

    // Apply filters
    for (const filter of this.filters) {
      results = results.filter((row) => {
        const val = row[filter.column];
        switch (filter.operator) {
          case 'eq':
            return val === filter.value;
          case 'neq':
            return val !== filter.value;
          case 'gt':
            return val > filter.value;
          case 'gte':
            return val >= filter.value;
          case 'lt':
            return val < filter.value;
          case 'lte':
            return val <= filter.value;
          case 'like':
            return String(val).includes(filter.value.replace('%', ''));
          case 'ilike':
            return String(val).toLowerCase().includes(filter.value.replace('%', '').toLowerCase());
          case 'in':
            return filter.values.includes(val);
          case 'contains':
            return Array.isArray(val) && val.includes(filter.value);
          case 'containedBy':
            return Array.isArray(filter.value) && filter.value.includes(val);
          default:
            return true;
        }
      });
    }

    // Apply ordering
    for (const order of this.orders) {
      results.sort((a, b) => {
        const aVal = a[order.column];
        const bVal = b[order.column];
        if (aVal < bVal) return order.ascending ? -1 : 1;
        if (aVal > bVal) return order.ascending ? 1 : -1;
        return 0;
      });
    }

    // Apply range/limit
    if (this.limits) {
      results = results.slice(this.rangeStart, this.rangeStart + this.limits);
    } else if (this.rangeEnd !== null) {
      results = results.slice(this.rangeStart, this.rangeEnd + 1);
    }

    // Execute mutations
    const lastOp = this.operations[this.operations.length - 1];
    if (lastOp) {
      switch (lastOp.type) {
        case 'insert': {
          const items = Array.isArray(lastOp.data) ? lastOp.data : [lastOp.data];
          const inserted = items.map((item) => {
            const id = item.id || generateId(`${this.table}-`);
            const newItem = { ...item, id, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
            tableData.set(id, newItem);
            return newItem;
          });
          return {
            data: lastOp.options.returning === 'minimal' ? null : inserted,
            error: null,
            count: inserted.length,
            status: 201,
          };
        }
        case 'update': {
          let updatedCount = 0;
          results.forEach((row) => {
            Object.assign(row, lastOp.data, { updated_at: new Date().toISOString() });
            tableData.set(row.id, row);
            updatedCount++;
          });
          return { data: results, error: null, count: updatedCount, status: 200 };
        }
        case 'delete': {
          let deletedCount = 0;
          results.forEach((row) => {
            tableData.delete(row.id);
            deletedCount++;
          });
          return { data: null, error: null, count: deletedCount, status: 204 };
        }
        case 'upsert': {
          const items = Array.isArray(lastOp.data) ? lastOp.data : [lastOp.data];
          const upserted = items.map((item) => {
            const id = item.id || generateId(`${this.table}-`);
            const existing = tableData.get(id);
            const newItem = { ...existing, ...item, id, updated_at: new Date().toISOString() };
            if (!existing) newItem.created_at = new Date().toISOString();
            tableData.set(id, newItem);
            return newItem;
          });
          return { data: upserted, error: null, count: upserted.length, status: 200 };
        }
      }
    }

    // Return select results
    let data = results;
    if (this.singleResult) {
      data = results[0] || null;
      if (!data) return { data: null, error: { message: 'No rows found' }, status: 404 };
    } else if (this.maybeSingle) {
      data = results[0] || null;
    }

    return { data, error: null, count: results.length, status: 200 };
  }

  checkRLS() {
    if (!this.userId) {
      return { data: null, error: { message: 'Unauthorized' }, status: 401 };
    }

    const lastOp = this.operations[this.operations.length - 1];
    const opType = lastOp?.type || 'select';

    // Admin bypasses all checks
    const profile = dbState.profiles.get(this.userId);
    if (profile?.role === 'admin') return null;

    // Table-specific RLS checks
    switch (this.table) {
      case 'employees':
        if (opType === 'select') {
          if (!hasRole(this.userId, ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else {
          if (!userCanManageEmployees(this.userId)) {
            return { data: null, error: { message: 'Forbidden: Insufficient permissions' }, status: 403 };
          }
        }
        break;

      case 'shift_assignments':
        if (opType === 'select') {
          if (!hasRole(this.userId, ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else if (opType === 'insert' || opType === 'update') {
          if (!hasRole(this.userId, ['admin', 'mine_mate', 'foreman'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else if (opType === 'delete') {
          if (!hasRole(this.userId, ['admin'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        }
        break;

      case 'leave_requests':
        if (opType === 'select') {
          if (!hasRole(this.userId, ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else if (opType === 'insert') {
          // Own leave request
          const data = lastOp.data;
          if (Array.isArray(data)) {
            if (!data.every((d) => d.submitted_by === this.userId)) {
              return { data: null, error: { message: 'Forbidden' }, status: 403 };
            }
          } else if (data.submitted_by !== this.userId) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else if (opType === 'update') {
          // Check if updating status (director/admin/hr) or own request
          const hasStatusUpdate = Object.keys(lastOp.data).some((k) => k === 'status');
          if (hasStatusUpdate) {
            if (!hasRole(this.userId, ['admin', 'hr', 'director'])) {
              return { data: null, error: { message: 'Forbidden' }, status: 403 };
            }
          } else {
            // Own request update
            results = results.filter((r) => r.submitted_by === this.userId);
          }
        } else if (opType === 'delete') {
          if (!hasRole(this.userId, ['admin'])) {
            // Owner can delete pending
            results = results.filter((r) => r.submitted_by === this.userId && r.status === 'Pending');
            if (results.length === 0) {
              return { data: null, error: { message: 'Forbidden' }, status: 403 };
            }
          }
        }
        break;

      case 'ppe_items':
        if (opType === 'select') {
          if (!hasRole(this.userId, ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else {
          if (!userCanManagePPE(this.userId)) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        }
        break;

      case 'ppe_issues':
      case 'ppe_stock_movements':
        if (opType === 'select') {
          if (!hasRole(this.userId, ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else {
          if (!userCanManagePPE(this.userId)) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        }
        break;

      case 'overtime_entries':
        if (opType === 'select') {
          if (!hasRole(this.userId, ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else if (opType === 'insert') {
          if (!userCanInsertOvertime(this.userId)) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
          // mine_mate/foreman can only insert Pending
          const data = lastOp.data;
          const items = Array.isArray(data) ? data : [data];
          if (hasRole(this.userId, ['mine_mate', 'foreman'])) {
            for (const item of items) {
              if (item.approval_status !== 'Pending' || item.approved_by || item.approved_at) {
                return { data: null, error: { message: 'Forbidden: Can only insert pending entries' }, status: 403 };
              }
            }
          }
        } else if (opType === 'update') {
          if (!userCanApproveOvertime(this.userId)) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else if (opType === 'delete') {
          if (!hasRole(this.userId, ['admin'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        }
        break;

      case 'accounting_accounts':
      case 'accounting_transactions':
      case 'payroll_records':
        if (opType === 'select') {
          if (!userHasAccountingAccess(this.userId)) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else {
          if (!userCanManageAccounting(this.userId)) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        }
        break;

      case 'mining_reports':
        if (opType === 'select') {
          if (!hasRole(this.userId, ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
        } else if (opType === 'insert' || opType === 'update') {
          if (!hasRole(this.userId, ['admin', 'mine_mate', 'foreman'])) {
            return { data: null, error: { message: 'Forbidden' }, status: 403 };
          }
          // 24-hour edit window for update
          if (opType === 'update') {
            const reportDate = new Date(this.filters.find((f) => f.column === 'report_date')?.value || '');
            const now = new Date();
            const hoursDiff = (now - reportDate) / (1000 * 60 * 60);
            if (hoursDiff > 24 && !hasRole(this.userId, ['admin'])) {
              return { data: null, error: { message: 'Forbidden: Edit window expired (24 hours)' }, status: 403 };
            }
          }
        }
        break;

      case 'audit_logs':
        if (!hasRole(this.userId, ['admin'])) {
          return { data: null, error: { message: 'Forbidden' }, status: 403 };
        }
        break;
    }

    return null;
  }
}

// Create mock Supabase client
export function createMockSupabaseClient(userId = null) {
  const client = {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: userId
          ? { session: { user: { id: userId, email: dbState.profiles.get(userId)?.email } } }
          : { session: null },
        error: null,
      }),
      signInWithPassword: vi.fn().mockImplementation(async ({ email, password }) => {
        // Find user by email
        let foundUserId = null;
        for (const [id, user] of dbState.users) {
          if (user.email === email) {
            foundUserId = id;
            break;
          }
        }
        if (foundUserId) {
          return { data: { user: { id: foundUserId, email }, session: { user: { id: foundUserId, email } } }, error: null };
        }
        return { data: { user: null, session: null }, error: { message: 'Invalid credentials' } };
      }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      onAuthStateChange: vi.fn().mockImplementation((callback) => {
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
    },

    from: vi.fn((table) => new MockQueryBuilder(table, userId)),

    rpc: vi.fn(async (fnName, params = {}) => {
      const handler = rpcHandlers[fnName];
      if (handler) {
        return await handler(params);
      }
      return { data: null, error: { message: `RPC ${fnName} not implemented` } };
    }),

    storage: {
      from: vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'mock-path' }, error: null }),
        download: vi.fn().mockResolvedValue({ data: new Blob(), error: null }),
        remove: vi.fn().mockResolvedValue({ data: null, error: null }),
        list: vi.fn().mockResolvedValue({ data: [], error: null }),
        getPublicUrl: vi.fn().mockReturnValue({ data: { publicUrl: 'https://mock.url/file' } }),
      })),
    },

    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
      unsubscribe: vi.fn(),
    })),

    // Helper to set current user for RLS
    setUser: (newUserId) => {
      userId = newUserId;
      return client;
    },
  };

  return client;
}

// MSW handlers for network-level mocking
export const supabaseHandlers = [
  // Auth endpoints
  http.post('*/auth/v1/token*', async ({ request }) => {
    const body = await request.json();
    if (body.grant_type === 'password') {
      // Find user
      let userId = null;
      for (const [id, user] of dbState.users) {
        if (user.email === body.email) {
          userId = id;
          break;
        }
      }
      if (userId) {
        const profile = dbState.profiles.get(userId);
        return HttpResponse.json({
          access_token: `mock-jwt-${userId}`,
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: `mock-refresh-${userId}`,
          user: {
            id: userId,
            email: body.email,
            role: 'authenticated',
            user_metadata: { full_name: profile?.full_name },
          },
        });
      }
      return HttpResponse.json({ error: 'invalid_grant', error_description: 'Invalid credentials' }, { status: 400 });
    }
    return HttpResponse.json({ error: 'unsupported_grant_type' }, { status: 400 });
  }),

  http.get('*/auth/v1/user', async ({ request }) => {
    const auth = request.headers.get('Authorization');
    if (auth?.startsWith('Bearer ')) {
      const token = auth.slice(7);
      const userId = token.replace('mock-jwt-', '');
      const user = dbState.users.get(userId);
      const profile = dbState.profiles.get(userId);
      if (user) {
        return HttpResponse.json({
          id: userId,
          email: user.email,
          role: 'authenticated',
          user_metadata: { full_name: profile?.full_name },
        });
      }
    }
    return HttpResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }),

  // REST API endpoints
  http.get('*/rest/v1/*', async ({ request, params }) => {
    const url = new URL(request.url);
    const table = params['*']?.split('/')[0] || url.pathname.split('/rest/v1/')[1]?.split('/')[0]?.split('?')[0];

    // Check auth
    const auth = request.headers.get('Authorization');
    let userId = null;
    if (auth?.startsWith('Bearer ')) {
      const token = auth.slice(7);
      userId = token.replace('mock-jwt-', '');
    }

    const queryBuilder = new MockQueryBuilder(table, userId);

    // Parse query parameters for filters
    url.searchParams.forEach((value, key) => {
      if (key === 'select') return;
      if (key === 'order') {
        const [col, dir] = value.split('.');
        queryBuilder.order(col, { ascending: dir !== 'desc' });
        return;
      }
      if (key === 'limit') {
        queryBuilder.limit(parseInt(value));
        return;
      }
      if (key === 'offset') {
        queryBuilder.range(parseInt(value), null);
        return;
      }
      // Handle filters like column=eq.value
      const match = key.match(/^(.+?)\.(eq|neq|gt|gte|lt|lte|like|ilike|in)$/);
      if (match) {
        queryBuilder[match[2]](match[1], match[2] === 'in' ? value.split(',') : value);
      }
    });

    return HttpResponse.json(await queryBuilder.execute());
  }),

  http.post('*/rest/v1/*', async ({ request, params }) => {
    const url = new URL(request.url);
    const table = params['*']?.split('/')[0] || url.pathname.split('/rest/v1/')[1]?.split('/')[0]?.split('?')[0];

    const auth = request.headers.get('Authorization');
    let userId = null;
    if (auth?.startsWith('Bearer ')) {
      const token = auth.slice(7);
      userId = token.replace('mock-jwt-', '');
    }

    const body = await request.json();
    const queryBuilder = new MockQueryBuilder(table, userId).insert(body, { returning: 'representation' });

    const result = await queryBuilder.execute();
    return HttpResponse.json(result.data, { status: result.status });
  }),

  http.patch('*/rest/v1/*', async ({ request, params }) => {
    const url = new URL(request.url);
    const table = params['*']?.split('/')[0] || url.pathname.split('/rest/v1/')[1]?.split('/')[0]?.split('?')[0];

    const auth = request.headers.get('Authorization');
    let userId = null;
    if (auth?.startsWith('Bearer ')) {
      const token = auth.slice(7);
      userId = token.replace('mock-jwt-', '');
    }

    const body = await request.json();
    const queryBuilder = new MockQueryBuilder(table, userId).update(body);

    // Apply filters from query params
    url.searchParams.forEach((value, key) => {
      const match = key.match(/^(.+?)\.(eq|neq|gt|gte|lt|lte|like|ilike|in)$/);
      if (match) {
        queryBuilder[match[2]](match[1], match[2] === 'in' ? value.split(',') : value);
      }
    });

    const result = await queryBuilder.execute();
    return HttpResponse.json(result.data, { status: result.status });
  }),

  http.delete('*/rest/v1/*', async ({ request, params }) => {
    const url = new URL(request.url);
    const table = params['*']?.split('/')[0] || url.pathname.split('/rest/v1/')[1]?.split('/')[0]?.split('?')[0];

    const auth = request.headers.get('Authorization');
    let userId = null;
    if (auth?.startsWith('Bearer ')) {
      const token = auth.slice(7);
      userId = token.replace('mock-jwt-', '');
    }

    const queryBuilder = new MockQueryBuilder(table, userId);

    // Apply filters from query params
    url.searchParams.forEach((value, key) => {
      const match = key.match(/^(.+?)\.(eq|neq|gt|gte|lt|lte|like|ilike|in)$/);
      if (match) {
        queryBuilder[match[2]](match[1], match[2] === 'in' ? value.split(',') : value);
      }
    });

    const result = await queryBuilder.execute();
    return new HttpResponse(null, { status: result.status });
  }),

  // RPC endpoints
  http.post('*/rest/v1/rpc/*', async ({ request, params }) => {
    const fnName = params['*']?.[0] || '';
    const body = await request.json();

    const auth = request.headers.get('Authorization');
    let userId = null;
    if (auth?.startsWith('Bearer ')) {
      const token = auth.slice(7);
      userId = token.replace('mock-jwt-', '');
    }

    // Add user_id to params if not present
    if (!body.user_id && userId) {
      body.user_id = userId;
    }

    const handler = rpcHandlers[fnName];
    if (handler) {
      const result = await handler(body);
      return HttpResponse.json(result.data, { status: result.error ? 400 : 200 });
    }

    return HttpResponse.json({ error: `RPC ${fnName} not implemented` }, { status: 404 });
  }),
];

// Reset database state
export function resetMockDatabase() {
  dbState.users.clear();
  dbState.profiles.clear();
  dbState.employees.clear();
  dbState.shift_assignments.clear();
  dbState.attendance.clear();
  dbState.leave_requests.clear();
  dbState.ppe_items.clear();
  dbState.ppe_issues.clear();
  dbState.ppe_stock_movements.clear();
  dbState.overtime_entries.clear();
  dbState.accounting_accounts.clear();
  dbState.accounting_transactions.clear();
  dbState.payroll_records.clear();
  dbState.mining_reports.clear();
  dbState.mining_report_manpower.clear();
  dbState.audit_logs.clear();
  dbState.sessions.clear();
  initializeTestData();
}

// Initialize on import
initializeTestData();

// Export database state for direct manipulation in tests
export { dbState, ROLE_DEFINITIONS, generateId, rpcHandlers };