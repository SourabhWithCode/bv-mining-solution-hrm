# BV Mining Solution HRM — Comprehensive Security Audit (UPDATED)

**Audit Date:** 2026-11-29  
**Assumption:** Attacker controls the browser fully (zero client-side trust).  
**Architecture:** Supabase (PostgreSQL + Auth + RLS + Edge Functions), Netlify static hosting (`publish = "."`), offline-first with localStorage sync queues.

---

## 14-Category Vulnerability Assessment — **Post-Fix Status**

| # | Category | **Previous** | **Current** | File + Line | One-Line Risk | Fix |
|---|----------|--------------|-------------|-------------|---------------|-----|
| 1 | **IDOR (Insecure Direct Object References)** | FAIL | **PARTIAL FIX** | `database/supabase-schema.sql` (check for ownership joins)<br>`database/device-session-hardening-migration.sql:28-39` ✓ | RLS on `active_device_sessions` now uses ownership join ✓. Other tables (`employees`, `attendance`, `shift_assignments`, `leave_requests`, `ppe_items`, `ppe_issues`, `ppe_stock_movements`, `overtime_entries`) need verification for `EXISTS (SELECT ... user_id = auth.uid())` joins on cross-table refs. | Verify every RLS policy that references another table uses ownership join. Example: `attendance` policy should join `employees` on `employee_id` → `user_id = auth.uid()`. |
| 2 | **Broken Access Control (Client-Side Only)** | FAIL | **PARTIAL FIX** | `assets/js/app-bootstrap.js:263-291` (boot redirect)<br>`assets/js/app-bootstrap.js:292-306` (applyRoleRestrictions) | Client-side admin redirect + UI disabling still exist. Attacker can bypass via console. **Edge Functions correctly enforce admin check** (server-side) ✓. | Remove `applyRoleRestrictions()` and client-side admin redirect. Let 403 from Edge Function / RLS handle it. Keep only `hasPageAccess` for UI hints. |
| 3 | **Price Tampering** | N/A | **N/A** | — | HR/employee management system — no pricing, cart, or checkout logic. | N/A |
| 4 | **Quantity Tampering** | N/A | **N/A** | — | No inventory ordering or quantity-based transactions. | N/A |
| 5 | **Fake Payment Confirmation** | N/A | **N/A** | — | No payment processing or financial settlement flows. | N/A |
| 6 | **Coupon / Promo Abuse** | N/A | **N/A** | — | No coupon, discount, or promotional code system. | N/A |
| 7 | **Client-Side Admin Checks** | FAIL | **PARTIAL FIX** | `assets/js/app-bootstrap.js:277-278` (redirect)<br>`assets/js/app-bootstrap.js:292-306` (applyRoleRestrictions)<br>`assets/js/admin-users.js:156-188, 190-217` (forms submit to Edge Functions) | Duplicate of #2. Edge Functions now have **origin validation** (`isAllowedOrigin`) ✓ and **admin role verification** ✓. Client-side guard remains but is now defense-in-depth only. | Remove client-side admin gate (`applyRoleRestrictions`, lines 292-306). Keep `hasPageAccess` for conditional rendering only. |
| 8 | **RLS Bypass via Anon Key** | FAIL | **FIXED** ✓ | `database/device-session-hardening-migration.sql:20-42` ✓<br>`netlify.toml:4-15` (headers) ✓ | `active_device_sessions` now has RLS enabled + ownership policy ✓. Anon key revoked from table ✓. Netlify CSP + security headers deployed ✓. | **DONE.** Verify all other tables have RLS enabled (run `SELECT * FROM pg_tables WHERE schemaname='public' AND rowsecurity=false;`). |
| 9 | **Service Role Exposure** | PASS | **PASS** ✓ | `supabase/functions/admin-create-user/index.ts:56`<br>`supabase/functions/admin-manage-user/index.ts:63` | Service role key used only in Edge Functions (Deno runtime). Client never receives it. `admin-user-management-migration.sql` grants Postgres `service_role` — not key exposure. | No fix needed. Architecture correctly isolates service_role. |
| 10 | **Weak Session Management** | FAIL | **MAJOR FIX** ✓ | `database/device-session-hardening-migration.sql:20-22` (unique partial index) ✓<br>`database/device-session-hardening-migration.sql:83-95` (release fix) ✓<br>`assets/js/app-bootstrap.js:62-73` (verify guard) | **TOCTOU FIXED**: Unique partial index `active_device_sessions_one_active_per_user` enforces single active session atomically ✓.<br>**Release vuln FIXED**: `release_active_device_session` now checks `s.user_id = auth.uid()` ✓.<br>**Remaining**: No refresh token revocation on role change (Edge Function doesn't call `revoke_refresh_tokens: true`). | **Add `revoke_refresh_tokens: true`** in `admin-manage-user/index.ts` when updating role. Shorten access token TTL in Supabase dashboard (15 min). |
| 11 | **Offline Queue Manipulation** | FAIL | **UNFIXED** | `assets/js/app-bootstrap.js:18-26` (outbox keys)<br>`assets/js/app-bootstrap.js:38-41` (rememberStorageChange)<br>`assets/js/app-bootstrap.js:126-158` (retryPending)<br>`assets/js/app-bootstrap.js:165-168` (queueDatabaseWrite) | localStorage queues (`hr-offline-outbox-v1`, `hr-offline-mining-reports-v1`, `hr-offline-database-ops-v1`) have **no integrity verification**. Attacker can inject/modify/reorder operations. No HMAC, no sequence numbers, no server-side verification. | **Sign each queued operation** with HMAC using key derived from access token. On sync, verify HMAC in Edge Function before applying. Add operation sequence numbers + server-side idempotency keys. Reject items older than N hours. |
| 12 | **CORS / Origin Misconfiguration** | FAIL | **FIXED** ✓ | `supabase/functions/_shared/cors.ts:1-33` ✓<br>`supabase/functions/admin-create-user/index.ts:22-24` ✓<br>`supabase/functions/admin-manage-user/index.ts:22-24` ✓ | **Origin validation added**: `isAllowedOrigin()` checks against allowlist (GitHub Pages, localhost) ✓. **No wildcard + credentials** ✓. `Vary: Origin` header present ✓. | **DONE.** Ensure `APP_ALLOWED_ORIGINS` env var is set in Supabase for production domain. |
| 13 | **CSP / Security Headers Missing** | FAIL | **FIXED** ✓ | `netlify.toml:4-15` ✓ | Full CSP + HSTS + COOP + CORP + X-Frame-Options + Permissions-Policy deployed ✓. CDN script integrity hashes present ✓. | **DONE.** Monitor CSP violations in browser console. |
| 14 | **Audit Logging Gaps** | FAIL | **FIXED** ✓ | `database/audit-log-migration.sql:1-209` ✓<br>`assets/js/audit-log.js:1-168` ✓ | `audit_logs` table + triggers on 10 sensitive tables ✓. Admin-only RLS ✓. `clear_audit_history()` RPC with audit trail ✓. UI page for viewing/exporting ✓. Edge Functions send `x-audit-actor-id` header ✓. | **DONE.** Consider adding `device_sessions` to trigger list. |

---

## Summary Table (Severity Order) — **Current State**

| Severity | Issues | Status |
|----------|--------|--------|
| **CRITICAL** | None | ✓ Resolved |
| **HIGH** | #11 Offline Queue Manipulation | ❌ **Unfixed** |
| **MEDIUM** | #1 IDOR (ownership joins on other tables)<br>#2/#7 Client-Side Admin Checks (defense-in-depth removal)<br>#10 Refresh token revocation on role change | ⚠️ **Partial** |
| **LOW** | — | — |
| **FIXED** | #8 RLS on device_sessions, #12 CORS, #13 CSP/Headers, #14 Audit Logging | ✅ **Done** |
| **N/A** | #3-6 (E-commerce) | N/A |

---

## Top 3 Fixes to Ship **Right Now**

### 1. Offline Queue Integrity — HMAC Signing (HIGH)
**Why:** Attacker with browser control can inject arbitrary database operations, reorder/replay/delete queue items. No server-side verification exists.
**Files:** `assets/js/app-bootstrap.js:38-41, 126-158, 165-168`
**Fix:**
```javascript
// In app-bootstrap.js — add HMAC signing
const QUEUE_HMAC_KEY = 'hmac-key'; // Derive from user's access token (rotate on login)

async function signQueueItem(item) {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(await getHmacKey()); // Implement: derive from access token
  const key = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const payload = JSON.stringify({ ...item, signedAt: Date.now() });
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return { ...item, payload, signature: btoa(String.fromCharCode(...new Uint8Array(signature))) };
}

async function verifyQueueItem(item) {
  // Recreate expected signature, compare with item.signature
  // Reject if mismatch or older than 24h
}

// In rememberStorageChange, queueMiningReport, queueDatabaseWrite:
// const signed = await signQueueItem(job); writeOutbox(signed);

// In retryPending -> syncDatabaseOperation:
// if (!await verifyQueueItem(job)) throw new Error('Queue item tampered');
```
**Deploy:** Add to `app-bootstrap.js` → test offline → online sync → verify tampered items rejected.

---

### 2. Refresh Token Revocation on Role Change (MEDIUM)
**Why:** When admin demotes user (admin → hr), existing session retains admin privileges until access token expires (default 1hr). No `revoke_refresh_tokens` call.
**Files:** `supabase/functions/admin-manage-user/index.ts:98-114`
**Fix:**
```typescript
// In admin-manage-user/index.ts, after profile update (line 110):
const { error: revokeError } = await admin.auth.admin.updateUserById(userId, {
  user_metadata: nextMetadata,
  revoke_refresh_tokens: true  // ADD THIS
});
if (revokeError) return respond({ error: revokeError.message }, 400);
```
**Deploy:** Edit Edge Function → deploy → test: demote admin → verify they're logged out on next request.

---

### 3. Remove Client-Side Admin Guards (MEDIUM)
**Why:** `applyRoleRestrictions()` and admin-page redirect in `app-bootstrap.js` are security theater. Attacker bypasses via console. Real protection = RLS + Edge Function checks (already working).
**Files:** `assets/js/app-bootstrap.js:277-278` (redirect), `assets/js/app-bootstrap.js:292-306` (applyRoleRestrictions)
**Fix:**
```javascript
// DELETE lines 277-278:
// const adminOnlyPage=['admin-users.html','audit-log.html'].includes(page);
// const pageDenied=adminOnlyPage?role!=='admin':role!=='admin'&&pageKey[page]&&pageAccess[pageKey[page]]!==true;
// if(pageDenied){hideLoading();location.replace('404.html?reason=restricted');return false}

// DELETE lines 292-306 entirely (applyRoleRestrictions function)

// KEEP: hasPageAccess getter (line 375) for conditional UI rendering only
```
**Deploy:** Remove → test: non-admin cannot access admin Edge Functions (403), UI shows/hides correctly via `hasPageAccess`.

---

## Quick Wins (Do This Week)

| Fix | Effort | File |
|-----|--------|------|
| Verify RLS ownership joins on all 10 tables | 30 min | Run `SELECT * FROM pg_policies WHERE schemaname='public';` check each policy |
| Add `device_sessions` to audit trigger list | 10 min | `database/audit-log-migration.sql:198-200` (add to array) |
| Set `APP_ALLOWED_ORIGINS` in Supabase dashboard | 5 min | Supabase Project → Settings → Edge Functions → Environment Variables |
| Shorten access token TTL to 15 min | 5 min | Supabase Dashboard → Auth → Settings → JWT expiry |
| Add `integrity` to all inline scripts (if any) | 15 min | Check HTML files for inline `<script>` |

---

## Appendix: Files Modified Since Last Audit

| File | Change |
|------|--------|
| `netlify.toml` | Full CSP + security headers added |
| `database/device-session-hardening-migration.sql` | Unique partial index, RLS, fixed release function |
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

# 5. Offline queue HMAC test
# - Open DevTools → Application → LocalStorage → hr-offline-outbox-v1
# - Modify a queue item payload
# - Go online → verify sync fails with "Queue item tampered"

# 6. Role change revokes session
# - Login as admin → demote to HR via admin-users.html
# - Verify HR user gets 401 on next API call
```

---

**Bottom Line:** Major improvements deployed (CSP, CORS, Device Sessions, Audit Logs). **One HIGH remains:** Offline queue integrity. Fix that + refresh token revocation + remove client-side guards = production-ready security posture.