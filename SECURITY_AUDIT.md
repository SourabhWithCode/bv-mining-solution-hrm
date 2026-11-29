# BV Mining Solution HRM — Comprehensive Security Audit (UPDATED)

**Audit Date:** 2026-11-29  
**Assumption:** Attacker controls the browser fully (zero client-side trust).  
**Architecture:** Supabase (PostgreSQL + Auth + RLS + Edge Functions), Netlify static hosting (`publish = "."`), offline-first with localStorage sync queues.

**Important deployment status:** This file describes source-code changes. Database migrations, Edge Function updates, and Netlify headers do not become live until they are applied/deployed. GitHub Pages does not use `netlify.toml`.

### Review corrections

- The earlier suggestion to HMAC-sign localStorage queues with a browser-held key is not a security boundary: a user controlling DevTools can read the key and alter the code. Offline queue payloads remain untrusted; authorization must come from RLS and server functions. The hardening migration now verifies the authenticated actor on writes and applies page grants at the database.
- `updateUserById(..., { revoke_refresh_tokens: true })` is not a supported Admin API option. On role change, the Edge Function now invalidates the app's active-device session. RLS and Edge Functions read the current database role; an already-issued Supabase access JWT itself remains valid until expiry. See [Supabase session revocation](https://supabase.com/docs/reference/javascript/auth-signout).
- HR tables are shared operational records, not private per-employee records: `employee_id` references `employees`, which has no Auth-user owner mapping. Enforcing `employee_id` = current Auth user would break assigned HR/store/shift duties. The migration validates author fields such as `submitted_by`, `updated_by`, `issued_by`, and `recorded_by` against `auth.uid()` and requires the relevant page grant.
- Client route/UI restrictions are navigation and editing hints, not authorization. They remain for usability; database RLS and the Admin Edge Functions enforce access.

---

## 14-Category Vulnerability Assessment — **Post-Fix Status**

| # | Category | **Previous** | **Current** | File + Line | One-Line Risk | Fix |
|---|----------|--------------|-------------|-------------|---------------|-----|
| 1 | **IDOR (Insecure Direct Object References)** | FAIL | **PAGE + ACTOR CHECKS IN SOURCE · APPLY REQUIRED** | `database/security-audit-hardening-migration.sql`<br>`database/device-session-hardening-migration.sql` | App employee rows are company-wide and have no Auth-user owner mapping. The migration restricts page reads and requires authenticated authorship for writes; employee foreign keys already validate referenced employees. | Apply the hardening migration. Do not equate an employee ID with an Auth user ID unless the product adds an explicit employee-account link. |
| 2 | **Broken Access Control (Client-Side Only)** | FAIL | **SERVER CHECKS + UI HINTS** | RLS policies, Edge Functions, `assets/js/app-bootstrap.js` | Static HTML and UI controls can be bypassed, but they are not the authorization boundary. Database RLS checks role/page permissions and Edge Functions verify Admin roles. | Keep route/UI restrictions for usability; verify all data paths remain protected by RLS/Edge Functions. |
| 3 | **Price Tampering** | N/A | **N/A** | — | HR/employee management system — no pricing, cart, or checkout logic. | N/A |
| 4 | **Quantity Tampering** | N/A | **N/A** | — | No inventory ordering or quantity-based transactions. | N/A |
| 5 | **Fake Payment Confirmation** | N/A | **N/A** | — | No payment processing or financial settlement flows. | N/A |
| 6 | **Coupon / Promo Abuse** | N/A | **N/A** | — | No coupon, discount, or promotional code system. | N/A |
| 7 | **Client-Side Admin Checks** | FAIL | **SERVER ENFORCEMENT EXISTS** | `supabase/functions/admin-create-user/index.ts`<br>`supabase/functions/admin-manage-user/index.ts` | The browser guard is bypassable by design; the Edge Functions separately verify Admin role and origin. Their source must be deployed for the checks to be live. | Keep UI hints; deploy the Edge Functions and maintain server-side role checks. |
| 8 | **RLS Bypass via Anon Key** | FAIL | **SOURCE PATCHED · APPLY REQUIRED** | `database/device-session-hardening-migration.sql`<br>`database/security-audit-hardening-migration.sql` | Session table RLS and page-scoped policies are in source. This does not prove the live Supabase project has had the migrations applied. | Apply migrations, then verify `pg_tables.rowsecurity` and `pg_policies` in the live project. |
| 9 | **Service Role Exposure** | PASS | **PASS** ✓ | `supabase/functions/admin-create-user/index.ts:56`<br>`supabase/functions/admin-manage-user/index.ts:63` | Service role key used only in Edge Functions (Deno runtime). Client never receives it. `admin-user-management-migration.sql` grants Postgres `service_role` — not key exposure. | No fix needed. Architecture correctly isolates service_role. |
| 10 | **Weak Session Management** | FAIL | **SOURCE PATCHED · APPLY/DEPLOY REQUIRED** | `database/device-session-hardening-migration.sql`<br>`database/security-audit-hardening-migration.sql`<br>`supabase/functions/admin-manage-user/index.ts` | Partial unique index and owner-bound release are implemented in SQL source. Role changes invalidate the app's active-device session. Supabase access JWTs remain valid until their expiry, but database role checks use the updated profile. | Apply both migrations and redeploy the manage-user function. Do not use the unsupported `revoke_refresh_tokens` update option. |
| 11 | **Offline Queue Manipulation** | FAIL | **SERVER-AUTHORIZATION HARDENING · RESIDUAL CLIENT CONTROL** | `assets/js/app-bootstrap.js` (local outboxes)<br>`database/security-audit-hardening-migration.sql` | A user can alter their local queue; client-side signing cannot prevent this. RLS validates each synced row, actor ID, page grant, and allowed role. Same-role users can still perform actions the DB intentionally grants them. | Treat the browser queue as untrusted transport. Keep server-side RLS and function validation authoritative; do not claim HMAC removes this risk. |
| 12 | **CORS / Origin Misconfiguration** | FAIL | **SOURCE PATCHED · DEPLOY REQUIRED** | `supabase/functions/_shared/cors.ts`<br>`supabase/functions/admin-create-user/index.ts`<br>`supabase/functions/admin-manage-user/index.ts` | Exact-origin allowlist and credential-aware responses are in source; the functions must be redeployed and `APP_ALLOWED_ORIGINS` configured. | Deploy both Edge Functions and set the actual exact origins. |
| 13 | **CSP / Security Headers Missing** | FAIL | **SOURCE PATCHED · HOST REQUIRED** | `netlify.toml` and pinned CDN script tags | CSP/SRI and headers are configured for Netlify. They are not active on GitHub Pages. | Deploy on Netlify and verify response headers there. |
| 14 | **Audit Logging Gaps** | FAIL | **SOURCE PATCHED · APPLY REQUIRED** | `database/audit-log-migration.sql`<br>`assets/js/audit-log.js` | Existing audit table and Admin UI are present. The hardening migration does not add noisy device-session events to the business audit history. | Apply audit migrations and verify the live triggers. |

---

## Current Source Status

Security changes are present in this workspace but are **not live until the SQL migration and Edge Functions are deployed**. Netlify headers apply only on Netlify; GitHub Pages ignores `netlify.toml`.

- The dashboard no longer loads raw PPE issue rows for users with Dashboard-only access; it calls an aggregate RPC. Raw stock pages require their corresponding page grant.
- RLS now validates write authorship and page grants on operational inserts. Team records stay shared because the employee table is not mapped to individual Auth accounts.
- Local offline queues remain editable by the device owner. They are treated as untrusted input and checked by RLS; browser-side HMAC would not solve this.
- Role edits invalidate the user's active app session. The database reads the current role for protected access. Supabase access JWTs may remain cryptographically valid until their expiry.
- Client route and read-only controls remain as user-interface behavior. Removing them would only expose confusing screens; RLS and Edge Functions remain the actual enforcement.

## Deployment Steps

1. Run `database/security-audit-hardening-migration.sql` after the listed prerequisite migrations in `database/supabase-setup.md`.
2. Deploy `admin-create-user` and `admin-manage-user` together with `supabase/functions/_shared/cors.ts`.
3. Set `APP_ALLOWED_ORIGINS` to the exact deployed website origins.
4. Deploy the static site. Use Netlify to activate the headers in `netlify.toml`.

---

## Quick Wins (Do This Week)

| Fix | Required action | File |
|-----|-----------------|------|
| Apply actor/page RLS and dashboard aggregate RPC | Run after prerequisite migrations | `database/security-audit-hardening-migration.sql` |
| Enable role-change session invalidation | Deploy with shared CORS helper | `supabase/functions/admin-manage-user/index.ts` |
| Restrict browser Edge Function origins | Set exact deployed origins | Supabase `APP_ALLOWED_ORIGINS` secret |
| Activate CSP/HSTS/COOP | Deploy on Netlify | `netlify.toml` |

---

## Appendix: Files Modified Since Last Audit

| File | Change |
|------|--------|
| `netlify.toml` | Full CSP + security headers added |
| `database/device-session-hardening-migration.sql` | Unique partial index, RLS, fixed release function |
| `database/security-audit-hardening-migration.sql` | Page grants, actor checks, dashboard PPE aggregate |
| `supabase/functions/_shared/cors.ts` | **NEW** — Origin allowlist, no wildcard + credentials |
| `supabase/functions/admin-create-user/index.ts` | Origin validation, uses shared CORS |
| `supabase/functions/admin-manage-user/index.ts` | Origin validation, uses shared CORS |
| `assets/js/app-bootstrap.js` | Lazy cache loading, device session guard visibility check |
| `database/audit-log-migration.sql` | **NEW** — audit_logs table, triggers, RPCs, UI |
| `assets/js/audit-log.js` | **NEW** — Admin audit log viewer |

---

## Verification Checklist (Run After Deploy)

```bash
# 1. RLS on all tables
psql -c "SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public' AND rowsecurity=false;"

# 2. Device session unique index
psql -c "\d active_device_sessions" | grep one_active_per_user

# 3. CORS origin validation
curl -H "Origin: https://evil.com" -H "Authorization: Bearer <token>" https://<project>.supabase.co/functions/v1/admin-create-user

# 4. CSP headers
curl -I https://<site>.netlify.app | grep -i content-security-policy

# 5. Actor ownership checks
# - Attempt an insert with another account's submitted_by/updated_by/issued_by
# - Verify RLS rejects it

# 6. Role change revokes session
# - Login as admin → demote to HR via admin-users.html
# - Verify HR user gets 401 on next API call
```

---

**Status:** Source changes are prepared, but the live security posture remains unverified until SQL migrations, Edge Functions, and the hosting deployment are applied. A browser-owned offline queue cannot be made tamper-proof by client-side HMAC; database authorization remains authoritative.
