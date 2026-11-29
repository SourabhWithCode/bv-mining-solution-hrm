// ============================================================================
// PLAYWRIGHT GLOBAL SETUP
// Runs once before all E2E tests
// ============================================================================

import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync, existsSync } from 'fs';
import { resolve } from 'path';

async function globalSetup(config) {
  console.log('🚀 Starting E2E global setup...');

  // Create auth directory
  const authDir = resolve('./tests/e2e/.auth');
  if (!existsSync(authDir)) {
    mkdirSync(authDir, { recursive: true });
  }

  // Launch browser for setup
  const browser = await chromium.launch();
  const page = await browser.newPage();

  try {
    // Wait for the dev server to be ready
    await page.goto('http://localhost:3000/login.html', { waitUntil: 'networkidle', timeout: 60000 });

    console.log('✅ Dev server is ready');

    // Create test users in the mock Supabase (if using local mock)
    // For now, we'll just create the auth state file structure
    // Actual authentication will be done per-test or via the setup project

    // Create a default auth state for the admin user
    const adminAuthState = {
      cookies: [],
      origins: [
        {
          origin: 'http://localhost:3000',
          localStorage: [
            {
              name: 'hrm-current-user',
              value: JSON.stringify({
                id: 'user-admin-0',
                email: 'admin@test.bvmining.com',
                role: 'admin',
                full_name: 'Test Administrator',
                designation: 'ADMINISTRATOR',
              }),
            },
            {
              name: 'hrm-user-profile',
              value: JSON.stringify({
                id: 'user-admin-0',
                role: 'admin',
                email: 'admin@test.bvmining.com',
                full_name: 'Test Administrator',
                designation: 'ADMINISTRATOR',
                page_access: {
                  dashboard: true,
                  employee_records: true,
                  employees_data: true,
                  shift_board: true,
                  mining_report: true,
                  attendance: true,
                  monthly_attendance: true,
                  leave: true,
                  stock_management: true,
                  ppe_issue_records: true,
                  stock_returns: true,
                  reports: true,
                  accounting: true,
                  audit_log: true,
                  user_management: true,
                },
              }),
            },
            {
              name: 'supabase.auth.token',
              value: JSON.stringify({
                currentSession: {
                  access_token: 'mock-jwt-user-admin-0',
                  expires_in: 3600,
                  token_type: 'bearer',
                  refresh_token: 'mock-refresh-user-admin-0',
                  user: {
                    id: 'user-admin-0',
                    email: 'admin@test.bvmining.com',
                    role: 'authenticated',
                    user_metadata: { full_name: 'Test Administrator' },
                  },
                },
              }),
            },
          ],
        },
      ],
    };

    writeFileSync(resolve(authDir, 'admin.json'), JSON.stringify(adminAuthState, null, 2));

    // Create auth states for all roles
    const roles = [
      { name: 'admin', email: 'admin@test.bvmining.com', role: 'admin', label: 'Administrator' },
      { name: 'hr', email: 'hr@test.bvmining.com', role: 'hr', label: 'Human Resources' },
      { name: 'accountant', email: 'accountant@test.bvmining.com', role: 'accountant', label: 'Accountant' },
      { name: 'store', email: 'store@test.bvmining.com', role: 'store', label: 'Store Keeper' },
      { name: 'mechanical', email: 'mechanical@test.bvmining.com', role: 'mechanical', label: 'Mechanical' },
      { name: 'mine_mate', email: 'mine_mate@test.bvmining.com', role: 'mine_mate', label: 'Mine Mate' },
      { name: 'foreman', email: 'foreman@test.bvmining.com', role: 'foreman', label: 'Foreman' },
      { name: 'project_manager', email: 'project_manager@test.bvmining.com', role: 'project_manager', label: 'Project Manager' },
      { name: 'assistant_project_manager', email: 'assistant_project_manager@test.bvmining.com', role: 'assistant_project_manager', label: 'Assistant Project Manager' },
      { name: 'director', email: 'director@test.bvmining.com', role: 'director', label: 'Director' },
    ];

    // Define page access for each role (from app-bootstrap.js)
    const rolePages = {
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

    for (const roleInfo of roles) {
      const userId = `user-${roleInfo.name}-0`;
      const pageAccess = Object.fromEntries((rolePages[roleInfo.role] || ['dashboard', 'leave']).map((p) => [p, true]));

      const authState = {
        cookies: [],
        origins: [
          {
            origin: 'http://localhost:3000',
            localStorage: [
              {
                name: 'hrm-current-user',
                value: JSON.stringify({
                  id: userId,
                  email: roleInfo.email,
                  role: roleInfo.role,
                  full_name: `Test ${roleInfo.label}`,
                  designation: roleInfo.label.toUpperCase(),
                }),
              },
              {
                name: 'hrm-user-profile',
                value: JSON.stringify({
                  id: userId,
                  role: roleInfo.role,
                  email: roleInfo.email,
                  full_name: `Test ${roleInfo.label}`,
                  designation: roleInfo.label.toUpperCase(),
                  page_access: pageAccess,
                }),
              },
              {
                name: 'supabase.auth.token',
                value: JSON.stringify({
                  currentSession: {
                    access_token: `mock-jwt-${userId}`,
                    expires_in: 3600,
                    token_type: 'bearer',
                    refresh_token: `mock-refresh-${userId}`,
                    user: {
                      id: userId,
                      email: roleInfo.email,
                      role: 'authenticated',
                      user_metadata: { full_name: `Test ${roleInfo.label}` },
                    },
                  },
                }),
              },
            ],
          },
        ],
      };

      writeFileSync(resolve(authDir, `${roleInfo.name}.json`), JSON.stringify(authState, null, 2));
    }

    console.log('✅ Created auth state files for all 10 roles');

    // Create a generic user auth state (for tests that don't specify a role)
    writeFileSync(resolve(authDir, 'user.json'), JSON.stringify(adminAuthState, null, 2));

  } catch (error) {
    console.error('❌ Global setup failed:', error);
    throw error;
  } finally {
    await browser.close();
  }

  console.log('✅ E2E global setup complete');
}

export default globalSetup;