// @ts-nocheck
// Passwordless OTP login for provisioned EMS staff. DPR requests use the
// existing approved WhatsApp authentication template; other EMS callers may
// continue using SMS. The endpoint deliberately
// returns a generic request response so account existence cannot be enumerated.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const OTP_TTL_MINUTES = 5;
const SESSION_TTL_HOURS = 12;
const MAX_ATTEMPTS = 5;
const GENERIC_REQUEST_MESSAGE = "If this is an active EMS staff account with a registered mobile, a verification code has been sent.";
const DEFAULT_WHATSAPP_OTP_CONTENT_SID = "HXda3ab60da25d7327f72999393ce36652";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

function env(name: string) {
  return String(Deno.env.get(name) || "").trim();
}

function otpSecret() {
  return env("EMS_LOGIN_OTP_SECRET") || env("EMS_JWT_SECRET");
}

function randomDigits(length = 6) {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => String(value % 10)).join("");
}

function randomToken(bytes = 32) {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return Array.from(data, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(value: string) {
  const clean = String(value || "").trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(clean) || clean.length % 2) return new Uint8Array();
  return Uint8Array.from(clean.match(/../g) || [], (part) => parseInt(part, 16));
}

function bytesToHex(value: ArrayBuffer | Uint8Array) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function passwordDigest(password: string, saltHex: string, iterations: number) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return bytesToHex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: hexToBytes(saltHex), iterations }, key, 256));
}

function timingSafeTextEqual(left: string, right: string) {
  const a = new TextEncoder().encode(String(left));
  const b = new TextEncoder().encode(String(right));
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) diff |= (a[i % Math.max(a.length, 1)] || 0) ^ (b[i % Math.max(b.length, 1)] || 0);
  return diff === 0;
}

async function createLocalSession(req: Request, admin: any, user: any, method: string) {
  const sessionToken = randomToken();
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60_000).toISOString();
  const { error } = await admin.from("app_user_sessions").insert({
    app_user_id: user.id, session_token: sessionToken, expires_at: expiresAt, last_seen_at: now,
    ip_address: requestIp(req) || null, user_agent: String(req.headers.get("user-agent") || "").slice(0, 500) || null
  });
  if (error) throw error;
  await admin.from("app_users").update({ last_login_at: now, failed_login_attempts: 0 }).eq("id", user.id);
  return { ok: true, session_token: sessionToken, app_user_id: user.id, auth_user_id: user.auth_user_id, display_name: user.display_name, email: user.email, expires_at: expiresAt, method };
}

async function passwordLogin(req: Request, admin: any, body: any) {
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  if (!["prudhvi@varadanexus.com", "admin@varadanexus.com"].includes(email) || !password) return json({ error: "Invalid email or password." }, 401);
  const { data: user } = await admin.from("app_users").select("id,auth_user_id,display_name,email,status,is_locked,deleted_at").ilike("email", email).maybeSingle();
  if (!user || user.deleted_at || user.status !== "active" || user.is_locked) return json({ error: "Invalid email or password." }, 401);
  const { data: credential } = await admin.from("international_healthcare_dpr_credentials").select("password_salt,password_hash,password_iterations,failed_attempts,locked_until,must_change_password").eq("user_id", user.id).maybeSingle();
  if (!credential || (credential.locked_until && new Date(credential.locked_until).getTime() > Date.now())) return json({ error: "This login is temporarily locked. Use WhatsApp OTP or try later." }, 429);
  const digest = await passwordDigest(password, credential.password_salt, Number(credential.password_iterations || 310000));
  if (!timingSafeTextEqual(digest, credential.password_hash)) {
    const failed = Number(credential.failed_attempts || 0) + 1;
    await admin.from("international_healthcare_dpr_credentials").update({ failed_attempts: failed >= 5 ? 0 : failed, locked_until: failed >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null, updated_at: new Date().toISOString() }).eq("user_id", user.id);
    return json({ error: "Invalid email or password." }, 401);
  }
  await admin.from("international_healthcare_dpr_credentials").update({ failed_attempts: 0, locked_until: null, updated_at: new Date().toISOString() }).eq("user_id", user.id);
  return json({ ...(await createLocalSession(req, admin, user, "dpr_password")), must_change_password: Boolean(credential.must_change_password) });
}

async function changeDprPassword(req: Request, admin: any, body: any) {
  const token = String(body?.session_token || "").trim();
  const password = String(body?.new_password || "");
  if (password.length < 8 || !/[a-z]/.test(password) || !/\d/.test(password)) return json({ error: "Use at least 8 characters with a lowercase letter and a number." }, 400);
  const { data } = await admin.rpc("ems_local_validate_session", { p_session_token: token });
  const session = Array.isArray(data) ? data[0] : data;
  if (!session?.app_user_id || !["prudhvi@varadanexus.com", "admin@varadanexus.com"].includes(String(session.email || "").toLowerCase())) return json({ error: "Invalid or expired session." }, 401);
  const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const iterations = 310000;
  const hash = await passwordDigest(password, salt, iterations);
  const { error } = await admin.from("international_healthcare_dpr_credentials").upsert({ user_id: session.app_user_id, password_salt: salt, password_hash: hash, password_iterations: iterations, must_change_password: false, password_changed_at: new Date().toISOString(), failed_attempts: 0, locked_until: null, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw error;
  return json({ ok: true });
}

function normalizeIndianPhone(value: unknown) {
  const raw = String(value || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (raw.startsWith("+") && digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return "";
}

function requestIp(req: Request) {
  return String(req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "")
    .split(",")[0]
    .trim();
}

function validAppHash(value: unknown) {
  const hash = String(value || "").trim();
  return /^[A-Za-z0-9+/_-]{11}$/.test(hash) ? hash : "";
}

async function sendSms(phone: string, otp: string, appHash: string, platform: string) {
  const accountSid = env("TWILIO_ACCOUNT_SID");
  const authToken = env("TWILIO_AUTH_TOKEN");
  const messagingServiceSid = env("TWILIO_SMS_MESSAGING_SERVICE_SID") || env("TWILIO_MESSAGING_SERVICE_SID");
  const from = env("TWILIO_SMS_FROM");
  if (!accountSid || !authToken || (!messagingServiceSid && !from)) {
    throw new Error("SMS delivery is not configured");
  }

  const configuredHash = validAppHash(env("ANDROID_SMS_RETRIEVER_HASH"));
  const nativeHash = configuredHash || appHash;
  let message = `<#> Varada Nexus EMS code: ${otp}. Expires in ${OTP_TTL_MINUTES} minutes.`;
  if (platform === "native" && nativeHash) message += `\n${nativeHash}`;
  else message += `\n@www.varadanexus.com #${otp}`;

  const params = new URLSearchParams({ To: phone, Body: message });
  if (messagingServiceSid) params.set("MessagingServiceSid", messagingServiceSid);
  else params.set("From", from);

  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      "Authorization": `Basic ${btoa(`${accountSid}:${authToken}`)}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: params
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.message || "SMS delivery failed");
  return payload?.sid || null;
}

async function sendWhatsAppOtp(phone: string, otp: string) {
  const accountSid = env("TWILIO_ACCOUNT_SID");
  const authToken = env("TWILIO_AUTH_TOKEN");
  const messagingServiceSid = env("TWILIO_MESSAGING_SERVICE_SID");
  const from = env("TWILIO_WHATSAPP_FROM");
  const contentSid = env("EMS_LOGIN_OTP_WHATSAPP_CONTENT_SID") || env("ONBOARDING_OTP_CONTENT_SID") || env("MEETING_TWILIO_OTP_CONTENT_SID") || DEFAULT_WHATSAPP_OTP_CONTENT_SID;
  if (!accountSid || !authToken || (!messagingServiceSid && !from) || !contentSid) {
    throw new Error("WhatsApp OTP delivery is not configured");
  }
  const params = new URLSearchParams({
    To: `whatsapp:${phone}`,
    ContentSid: contentSid,
    ContentVariables: JSON.stringify({ "1": otp })
  });
  if (messagingServiceSid) params.set("MessagingServiceSid", messagingServiceSid);
  else params.set("From", from.startsWith("whatsapp:") ? from : `whatsapp:${from}`);
  const callback = env("TWILIO_STATUS_CALLBACK_URL");
  if (callback) params.set("StatusCallback", callback);
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      "Authorization": `Basic ${btoa(`${accountSid}:${authToken}`)}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: params
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.message || "WhatsApp OTP delivery failed");
  return payload?.sid || null;
}

async function requestOtp(req: Request, admin: any, body: any) {
  const identifier = String(body?.identifier || "").trim().slice(0, 254);
  if (!identifier) return json({ ok: true, message: GENERIC_REQUEST_MESSAGE, request_id: crypto.randomUUID() });

  const ipHash = await sha256(`${requestIp(req)}:${otpSecret()}`);
  const { data, error } = await admin.rpc("resolve_ems_otp_login_user", { p_identifier: identifier });
  if (error) throw error;
  const user = Array.isArray(data) ? data[0] : data;
  if (!user?.app_user_id) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return json({ ok: true, message: GENERIC_REQUEST_MESSAGE, request_id: crypto.randomUUID() });
  }

  const phone = normalizeIndianPhone(user.phone);
  if (!phone) return json({ ok: true, message: GENERIC_REQUEST_MESSAGE, request_id: crypto.randomUUID() });

  const sinceMinute = new Date(Date.now() - 60_000).toISOString();
  const sinceHour = new Date(Date.now() - 60 * 60_000).toISOString();
  const [{ count: recentUser }, { count: hourlyUser }, { count: hourlyIp }] = await Promise.all([
    admin.from("ems_login_otp_challenges").select("id", { count: "exact", head: true }).eq("app_user_id", user.app_user_id).gte("created_at", sinceMinute),
    admin.from("ems_login_otp_challenges").select("id", { count: "exact", head: true }).eq("app_user_id", user.app_user_id).gte("created_at", sinceHour),
    admin.from("ems_login_otp_challenges").select("id", { count: "exact", head: true }).eq("client_ip_hash", ipHash).gte("created_at", sinceHour)
  ]);
  if ((recentUser || 0) > 0) return json({ error: "Please wait 60 seconds before requesting another code." }, 429);
  if ((hourlyUser || 0) >= 5 || (hourlyIp || 0) >= 15) return json({ error: "OTP request limit reached. Try again later." }, 429);

  const id = crypto.randomUUID();
  const otp = randomDigits();
  const secret = otpSecret();
  if (!secret) return json({ error: "OTP service is not configured" }, 503);
  const codeHash = await sha256(`${id}:${otp}:${secret}`);
  const appHash = validAppHash(body?.app_hash);
  const platform = body?.platform === "native" ? "native" : "web";
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60_000).toISOString();

  const { error: insertError } = await admin.from("ems_login_otp_challenges").insert({
    id,
    app_user_id: user.app_user_id,
    code_hash: codeHash,
    phone_last4: phone.slice(-4),
    app_hash: appHash || null,
    client_ip_hash: ipHash,
    max_attempts: MAX_ATTEMPTS,
    expires_at: expiresAt
  });
  if (insertError) throw insertError;

  const channel = body?.channel === "whatsapp" ? "whatsapp" : "sms";
  try {
    if (channel === "whatsapp") await sendWhatsAppOtp(phone, otp);
    else await sendSms(phone, otp, appHash, platform);
  } catch (error) {
    await admin.from("ems_login_otp_challenges").delete().eq("id", id);
    console.error("ems_login_otp_sms_failed", error);
    return json({ error: `The verification ${channel === "whatsapp" ? "WhatsApp message" : "SMS"} could not be sent. Please use password login or contact support.` }, 503);
  }

  return json({
    ok: true,
    message: GENERIC_REQUEST_MESSAGE,
    request_id: id,
    masked_phone: `******${phone.slice(-4)}`,
    expires_in: OTP_TTL_MINUTES * 60
  });
}

async function verifyOtp(req: Request, admin: any, body: any) {
  const requestId = String(body?.request_id || "").trim();
  const otp = String(body?.otp || "").replace(/\D/g, "");
  if (!/^[0-9a-f-]{36}$/i.test(requestId) || !/^\d{6}$/.test(otp)) {
    return json({ error: "Enter the valid six-digit verification code." }, 400);
  }

  const { data: challenge, error } = await admin.from("ems_login_otp_challenges")
    .select("id,app_user_id,code_hash,attempts,max_attempts,expires_at,consumed_at")
    .eq("id", requestId)
    .maybeSingle();
  if (error) throw error;
  if (!challenge || challenge.consumed_at || new Date(challenge.expires_at).getTime() <= Date.now()) {
    return json({ error: "This verification code has expired. Request a new code." }, 401);
  }
  if (challenge.attempts >= challenge.max_attempts) {
    return json({ error: "Too many incorrect attempts. Request a new code." }, 429);
  }

  const expected = await sha256(`${requestId}:${otp}:${otpSecret()}`);
  if (expected !== challenge.code_hash) {
    await admin.from("ems_login_otp_challenges").update({ attempts: challenge.attempts + 1 }).eq("id", requestId).is("consumed_at", null);
    return json({ error: "Incorrect verification code." }, 401);
  }

  const { data: user, error: userError } = await admin.from("app_users")
    .select("id,auth_user_id,display_name,email,status,is_locked,deleted_at")
    .eq("id", challenge.app_user_id)
    .maybeSingle();
  if (userError) throw userError;
  if (!user || user.deleted_at || user.status !== "active" || user.is_locked || !user.auth_user_id) {
    return json({ error: "This EMS account is not available. Contact your administrator." }, 403);
  }

  const consumedAt = new Date().toISOString();
  const { data: consumed } = await admin.from("ems_login_otp_challenges")
    .update({ consumed_at: consumedAt, attempts: challenge.attempts + 1 })
    .eq("id", requestId)
    .is("consumed_at", null)
    .select("id")
    .maybeSingle();
  if (!consumed) return json({ error: "This verification code has already been used." }, 409);

  const sessionToken = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60_000).toISOString();
  const { error: sessionError } = await admin.from("app_user_sessions").insert({
    app_user_id: user.id,
    session_token: sessionToken,
    expires_at: expiresAt,
    last_seen_at: consumedAt,
    ip_address: requestIp(req) || null,
    user_agent: String(req.headers.get("user-agent") || "").slice(0, 500) || null
  });
  if (sessionError) throw sessionError;

  await Promise.all([
    admin.from("app_users").update({ last_login_at: consumedAt, failed_login_attempts: 0 }).eq("id", user.id),
    admin.from("activity_logs").insert({
      auth_id: user.auth_user_id,
      user_id: user.id,
      action_type: "login_otp",
      module_name: "auth",
      page_name: "login",
      description: "EMS staff login completed with one-time code",
      metadata: { method: "otp", challenge_id: requestId },
      ip_address: requestIp(req) || null,
      user_agent: String(req.headers.get("user-agent") || "").slice(0, 500) || null
    })
  ]);

  return json({
    ok: true,
    session_token: sessionToken,
    app_user_id: user.id,
    auth_user_id: user.auth_user_id,
    display_name: user.display_name,
    email: user.email,
    expires_at: expiresAt
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const body = await req.json().catch(() => ({}));
    if (body?.action === "request") return await requestOtp(req, admin, body);
    if (body?.action === "verify") return await verifyOtp(req, admin, body);
    if (body?.action === "password_login") return await passwordLogin(req, admin, body);
    if (body?.action === "change_dpr_password") return await changeDprPassword(req, admin, body);
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("ems_login_otp_error", error);
    return json({ error: "OTP service is temporarily unavailable." }, 500);
  }
});
