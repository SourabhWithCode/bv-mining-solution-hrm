import { vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { JSDOM } from 'jsdom';

// ============================================================================
// GLOBAL TEST ENVIRONMENT SETUP
// ============================================================================

// Create a comprehensive JSDOM environment
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
  url: 'http://localhost:3000',
  pretendToBeVisual: true,
  resources: 'usable',
  runScripts: 'dangerously',
  beforeParse(window) {
    // Polyfill crypto.randomUUID for test environment
    if (!window.crypto.randomUUID) {
      window.crypto.randomUUID = () => {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = (Math.random() * 16) | 0;
          const v = c === 'x' ? r : (r & 0x3) | 0x8;
          return v.toString(16);
        });
      };
    }

    // Polyfill localStorage
    const storage = new Map();
    window.localStorage = {
      getItem: (key) => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: (key) => storage.delete(key),
      clear: () => storage.clear(),
      get length() { return storage.size; },
      key: (index) => Array.from(storage.keys())[index] || null,
    };

    // Polyfill sessionStorage
    window.sessionStorage = { ...window.localStorage };

    // Mock navigator.onLine
    Object.defineProperty(window.navigator, 'onLine', {
      writable: true,
      value: true,
    });

    // Mock document.hidden and visibilitychange
    Object.defineProperty(window.document, 'hidden', {
      writable: true,
      value: false,
    });

    window.document.addEventListener = vi.fn();
    window.document.removeEventListener = vi.fn();

    // Mock window.matchMedia
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    // Mock IntersectionObserver
    window.IntersectionObserver = vi.fn().mockImplementation(() => ({
      observe: vi.fn(),
      unobserve: vi.fn(),
      disconnect: vi.fn(),
    }));

    // Mock ResizeObserver
    window.ResizeObserver = vi.fn().mockImplementation(() => ({
      observe: vi.fn(),
      unobserve: vi.fn(),
      disconnect: vi.fn(),
    }));

    // Mock MutationObserver
    window.MutationObserver = vi.fn().mockImplementation(() => ({
      observe: vi.fn(),
      disconnect: vi.fn(),
      takeRecords: vi.fn().mockReturnValue([]),
    }));

    // Mock requestAnimationFrame / cancelAnimationFrame
    window.requestAnimationFrame = vi.fn((cb) => setTimeout(cb, 16));
    window.cancelAnimationFrame = vi.fn((id) => clearTimeout(id));

    // Mock URL.createObjectURL / revokeObjectURL
    window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    window.URL.revokeObjectURL = vi.fn();

    // Mock Blob
    window.Blob = vi.fn().mockImplementation((content, options) => ({
      ...options,
      size: content?.reduce((acc, c) => acc + (c?.length || 0), 0) || 0,
      type: options?.type || '',
      text: vi.fn().mockResolvedValue(content?.join('') || ''),
      arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(0)),
    }));

    // Mock File
    window.File = vi.fn().mockImplementation((content, name, options) => ({
      ...options,
      name: name[0],
      lastModified: Date.now(),
      size: content?.reduce((acc, c) => acc + (c?.length || 0), 0) || 0,
      type: options?.type || '',
      text: vi.fn().mockResolvedValue(content?.join('') || ''),
      arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(0)),
    }));

    // Mock FileReader
    window.FileReader = vi.fn().mockImplementation(() => ({
      readAsText: vi.fn(),
      readAsArrayBuffer: vi.fn(),
      readAsDataURL: vi.fn(),
      onload: null,
      onerror: null,
      result: '',
      error: null,
    }));

    // Mock FormData
    window.FormData = vi.fn().mockImplementation(() => ({
      append: vi.fn(),
      delete: vi.fn(),
      get: vi.fn(),
      getAll: vi.fn(),
      has: vi.fn(),
      set: vi.fn(),
      entries: vi.fn(),
      keys: vi.fn(),
      values: vi.fn(),
      forEach: vi.fn(),
    }));

    // Mock fetch
    window.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({}),
      text: vi.fn().mockResolvedValue(''),
      blob: vi.fn().mockResolvedValue(new Blob()),
      headers: new Headers(),
    });

    // Mock console methods to reduce noise
    window.console = {
      ...window.console,
      log: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      debug: vi.fn(),
    };
  },
});

// Set global references
global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;
global.localStorage = dom.window.localStorage;
global.sessionStorage = dom.window.sessionStorage;
global.HTMLElement = dom.window.HTMLElement;
global.HTMLInputElement = dom.window.HTMLInputElement;
global.HTMLSelectElement = dom.window.HTMLSelectElement;
global.HTMLTextAreaElement = dom.window.HTMLTextAreaElement;
global.HTMLButtonElement = dom.window.HTMLButtonElement;
global.HTMLFormElement = dom.window.HTMLFormElement;
global.HTMLDialogElement = dom.window.HTMLDialogElement;
global.Element = dom.window.Element;
global.Node = dom.window.Node;
global.Event = dom.window.Event;
global.CustomEvent = dom.window.CustomEvent;
global.MouseEvent = dom.window.MouseEvent;
global.KeyboardEvent = dom.window.KeyboardEvent;
global.FormData = dom.window.FormData;
global.File = dom.window.File;
global.Blob = dom.window.Blob;
global.FileReader = dom.window.FileReader;
global.URL = dom.window.URL;
// Node.js 20+ exposes Web Crypto through a read-only global getter. Keep that
// native implementation instead of replacing it with jsdom's limited object.
if (!globalThis.crypto) {
  Object.defineProperty(globalThis, 'crypto', {
    value: dom.window.crypto,
    configurable: true,
    writable: true,
  });
}
global.Intl = dom.window.Intl;

// Mock Supabase client globally
global.hrmClient = null;
global.HRDB = null;
global.HR_SUPABASE_CONFIG = {
  url: 'https://test.supabase.co',
  anonKey: 'test-anon-key',
};

// ============================================================================
// TEST UTILITIES
// ============================================================================

/**
 * Create a mock user with specified role
 */
export function createMockUser(overrides = {}) {
  return {
    id: 'test-user-id',
    email: 'test@example.com',
    user_metadata: {
      full_name: 'Test User',
      designation: 'Test Designation',
    },
    app_metadata: {},
    aud: 'authenticated',
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Create a mock profile with role and page access
 */
export function createMockProfile(role = 'admin', pageAccess = {}) {
  const defaults = {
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

  return {
    id: 'test-user-id',
    role,
    email: 'test@example.com',
    full_name: 'Test User',
    designation: 'Test Designation',
    page_access: Object.fromEntries((defaults[role] || ['dashboard', 'leave']).map((key) => [key, true])),
    ...pageAccess,
  };
}

/**
 * Create mock employee data
 */
export function createMockEmployee(overrides = {}) {
  return {
    id: 'emp-' + Math.random().toString(36).substr(2, 9),
    srNo: 1,
    employeeCode: 'EMP001',
    employeeNameAadhaar: 'Test Employee',
    firstName: 'Test',
    surname: 'Employee',
    gender: 'Male',
    fatherName: 'Father Name',
    spouseName: '',
    dob: '1990-01-01',
    nationality: 'Indian',
    educationLevel: 'Graduate',
    dojDcs: '2020-01-01',
    designation: 'Operator',
    department: 'Mining',
    categoryAddressHs: '',
    employmentType: 'Permanent',
    employmentStatus: 'Active',
    mobile: '9876543210',
    uanNumber: '123456789012',
    pan: 'ABCDE1234F',
    esic: '',
    ip: '',
    lwf: '',
    aadhaar: '123456789012',
    bankAccount: '1234567890',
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
    ...overrides,
  };
}

/**
 * Create mock shift assignment
 */
export function createMockShiftAssignment(overrides = {}) {
  return {
    id: 'shift-' + Math.random().toString(36).substr(2, 9),
    employee_id: 'emp-001',
    work_date: new Date().toISOString().split('T')[0],
    shift: 'first',
    updated_by: 'test-user-id',
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Create mock leave request
 */
export function createMockLeaveRequest(overrides = {}) {
  return {
    id: 'leave-' + Math.random().toString(36).substr(2, 9),
    employee_id: 'emp-001',
    leave_type: 'Annual',
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0],
    reason: 'Test leave',
    status: 'Pending',
    submitted_by: 'test-user-id',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Create mock PPE item
 */
export function createMockPPEItem(overrides = {}) {
  return {
    id: 'item-' + Math.random().toString(36).substr(2, 9),
    item_name: 'Hard Hat',
    category: 'PPE',
    opening_stock: 100,
    minimum_stock: 10,
    is_active: true,
    ...overrides,
  };
}

/**
 * Create mock overtime entry
 */
export function createMockOvertimeEntry(overrides = {}) {
  return {
    id: 'ot-' + Math.random().toString(36).substr(2, 9),
    employee_id: 'emp-001',
    work_date: new Date().toISOString().split('T')[0],
    hours: 2.5,
    reason: 'Extra shift',
    approval_status: 'Pending',
    approved_by: null,
    approved_at: null,
    recorded_by: 'test-user-id',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Create mock accounting account
 */
export function createMockAccount(overrides = {}) {
  return {
    id: 'acc-' + Math.random().toString(36).substr(2, 9),
    account_name: 'Test Account',
    account_type: 'cash',
    bank_name: null,
    opening_balance: 10000,
    opening_balance_date: new Date().toISOString().split('T')[0],
    is_active: true,
    created_by: 'test-user-id',
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Create mock payroll record
 */
export function createMockPayrollRecord(overrides = {}) {
  const basic = 25000;
  const overtime = 3000;
  const allowances = 5000;
  const deductions = 2000;
  return {
    id: 'pr-' + Math.random().toString(36).substr(2, 9),
    employee_id: 'emp-001',
    employee_code: 'EMP001',
    employee_name: 'Test Employee',
    pay_period: new Date().toISOString().split('T')[0],
    basic_pay: basic,
    overtime_pay: overtime,
    allowances,
    deductions,
    net_salary: basic + overtime + allowances - deductions,
    payment_status: 'pending',
    paid_at: null,
    payment_account_id: null,
    remarks: '',
    created_by: 'test-user-id',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Create mock mining report
 */
export function createMockMiningReport(overrides = {}) {
  return {
    id: 'mr-' + Math.random().toString(36).substr(2, 9),
    report_date: new Date().toISOString().split('T')[0],
    shift: 'first',
    location: 'Mine Site A',
    blast_count: 5,
    explosive_used: '100kg',
    holes_drilled: 20,
    meters_drilled: 100,
    manpower_operators: 10,
    manpower_mechanics: 3,
    manpower_helpers: 15,
    remarks: '',
    created_by: 'test-user-id',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Wait for a condition to be true
 */
export async function waitFor(condition, timeout = 5000, interval = 50) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await condition()) return true;
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
  throw new Error('Condition not met within timeout');
}

/**
 * Flush all microtasks
 */
export function flushPromises() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Mock Supabase response helper
 */
export function mockSupabaseResponse(data = null, error = null, count = null) {
  return {
    data,
    error,
    count,
    status: error ? 400 : 200,
    statusText: error ? 'Bad Request' : 'OK',
  };
}

/**
 * Create a chainable Supabase query mock
 */
export function createQueryMock() {
  const chain = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    like: vi.fn().mockReturnThis(),
    ilike: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    contains: vi.fn().mockReturnThis(),
    containedBy: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockReturnThis(),
    then: vi.fn().mockImplementation((onFulfilled) =>
      Promise.resolve(onFulfilled(mockSupabaseResponse()))
    ),
    catch: vi.fn().mockReturnThis(),
    finally: vi.fn().mockReturnThis(),
  };
  return chain;
}

// ============================================================================
// CLEANUP
// ============================================================================

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  Object.defineProperty(navigator, 'onLine', { writable: true, value: true });
});

afterAll(() => {
  dom.window.close();
});

console.log('✅ Global test setup complete');
