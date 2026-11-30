# Connect BV Mining Solution to Supabase

The web app uses Supabase Auth and the database. Apply the SQL before signing in; database access is enforced by the included Row Level Security policies.

## 1. Apply the database SQL

In the Supabase project, open **SQL Editor** and run the files in this order:

1. [supabase-schema.sql](supabase-schema.sql)
2. [supabase-app-updates.sql](supabase-app-updates.sql)
3. [admin-users-migration.sql](admin-users-migration.sql) to show names in the account list and header.
4. [admin-user-management-migration.sql](admin-user-management-migration.sql) to grant the server-only role the permissions needed to edit and delete accounts.
5. [supabase-attendance-delete-migration.sql](supabase-attendance-delete-migration.sql) on an existing project, so deleting auto-marked attendance stays deleted for that date.
6. [role-access-migration.sql](role-access-migration.sql) on an existing project, to add the new roles and map old Supervisor/Viewer accounts to Foreman/Accountant.
7. [admin-only-editing-migration.sql](admin-only-editing-migration.sql) on an existing project, to apply the current record-entry access and keep saved-record edits/deletions Admin-only.
8. [audit-log-migration.sql](audit-log-migration.sql) to create the Admin-only audit trail and its database triggers.
9. [employee-actions-migration.sql](employee-actions-migration.sql) to add employee warnings, status changes/history, and suspend/reactivate controls.
10. [overtime-approval-migration.sql](overtime-approval-migration.sql) to add overtime approval status and protect approvals with RLS.
11. [overtime-recorded-by-migration.sql](overtime-recorded-by-migration.sql) after [overtime-approval-migration.sql](overtime-approval-migration.sql), to add the authenticated submitter field for overtime requests and refresh the schema cache.
12. [mining-reports-migration.sql](mining-reports-migration.sql) to add Mine Mate/Foreman shift reports and aggregate blast totals for the Dashboard.
13. [user-page-access-migration.sql](user-page-access-migration.sql) to store individual page access separately from role and apply those grants to app pages and record entry.
14. [director-approval-migration.sql](director-approval-migration.sql) to add the Director role and allow Directors to approve or reject leave and overtime requests.
15. [owner-record-editing-migration.sql](owner-record-editing-migration.sql) to let users edit/delete their own Pending leave requests and edit their own Mining Reports for 24 hours.
16. [device-session-migration.sql](device-session-migration.sql) to allow one active device session per account and sign out an older device after the next session check.
17. [accounting-migration.sql](accounting-migration.sql) to add protected cash/bank accounts, income and expense transactions, payroll records, and audit history entries.
18. [device-session-hardening-migration.sql](device-session-hardening-migration.sql) on an existing project after the device-session migration, to enforce one active device per account and restrict session reads to the owning user.
19. [security-audit-hardening-migration.sql](security-audit-hardening-migration.sql) last, after the listed page-access, approval, accounting, audit, and device-session migrations. It enforces page grants on shared data, verifies actor IDs on writes, and adds the aggregate-only dashboard stock RPC.
20. [pending-accounting-no-account-migration.sql](pending-accounting-no-account-migration.sql) after [accounting-migration.sql](accounting-migration.sql), so pending income and expenses can be saved without selecting a cash/bank account.
21. [payroll-register-fields-migration.sql](payroll-register-fields-migration.sql) after [accounting-migration.sql](accounting-migration.sql), to add the detailed attendance and wage columns to existing payroll records.
22. [mining-report-manpower-fields-migration.sql](mining-report-manpower-fields-migration.sql) after [mining-reports-migration.sql](mining-reports-migration.sql), to add operator, manpower, and mechanic name fields and reload the Supabase schema cache.
23. [payroll-attendance-access-migration.sql](payroll-attendance-access-migration.sql) after [security-audit-hardening-migration.sql](security-audit-hardening-migration.sql), so users with Accounting page access can load the shift and attendance records needed for payroll day calculations.
24. [payroll-advance-migration.sql](payroll-advance-migration.sql) after [accounting-migration.sql](accounting-migration.sql), to link Salary Advance expenses to an employee for automatic payroll deduction.
25. [login-lockout-migration.sql](login-lockout-migration.sql) to create the server-only login lockout counter used by the login security function.
26. [accounting-page-access-migration.sql](accounting-page-access-migration.sql) after [accounting-migration.sql](accounting-migration.sql) and [user-page-access-migration.sql](user-page-access-migration.sql), so Accounting page reads follow Admin-assigned page access independently of job role.

If this is an older project with the earlier employee schema, run [supabase-employee-fields-migration.sql](supabase-employee-fields-migration.sql) before the app updates file.

The app updates file adds Rock Tools item categories, minimum stock thresholds for low-stock alerts, and shift overtime storage. The `public` schema must be available to the Data API. Keep **Data API** enabled. If the create-project form has **Automatically expose new tables**, it can remain off because the SQL grants the app access explicitly.

The audit trail begins when [audit-log-migration.sql](audit-log-migration.sql) is run; it cannot reconstruct changes made before that point. Sensitive employee fields are redacted from audit details. Run [employee-actions-migration.sql](employee-actions-migration.sql) after the audit migration to include warning and status history events in the audit log.

## 2. Create the first administrator

1. Open **Authentication → Users** and create the HR administrator account.
2. In SQL Editor, promote that user's email:

   ```sql
   update public.user_profiles
   set role = 'admin'
   where email = 'your-email@example.com';
   ```

New accounts are assigned one of: Admin, HR, Accountant, Store, Mechanical, Mine Mate, Foreman, Project Manager, Assistant Project Manager, or Director. Admins can separately select which app pages each non-admin account can open, regardless of role. Dashboard access is always available. Audit Log and User Management remain Admin-only. Page grants allow entry to the selected page. Users can edit or delete their own Pending leave requests; once approved or rejected, only Admins can manage them. The author of a Mining Report can edit it for 24 hours. Admins retain full record management access. Admin and Director can review and approve/reject all leave requests. Admin and Director can approve/reject overtime requests on the Dashboard. The Dashboard displays aggregate blast counts by shift for its selected date.

With the device-session migration installed, a successful sign-in claims that account's active device slot. Any other signed-in device checks the slot every 10 seconds and signs out when it is replaced; an offline device is signed out when it reconnects and verifies its session. This is browser-enforced session control, so an already-open client may remain active until its next check.

The security-audit hardening migration invalidates an account's active app session after its role changes. The database also checks current profile roles and page grants on protected requests, so frontend visibility controls are only interface behavior. Offline browser queues are not trusted as proof of authorization; every replayed change still passes the table's RLS policy. Do not add a client-side HMAC key for these queues because browser code and local storage are under the user's control.

The Accounting Dashboard, Payroll & Payslips, and Financial Reports pages share the Accounting page permission and are available to Admin, HR, Accountant, and Director when enabled. Admin and Accountant can add cash/bank accounts, income and expense records, prepare salary records, mark salaries paid, and remove entries; HR and Director can view financial records and print/download payslips. Enter reconciled opening balances and the date each balance applies from before relying on balance totals. Payroll rows are unique for each employee and salary month. The wage-register form records attendance and wage fields; Total is PF + PT + Advance, and Net Salary is Gross Salary − Total.

## 3. Enable admin-only account management

The **User management** link appears only for administrators. The page is also blocked for every other role. Deploy both account-management Edge Functions with JWT verification enabled:

- [admin-create-user/index.ts](../supabase/functions/admin-create-user/index.ts), function name `admin-create-user`, creates accounts and assigns an initial role.
- [admin-manage-user/index.ts](../supabase/functions/admin-manage-user/index.ts), function name `admin-manage-user`, edits a user's name, designation, and role, or deletes that Auth account. It prevents deleting/demoting the last administrator and prevents an administrator from deleting or demoting their own account.
- [login-security/index.ts](../supabase/functions/login-security/index.ts), function name `login-security`, validates sign-in attempts, applies temporary/permanent lockouts, and lets Admins view and unblock accounts. Deploy it with JWT verification disabled (the function checks passwords through Supabase Auth and manually verifies Admin sessions for management actions). The supplied [config.toml](../supabase/config.toml) sets this for CLI deployment.

Deploy them from the Supabase Dashboard's **Edge Functions** editor or with the Supabase CLI. Both functions verify the signed-in caller's admin role before using Supabase Auth's server-only admin API. They rely on Supabase's server-side project secrets; never copy a secret/service-role key into the website. Deploy the current versions of both functions to enable saving individual page access when creating or editing accounts.

Set the Edge Function secret `APP_ALLOWED_ORIGINS` to a comma-separated list of exact website origins (scheme + host, no path), for example `https://sourabhwithcode.github.io,https://YOUR-NETLIFY-SITE.netlify.app,http://localhost:8000`. Include each real production/custom domain and any local development origin you use. The code has GitHub Pages and localhost defaults when the secret is unset. CORS is an origin boundary, not a replacement for the functions' authentication and Admin role checks.

After deploying all three functions, redeploy the static website. Deploy the updated function files again whenever you add or rename an access role. Account changes are also recorded in the audit trail. Admins can create accounts and set their temporary password (6–12 characters), edit user profiles and roles, or delete accounts from **User management**. Login email is shown read-only in the edit form; change it through Supabase Auth if needed. Login protection blocks three incorrect passwords for two minutes; after that expires, two further incorrect attempts block the account until an Admin unblocks it in **Blocked login requests**.

## 4. Project connection settings

`assets/js/supabase-config.js` contains the project URL and browser-safe `anon`/publishable key. These are intended to be visible in a static website. Never put a database password, `service_role`, or secret key in this file.

## 5. Deploy

Deploy the entire project folder, keeping `assets/` and `database/` intact. Set the host publish directory to the project root. The first page is `index.html`; signed-out users are directed to `login.html`.

`netlify.toml` applies CSP, HSTS, COOP, and related security headers when deployed on Netlify. GitHub Pages does not read `netlify.toml`, so those response headers only take effect after a Netlify deploy. The Supabase browser bundle is pinned with a matching SRI hash; update the version, integrity attribute, and CSP hash together when upgrading it. Inline page bootstrap scripts are CSP-hashed in `netlify.toml`; refresh those hashes if any inline script changes.

## Existing browser data

Previously saved `localStorage` data is not automatically imported into the new Supabase project. Export and migrate existing records before treating Supabase as the source of truth. The app shows an on-screen warning if a database write fails.
