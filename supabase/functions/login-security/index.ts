import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";

const respond = (req: Request, body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
const apiKey = (legacyName: string, mapName: string): string | null => {
  const legacy = Deno.env.get(legacyName);
  if (legacy) return legacy;
  try {
    const parsed = JSON.parse(Deno.env.get(mapName) || "{}");
    const value = parsed.default ?? Object.values(parsed)[0];
    return typeof value === "string" ? value : null;
  } catch { return null; }
};

Deno.serve(async (req) => {
  if (!isAllowedOrigin(req.headers.get("Origin"))) return respond(req, { error: "Origin is not allowed." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== "POST") return respond(req, { error: "Use POST." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const publicKey = apiKey("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEYS");
  const secretKey = apiKey("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS");
  if (!url || !publicKey || !secretKey) return respond(req, { error: "Login security function is not configured." }, 500);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return respond(req, { error: "Request body must be valid JSON." }, 400); }
  const action = typeof body.action === "string" ? body.action : "";
  const adminDb = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

  if (action === "signIn") {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !email.includes("@") || !password || password.length > 128) return respond(req, { error: "Enter a valid email and password." }, 400);

    const { data: lockData, error: lockError } = await adminDb.rpc("check_login_lockout", { p_email: email });
    if (lockError) return respond(req, { error: `Could not check login protection: ${lockError.message}` }, 500);
    if (lockData?.locked) {
      const seconds = lockData.admin_locked ? null : Math.max(1, Math.ceil((new Date(lockData.blocked_until).getTime() - Date.now()) / 1000));
      return respond(req, { error: lockData.admin_locked ? "This account is blocked. Contact an administrator." : `Too many incorrect attempts. Try again in ${Math.ceil((seconds || 1) / 60)} minute(s).`, blocked: true, adminLocked: !!lockData.admin_locked, retryAfterSeconds: seconds }, 429);
    }

    const authClient = createClient(url, publicKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await authClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      const { data: failure, error: failureError } = await adminDb.rpc("record_login_failure", { p_email: email });
      if (failureError) return respond(req, { error: `Could not record failed login securely: ${failureError.message}` }, 500);
      if (failure?.admin_locked) return respond(req, { error: "This account is blocked after repeated incorrect attempts. An administrator must unblock it.", blocked: true, adminLocked: true }, 429);
      if (failure?.blocked) {
        const seconds = Math.max(1, Math.ceil((new Date(failure.blocked_until).getTime() - Date.now()) / 1000));
        return respond(req, { error: "Three incorrect attempts. Sign-in is blocked for 2 minutes.", blocked: true, adminLocked: false, retryAfterSeconds: seconds }, 429);
      }
      return respond(req, { error: "Email or password is incorrect.", attemptsRemaining: failure?.failed_attempts === 2 ? 1 : 3 - Number(failure?.failed_attempts || 0) }, 401);
    }
    const { error: clearError } = await adminDb.rpc("clear_login_lockout", { p_email: email });
    if (clearError) return respond(req, { error: "Could not clear previous login attempts. Contact the administrator." }, 500);
    return respond(req, { session: data.session, user: data.user });
  }

  if (!['listBlocked', 'unblock'].includes(action)) return respond(req, { error: "Unknown action." }, 400);
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return respond(req, { error: "Sign in as an administrator first." }, 401);
  const caller = createClient(url, publicKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userError } = await caller.auth.getUser(token);
  if (userError || !userData.user) return respond(req, { error: "Your session is invalid. Sign in again." }, 401);
  const { data: profile, error: profileError } = await adminDb.from("user_profiles").select("role").eq("id", userData.user.id).maybeSingle();
  if (profileError || profile?.role !== "admin") return respond(req, { error: "Only administrators can manage login blocks." }, 403);

  if (action === "listBlocked") {
    const fields = "email,failed_attempts,temporary_lock_count,blocked_until,admin_locked,updated_at";
    const [adminLocked, temporaryLocked] = await Promise.all([
      adminDb.from("login_lockouts").select(fields).eq("admin_locked", true),
      adminDb.from("login_lockouts").select(fields).eq("admin_locked", false).gt("blocked_until", new Date().toISOString()),
    ]);
    if (adminLocked.error || temporaryLocked.error) return respond(req, { error: `Could not load login blocks: ${adminLocked.error?.message || temporaryLocked.error?.message}` }, 500);
    const lockouts = [...(adminLocked.data || []), ...(temporaryLocked.data || [])].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return respond(req, { lockouts });
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254) return respond(req, { error: "A valid email is required." }, 400);
  const { error } = await adminDb.from("login_lockouts").delete().eq("email", email);
  if (error) return respond(req, { error: `Could not unblock account: ${error.message}` }, 500);
  return respond(req, { unblocked: true, email });
});
