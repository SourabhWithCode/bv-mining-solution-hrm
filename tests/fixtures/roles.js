// ============================================================================
// TEST FIXTURES - User Roles & Profiles
// ============================================================================

/**
 * Complete role definitions with page access for all 10 roles
 * Matches the implementation in app-bootstrap.js and RLS policies
 */
export const ROLE_DEFINITIONS = {
  admin: {
    id: 'role-admin',
    name: 'admin',
    label: 'Administrator',
    description: 'Full system access including user management and audit logs',
    pages: [
      'dashboard',
      'employee_records',
      'employees_data',
      'shift_board',
      'mining_report',
      'attendance',
      'monthly_attendance',
      'leave',
      'stock_management',
      'ppe_issue_records',
      'stock_returns',
      'reports',
      'accounting',
      'audit_log',
      'user_management',
    ],
    permissions: {
      canManageEmployees: true,
      canManageAccounting: true,
      canApproveOvertime: true,
      canManagePPE: true,
      canViewAuditLog: true,
      canManageUsers: true,
      canDeleteRecords: true,
    },
  },

  hr: {
    id: 'role-hr',
    name: 'hr',
    label: 'Human Resources',
    description: 'Employee management, attendance, leave, and reporting',
    pages: [
      'dashboard',
      'employee_records',
      'employees_data',
      'attendance',
      'monthly_attendance',
      'leave',
      'reports',
      'accounting',
    ],
    permissions: {
      canManageEmployees: true,
      canManageAccounting: false,
      canApproveOvertime: false,
      canManagePPE: false,
      canViewAuditLog: false,
      canManageUsers: false,
      canDeleteRecords: false,
    },
  },

  accountant: {
    id: 'role-accountant',
    name: 'accountant',
    label: 'Accountant',
    description: 'Accounting, payroll, and financial reporting',
    pages: [
      'dashboard',
      'leave',
      'accounting',
    ],
    permissions: {
      canManageEmployees: false,
      canManageAccounting: true,
      canApproveOvertime: false,
      canManagePPE: false,
      canViewAuditLog: false,
      canManageUsers: false,
      canDeleteRecords: false,
    },
  },

  store: {
    id: 'role-store',
    name: 'store',
    label: 'Store Keeper',
    description: 'PPE stock management, issues, and returns',
    pages: [
      'dashboard',
      'leave',
      'stock_management',
      'ppe_issue_records',
      'stock_returns',
    ],
    permissions: {
      canManageEmployees: false,
      canManageAccounting: false,
      canApproveOvertime: false,
      canManagePPE: true,
      canViewAuditLog: false,
      canManageUsers: false,
      canDeleteRecords: false,
    },
  },

  mechanical: {
    id: 'role-mechanical',
    name: 'mechanical',
    label: 'Mechanical',
    description: 'Mechanical department - limited access',
    pages: [
      'dashboard',
      'leave',
    ],
    permissions: {
      canManageEmployees: false,
      canManageAccounting: false,
      canApproveOvertime: false,
      canManagePPE: false,
      canViewAuditLog: false,
      canManageUsers: false,
      canDeleteRecords: false,
    },
  },

  mine_mate: {
    id: 'role-mine_mate',
    name: 'mine_mate',
    label: 'Mine Mate',
    description: 'Shift board, mining reports, overtime recording',
    pages: [
      'dashboard',
      'leave',
      'shift_board',
      'mining_report',
    ],
    permissions: {
      canManageEmployees: false,
      canManageAccounting: false,
      canApproveOvertime: false,
      canManagePPE: false,
      canViewAuditLog: false,
      canManageUsers: false,
      canDeleteRecords: false,
      canRecordOvertime: true,
      canSubmitMiningReport: true,
    },
  },

  foreman: {
    id: 'role-foreman',
    name: 'foreman',
    label: 'Foreman',
    description: 'Shift board, mining reports, overtime recording',
    pages: [
      'dashboard',
      'leave',
      'shift_board',
      'mining_report',
    ],
    permissions: {
      canManageEmployees: false,
      canManageAccounting: false,
      canApproveOvertime: false,
      canManagePPE: false,
      canViewAuditLog: false,
      canManageUsers: false,
      canDeleteRecords: false,
      canRecordOvertime: true,
      canSubmitMiningReport: true,
    },
  },

  project_manager: {
    id: 'role-project_manager',
    name: 'project_manager',
    label: 'Project Manager',
    description: 'Project oversight - dashboard and leave only',
    pages: [
      'dashboard',
      'leave',
    ],
    permissions: {
      canManageEmployees: false,
      canManageAccounting: false,
      canApproveOvertime: false,
      canManagePPE: false,
      canViewAuditLog: false,
      canManageUsers: false,
      canDeleteRecords: false,
    },
  },

  assistant_project_manager: {
    id: 'role-assistant_project_manager',
    name: 'assistant_project_manager',
    label: 'Assistant Project Manager',
    description: 'Assistant PM - dashboard and leave only',
    pages: [
      'dashboard',
      'leave',
    ],
    permissions: {
      canManageEmployees: false,
      canManageAccounting: false,
      canApproveOvertime: false,
      canManagePPE: false,
      canViewAuditLog: false,
      canManageUsers: false,
      canDeleteRecords: false,
    },
  },

  director: {
    id: 'role-director',
    name: 'director',
    label: 'Director',
    description: 'Executive view - dashboard, leave, accounting (read-only)',
    pages: [
      'dashboard',
      'leave',
      'accounting',
    ],
    permissions: {
      canManageEmployees: false,
      canManageAccounting: false, // read-only
      canApproveOvertime: false,
      canManagePPE: false,
      canViewAuditLog: false,
      canManageUsers: false,
      canDeleteRecords: false,
    },
  },
};

/**
 * Create a complete mock user profile for a given role
 */
export function createMockProfile(roleName, overrides = {}) {
  const roleDef = ROLE_DEFINITIONS[roleName];
  if (!roleDef) {
    throw new Error(`Unknown role: ${roleName}`);
  }

  const userId = `user-${roleName}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;

  return {
    id: userId,
    role: roleName,
    email: `${roleName}@test.bvmining.com`,
    full_name: `Test ${roleDef.label}`,
    designation: roleDef.label,
    page_access: Object.fromEntries(roleDef.pages.map((p) => [p, true])),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Create mock auth user (from Supabase auth)
 */
export function createMockAuthUser(roleName, overrides = {}) {
  const roleDef = ROLE_DEFINITIONS[roleName];
  const userId = `auth-${roleName}-${Date.now()}`;

  return {
    id: userId,
    email: `${roleName}@test.bvmining.com`,
    role: 'authenticated',
    aud: 'authenticated',
    user_metadata: {
      full_name: `Test ${roleDef.label}`,
      designation: roleDef.label,
    },
    app_metadata: {
      provider: 'email',
      providers: ['email'],
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Get all role names
 */
export function getAllRoleNames() {
  return Object.keys(ROLE_DEFINITIONS);
}

/**
 * Get role definition by name
 */
export function getRoleDefinition(roleName) {
  return ROLE_DEFINITIONS[roleName];
}

/**
 * Check if a role has access to a page
 */
export function roleHasPageAccess(roleName, page) {
  const roleDef = ROLE_DEFINITIONS[roleName];
  if (!roleDef) return false;
  return roleDef.pages.includes(page);
}

/**
 * Get roles that have access to a specific page
 */
export function getRolesWithPageAccess(page) {
  return Object.entries(ROLE_DEFINITIONS)
    .filter(([, def]) => def.pages.includes(page))
    .map(([name]) => name);
}

/**
 * Create test users for all roles
 */
export function createAllTestUsers() {
  const users = {};
  for (const roleName of getAllRoleNames()) {
    users[roleName] = {
      authUser: createMockAuthUser(roleName),
      profile: createMockProfile(roleName),
    };
  }
  return users;
}

/**
 * Role hierarchy for testing escalation attempts
 */
export const ROLE_HIERARCHY = {
  admin: 10,
  director: 9,
  hr: 8,
  accountant: 7,
  store: 6,
  project_manager: 5,
  assistant_project_manager: 4,
  mine_mate: 3,
  foreman: 3,
  mechanical: 2,
};

/**
 * Check if roleA can escalate to roleB
 */
export function canEscalate(roleA, roleB) {
  return ROLE_HIERARCHY[roleA] > ROLE_HIERARCHY[roleB];
}

/**
 * Permissions matrix for RLS testing
 */
export const PERMISSIONS_MATRIX = {
  employees: {
    select: ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'],
    insert: ['admin', 'hr'],
    update: ['admin', 'hr'],
    delete: ['admin'],
  },
  shift_assignments: {
    select: ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'],
    insert: ['admin', 'mine_mate', 'foreman'],
    update: ['admin', 'mine_mate', 'foreman'],
    delete: ['admin'],
  },
  attendance: {
    select: ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'],
    insert: ['admin', 'hr'],
    update: ['admin', 'hr'],
    delete: ['admin'],
  },
  leave_requests: {
    select: ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'],
    insert: ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'], // own
    update: ['admin', 'hr', 'director'], // status changes
    delete: ['admin'], // owner can delete pending
  },
  ppe_items: {
    select: ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'],
    insert: ['admin', 'store'],
    update: ['admin', 'store'],
    delete: ['admin'],
  },
  ppe_issues: {
    select: ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'],
    insert: ['admin', 'store'],
    update: ['admin', 'store'],
    delete: ['admin'],
  },
  ppe_stock_movements: {
    select: ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'],
    insert: ['admin', 'store'],
    update: ['admin', 'store'],
    delete: ['admin'],
  },
  overtime_entries: {
    select: ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'],
    insert: ['admin', 'mine_mate', 'foreman'], // only pending for non-admin
    update: ['admin'], // approval
    delete: ['admin'],
  },
  accounting_accounts: {
    select: ['admin', 'hr', 'accountant', 'director'],
    insert: ['admin', 'accountant'],
    update: ['admin', 'accountant'],
    delete: ['admin'],
  },
  accounting_transactions: {
    select: ['admin', 'hr', 'accountant', 'director'],
    insert: ['admin', 'accountant'],
    update: ['admin', 'accountant'],
    delete: ['admin'],
  },
  payroll_records: {
    select: ['admin', 'hr', 'accountant', 'director'],
    insert: ['admin', 'accountant'],
    update: ['admin', 'accountant'],
    delete: ['admin'],
  },
  mining_reports: {
    select: ['admin', 'hr', 'accountant', 'store', 'mechanical', 'mine_mate', 'foreman', 'project_manager', 'assistant_project_manager', 'director'],
    insert: ['admin', 'mine_mate', 'foreman'],
    update: ['admin', 'mine_mate', 'foreman'], // 24hr window
    delete: ['admin'],
  },
  audit_logs: {
    select: ['admin'],
    insert: ['admin'], // via trigger only
    update: [],
    delete: [],
  },
};

export default {
  ROLE_DEFINITIONS,
  createMockProfile,
  createMockAuthUser,
  getAllRoleNames,
  getRoleDefinition,
  roleHasPageAccess,
  getRolesWithPageAccess,
  createAllTestUsers,
  ROLE_HIERARCHY,
  canEscalate,
  PERMISSIONS_MATRIX,
};