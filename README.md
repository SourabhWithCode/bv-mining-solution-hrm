# BV Mining Solution HRM

BV Mining Solution HRM is a browser-based workforce and operations app for managing employee records, shifts, attendance, leave, mining reports, PPE and rock-tool stock, accounting, and payroll. The site uses Supabase for sign-in and shared records. The interface is static HTML, CSS, and JavaScript; no frontend build step is required.

## What the app does

### Dashboard

The dashboard is the first page after sign-in. Choose a date to review workforce and operating information for that day. Depending on the signed-in user's page access, it can show:

- Total employees, employees assigned to a working shift, and employees assigned rest.
- PPE items issued and low-stock alerts.
- Blasting totals by shift and for the selected date, based on Mining Reports.
- Leave requests and overtime requests awaiting approval.
- Financial overview, including income, paid expenses, cash and bank balances, pending payments, and pending salaries.

### Employee Records and Employees Data

**Employee Records** is the employee form and record-maintenance page. It supports the employee master fields used by the company, including employee code, names, designation, department, contact details, statutory details, bank details, addresses, nominee and emergency contacts, medical/VTC information, and other employment details. Duplicate alerts and validation alerts help identify incomplete or conflicting entries. It also includes employee warnings, employment status changes, suspension/reactivation, and employee status history.

**Employees Data** presents the directory in a table. Search by employee code or employee name, filter by department, designation, location, and employment type, and export the table to CSV. Saved-record editing and deletion follow the app's Admin controls.

### Shift Board and overtime

The Shift Board assigns each team member to **1st shift**, **2nd shift**, **Night shift**, or **Rest** for a selected date. It also records overtime hours and a reason. Overtime requests have an approval status; Admins and Directors can review and approve or reject them from the Dashboard. Shift reports can be exported.

Shift assignments are used by Attendance and Mining Reports, so enter and check the shift roster before recording those items.

### Attendance

Attendance can be marked for a date and viewed as a monthly attendance table. Employees assigned to a working shift are automatically marked Present unless the attendance record was manually cleared or changed. Statuses include Present, Absent, Late, and Half day. Admins can manage saved attendance records; other users' entry and viewing rights depend on their assigned page access and database policies.

### Leave

Users can submit leave requests and see their request status. A user may edit or delete their own request while it is Pending. Admins and Directors can review requests and approve or reject them. The request list displays the submitter and submission time, and status colors distinguish Pending, Approved, and Rejected requests.

### Mining Report

Mine Mates and Foremen can submit a report for a date, shift, and location/level. The form records the Mine Mate/Foreman, operator, names of manpower, names of mechanics, work done, pending work, machine status, maintenance, idle time, remarks, and blasting count. Manpower, operator, and mechanic names are loaded from the Shift Board for the chosen shift. The dashboard uses submitted reports to calculate blasts by shift and total blasts for the selected date. The report author can edit their report for 24 hours.

### Stock Management, PPE issue, and returns

Stock Management is intended for PPE and rock tools such as bit rods and other store items. The app supports stock quantities, low-stock thresholds, multiple items in an issue entry, employee-code search for PPE issues, employee issue history, and stock return/movement records. Keep item names and quantities consistent so that issue and return totals remain useful.

### Accounting, payroll, and financial reports

**Accounting** records cash/bank accounts, opening balances, income, expenses, and transfers. Income can be Received or Pending; expenses can be Paid or Pending. A source account is required for a paid expense, and a destination account is required for received income. The dashboard totals are based on the transactions and opening balances entered here.

To record a salary advance for automatic payroll deduction, create a **Paid** expense with category **Salary Advance**, select the employee, enter the amount, and choose the account it was paid from. Payroll totals paid Salary Advance entries for that employee and selected month.

**Payroll & Payslips** creates one salary record per employee and month. Work Days, Present Days, LOP, and Payable Days are calculated from shift assignments and attendance: Present/Late count as one day, Half day as half a day, and LOP is scheduled work days less payable days. The selected month's paid Salary Advance is filled automatically. Enter and review wage and deduction amounts (Paid Wage, Basic Wages, Gross Salary, PF, and PT) before saving. Total deductions are PF + PT + Advance; Net Salary is Gross Salary − Total. Payroll entries can be marked paid from a selected cash or bank account, and payslips can be printed or saved as PDF.

**Financial Reports** provides date/month-based financial reports and CSV export options.

### Reports and Audit Log

Reports provides date-range operational records, including attendance and other available workforce/stock items. Admins can open **Audit Log & Approvals** to review recorded changes and approval activity. The audit log only contains events captured after its migration was installed; it cannot recreate older activity.

### User Management and access

Admins can create, edit, and delete application accounts. Account creation includes a name, designation, email, role, temporary password, and page access. Roles include Admin, HR, Accountant, Store, Mechanical, Mine Mate, Foreman, Project Manager, Assistant Project Manager, and Director. Page access is assigned separately from role. Dashboard is available to all accounts; Audit Log and User Management remain Admin-only. Some actions also have role-based controls—for example, payroll/accounting entry is restricted to Admin and Accountant, and leave/overtime approval is restricted to Admin and Director.

The **Blocked login requests** section lets Admins review and unblock accounts. Three incorrect passwords cause a two-minute block; after that block expires, two more incorrect attempts require an Admin to unblock the account.

## How to use the app

1. Open the deployed site and sign in using an account created by an Admin.
2. Use the menu button to open the navigation sidebar. The Dashboard link is available across the app.
3. Ask an Admin to assign page access if a required page is missing or shows the restricted-access page.
4. Start the daily workflow by checking employee records, assigning the shift roster, and then reviewing Attendance.
5. Enter Mining Reports, leave, stock, accounting, and payroll records in their respective pages.
6. Use the Dashboard date selector, module filters, and CSV exports to review past records.
7. Sign out from the sidebar when finished, especially on a shared device.

## Data, access, and offline behavior

- Supabase Auth handles sign-in; database Row Level Security (RLS) policies enforce data access. Hiding a page in the interface is not the security boundary.
- The browser app uses a publishable/anon key. Never place a database password, Supabase `service_role` key, or other secret in frontend files.
- The app can queue some changes locally while offline and sync them after connectivity returns. Check the sync status before closing the page or moving to another device. Do not use offline queues as a backup.
- One account is intended to have one active device session. A previous device signs out when it detects that its session was replaced or reconnects and checks.
- Legacy records saved only in browser `localStorage` are not automatically imported into Supabase. Export and migrate them before relying on the database as the sole source of truth.
- Use test data until the live Supabase policies, backups, account permissions, and workflows have been verified. Protect employee identity, bank, medical, and payroll data.

## Supabase setup

Follow [database/supabase-setup.md](database/supabase-setup.md) for SQL migrations, initial Admin setup, Edge Functions, and deployment configuration. The project URL and browser-safe publishable key are in `assets/js/supabase-config.js`. The login security function and Admin account-management functions must be deployed to the same Supabase project used by the website.

## Run locally

From the repository root, start a static server:

```bash
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). Add the local origin to Supabase Auth redirect URLs and the `APP_ALLOWED_ORIGINS` Edge Function secret where required. The app still needs an internet connection to use Supabase.

## Deploy

### GitHub Pages

Push the repository to GitHub. In **Settings → Pages**, select **Deploy from a branch**, choose `main` and `/ (root)`. Keep the HTML pages, `assets/`, `database/`, and `supabase/` directories together. GitHub Pages serves `404.html` for unknown page paths. `netlify.toml` headers are not applied by GitHub Pages.

### Netlify

Import the repository or deploy the project folder. Use an empty build command and set the publish directory to `.`. `netlify.toml` contains hosting security headers; configure `APP_ALLOWED_ORIGINS` to include the exact deployed site origin.

## Project structure

```text
.
├── index.html                  # Dashboard
├── login.html                  # Sign-in
├── 404.html                    # Missing/restricted page
├── employee-records.html       # Employee form and employee actions
├── employees-data.html         # Searchable employee directory and CSV export
├── shift-dashboard.html        # Shift roster and overtime requests
├── attendance.html             # Daily attendance
├── monthly-attendance.html     # Monthly attendance table
├── leave.html                  # Leave requests and approvals
├── mining-report.html          # Shift mining report
├── samaan-issue.html           # Stock Management
├── ppe-issue-records.html      # PPE issue history
├── ppe-stock.html              # Stock and returns
├── reports.html                # Operational reports
├── accounting.html             # Accounts, income, and expenses
├── payroll.html                # Salary register and payslips
├── financial-reports.html      # Financial reports
├── admin-users.html            # Admin-only user and login-block management
├── audit-log.html              # Admin-only audit history and approvals
├── assets/css/                 # Stylesheets
├── assets/js/                  # Page logic, Supabase client/config
├── database/                   # Supabase schema and migrations
├── supabase/functions/         # Supabase Edge Functions
└── netlify.toml                # Netlify publish settings and headers
```

## Tests

Run the unit suite with:

```bash
npm test
```

The current mock-based test suite needs alignment with the app's live schema and RLS rules. A test run on 30 November 2026 executed 357 tests: 148 passed and 209 failed. This result is not a production-readiness certification; test mocks/fixtures and remaining app behavior need review before relying on the suite.
