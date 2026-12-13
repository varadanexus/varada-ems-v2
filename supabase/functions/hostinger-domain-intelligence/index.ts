import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const PROJECT_SLUG = "international-healthcare-strategy";
const HOSTINGER_BASE = "https://developers.hostinger.com";
const ALLOWED_TLDS = new Set(["com", "in"]);
const ADMIN_EMAILS = new Set(["prudhvi@varadanexus.com", "admin@varadanexus.com"]);
const WRITE_ACTIONS = new Set([
  "verify", "create-job", "job-control", "update-settings", "sync-candidates", "save-candidates", "save-workspace-state",
]);
const ALLOWED_ORIGINS = new Set([
  "https://varadanexus.com", "https://www.varadanexus.com",
  "http://127.0.0.1:5500", "http://localhost:5500",
  "http://127.0.0.1:5501", "http://localhost:5501",
]);

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const hostingerToken = Deno.env.get("HOSTINGER_API_TOKEN") ?? "";
const db = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Actor = {
  appUserId: string | null;
  dprAccountId: string | null;
  email: string;
  accessLevel: "viewer" | "contributor" | "admin" | "system";
  isAdmin: boolean;
  system?: boolean;
};

type CandidateInput = {
  id: string;
  name: string;
  comDomain?: string;
  inDomain?: string;
  status?: string;
};

class HttpError extends Error {
  status: number;
  code: string;
  retryable: boolean;
  constructor(status: number, message: string, code = "request_failed", retryable = false) {
    super(message); this.status = status; this.code = code; this.retryable = retryable;
  }
}

function cors(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://varadanexus.com",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-dpr-session-token, x-brand-cron-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors(req) },
  });
}

function cleanText(value: unknown, max = 500) {
  return String(value ?? "").trim().slice(0, max);
}

function candidateId(value: unknown) {
  const id = cleanText(value, 32).toUpperCase();
  if (!/^VN-BR-[0-9]{4,}$/.test(id)) throw new HttpError(422, "A valid candidate ID is required.", "invalid_candidate_id");
  return id;
}

function asciiLabel(value: unknown) {
  const label = cleanText(value, 100).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9-]+/g, "").replace(/^-+|-+$/g, "");
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) {
    throw new HttpError(422, "The brand name cannot be converted into a valid domain label.", "invalid_domain_label");
  }
  return label;
}

function exactDomain(name: unknown, tld: string, provided?: unknown) {
  if (!ALLOWED_TLDS.has(tld)) throw new HttpError(422, "Only .com and .in domains are supported.", "unsupported_tld");
  const raw = cleanText(provided, 253).toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
  const domain = raw || `${asciiLabel(name)}.${tld}`;
  const re = new RegExp(`^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\\.${tld}$`);
  if (!re.test(domain)) throw new HttpError(422, `Enter a valid .${tld} domain.`, "invalid_domain");
  return domain;
}

function requestedTlds(value: unknown) {
  const values = Array.isArray(value) ? value.map((item) => cleanText(item, 8).replace(/^\./, "").toLowerCase()) : ["com", "in"];
  const unique = [...new Set(values)];
  if (!unique.length || unique.some((item) => !ALLOWED_TLDS.has(item))) throw new HttpError(422, "Only .com and .in checks are supported.", "unsupported_tld");
  return unique;
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function cronAuthorised(req: Request) {
  const supplied = req.headers.get("x-brand-cron-secret") ?? "";
  if (!supplied) return false;
  const hash = await sha256(supplied);
  const { data } = await db.from("international_healthcare_brand_domain_internal_config")
    .select("secret_hash").eq("config_key", "cron_secret_sha256").maybeSingle();
  return Boolean(data?.secret_hash && data.secret_hash === hash);
}

async function authorise(req: Request, action: string): Promise<Actor> {
  if (action === "process-queue" && await cronAuthorised(req)) {
    return { appUserId: null, dprAccountId: null, email: "automated-domain-monitor", accessLevel: "system", isAdmin: true, system: true };
  }
  const token = cleanText(req.headers.get("x-dpr-session-token"), 256);
  if (!token) throw new HttpError(401, "A protected DPR session is required.", "missing_session");

  const accountResult = await db.rpc("international_healthcare_dpr_validate_account_session", { p_session_token: token });
  const account = Array.isArray(accountResult.data) ? accountResult.data[0] : accountResult.data;
  let actor: Actor | null = null;
  if (account?.account_id) {
    const { data: access } = await db.from("international_healthcare_dpr_account_access")
      .select("access_level,expires_at").eq("account_id", account.account_id).maybeSingle();
    const active = access && (!access.expires_at || new Date(access.expires_at) > new Date());
    actor = {
      appUserId: null, dprAccountId: account.account_id, email: String(account.email ?? "").toLowerCase(),
      accessLevel: active ? access.access_level : "viewer", isAdmin: active && access.access_level === "admin",
    };
  } else {
    const emsResult = await db.rpc("ems_local_validate_session", { p_session_token: token });
    const ems = Array.isArray(emsResult.data) ? emsResult.data[0] : emsResult.data;
    if (ems?.app_user_id) {
      const email = String(ems.email ?? "").toLowerCase();
      const { data: access } = await db.from("international_healthcare_dpr_access")
        .select("access_level,expires_at").eq("user_id", ems.app_user_id).maybeSingle();
      const protectedAdmin = ADMIN_EMAILS.has(email);
      const active = access && (!access.expires_at || new Date(access.expires_at) > new Date());
      actor = {
        appUserId: ems.app_user_id, dprAccountId: null, email,
        accessLevel: protectedAdmin ? "admin" : active ? access.access_level : "viewer",
        isAdmin: protectedAdmin || Boolean(active && access.access_level === "admin"),
      };
    }
  }
  if (!actor) throw new HttpError(401, "The DPR session is invalid or expired.", "invalid_session");
  if (WRITE_ACTIONS.has(action) && !actor.isAdmin && actor.accessLevel !== "contributor") {
    throw new HttpError(403, "Contributor or administrator access is required.", "insufficient_access");
  }
  return actor;
}

async function apiUsage(requestId: string, endpoint: string, status: number | null, started: number, correlationId?: string, errorCode?: string) {
  await db.from("international_healthcare_brand_domain_api_usage").insert({
    request_id: requestId, endpoint, http_status: status, duration_ms: Date.now() - started,
    correlation_id: correlationId?.slice(0, 200) || null, error_code: errorCode?.slice(0, 100) || null,
  });
}

async function hostingerFetch(path: string, init: RequestInit, requestId: string) {
  if (!hostingerToken) throw new HttpError(503, "HOSTINGER_API_TOKEN is not configured.", "hostinger_secret_missing");
  let lastError: HttpError | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const started = Date.now();
    try {
      const response = await fetch(`${HOSTINGER_BASE}${path}`, {
        ...init,
        signal: AbortSignal.timeout(15000),
        headers: {
          Accept: "application/json", "Content-Type": "application/json",
          Authorization: `Bearer ${hostingerToken}`, ...(init.headers ?? {}),
        },
      });
      const payload = await response.json().catch(() => ({}));
      const correlation = response.headers.get("x-correlation-id") ?? payload?.correlation_id ?? "";
      await apiUsage(requestId, path, response.status, started, correlation, response.ok ? undefined : payload?.message);
      if (response.ok) return payload;
      const retryable = response.status === 429 || response.status >= 500;
      lastError = new HttpError(response.status, cleanText(payload?.message || `Hostinger returned HTTP ${response.status}`, 500), `hostinger_${response.status}`, retryable);
      if (!retryable) throw lastError;
    } catch (error) {
      if (error instanceof HttpError && !error.retryable) throw error;
      lastError = error instanceof HttpError ? error : new HttpError(502, "Hostinger could not be reached.", "hostinger_network_error", true);
      await apiUsage(requestId, path, null, started, undefined, lastError.code);
    }
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 400 * (2 ** attempt) + Math.floor(Math.random() * 200)));
  }
  throw lastError ?? new HttpError(502, "Hostinger verification failed.", "hostinger_failed", true);
}

async function availability(label: string, tlds: string[], requestId: string) {
  const payload = await hostingerFetch("/api/domains/v1/availability", {
    method: "POST", body: JSON.stringify({ domain: label, tlds, with_alternatives: false }),
  }, requestId);
  const rows = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
  return rows.filter((row) => !row?.is_alternative);
}

function chooseCatalogPrice(payload: unknown, preferredCurrency = "INR") {
  const items = Array.isArray(payload) ? payload : Array.isArray((payload as any)?.data) ? (payload as any).data : [];
  const prices = items.flatMap((item: any) => Array.isArray(item?.prices) ? item.prices.map((price: any) => ({ ...price, itemName: item.name, metadata: item.metadata })) : []);
  if (!prices.length) return null;
  const annual = prices.filter((price: any) => String(price.periodUnit ?? price.period_unit ?? "").toLowerCase().includes("year"));
  const pool = annual.length ? annual : prices;
  const preferred = pool.filter((price: any) => String(price.currency ?? "").toUpperCase() === preferredCurrency);
  const selected = (preferred.length ? preferred : pool).sort((a: any, b: any) => Number(a.period ?? 1) - Number(b.period ?? 1))[0];
  const divisor = 100;
  const standard = Number(selected.price);
  const first = Number(selected.firstPeriodPrice ?? selected.first_period_price ?? selected.price);
  return {
    currency: cleanText(selected.currency, 3).toUpperCase() || null,
    firstYearPrice: Number.isFinite(first) ? first / divisor : null,
    standardPrice: Number.isFinite(standard) ? standard / divisor : null,
    renewalPrice: Number.isFinite(standard) ? standard / divisor : null,
    promotionDiscount: Number.isFinite(first) && Number.isFinite(standard) && standard > first ? (standard - first) / divisor : null,
    period: Number(selected.period) || null,
    periodUnit: cleanText(selected.periodUnit ?? selected.period_unit, 24) || null,
    source: "Hostinger Billing Catalog",
  };
}

async function catalogPrice(tld: string, requestId: string, preferredCurrency = "INR") {
  const { data: cached } = await db.from("international_healthcare_brand_domain_catalog_cache")
    .select("payload,expires_at").eq("tld", tld).maybeSingle();
  let payload = cached && new Date(cached.expires_at) > new Date() ? cached.payload : null;
  if (!payload) {
    const query = new URLSearchParams({ name: `.${tld.toUpperCase()}*` });
    try {
      payload = await hostingerFetch(`/api/billing/v1/catalog?${query}`, { method: "GET" }, requestId);
      await db.from("international_healthcare_brand_domain_catalog_cache").upsert({
        tld, payload, fetched_at: new Date().toISOString(), expires_at: new Date(Date.now() + 6 * 3600000).toISOString(),
      });
    } catch {
      return null;
    }
  }
  return chooseCatalogPrice(payload, preferredCurrency);
}

function actorColumns(actor: Actor) {
  return { actor_app_user_id: actor.appUserId, actor_dpr_account_id: actor.dprAccountId, actor_email: actor.email };
}

async function createNotifications(previous: any, current: any, verificationId: string) {
  if (!previous) return;
  const events: any[] = [];
  if (!previous.is_available && current.is_available) events.push(["became_available", "warning", previous.is_available, current.is_available]);
  if (previous.is_available && !current.is_available) events.push(["became_unavailable", "critical", previous.is_available, current.is_available]);
  if (previous.first_year_price != null && current.first_year_price != null && Number(previous.first_year_price) !== Number(current.first_year_price)) events.push(["registration_price_changed", "warning", previous.first_year_price, current.first_year_price]);
  if (previous.renewal_price != null && current.renewal_price != null && Number(previous.renewal_price) !== Number(current.renewal_price)) events.push(["renewal_price_changed", "warning", previous.renewal_price, current.renewal_price]);
  if (previous.is_premium !== current.is_premium) events.push(["premium_status_changed", "warning", previous.is_premium, current.is_premium]);
  if (previous.is_available && !current.is_available) {
    const { data: candidate } = await db.from("international_healthcare_brand_candidates").select("is_shortlisted").eq("document_slug", PROJECT_SLUG).eq("candidate_id", current.candidate_id).maybeSingle();
    if (candidate?.is_shortlisted) events.push(["shortlisted_domain_lost", "critical", true, false]);
  }
  if (events.length) await db.from("international_healthcare_brand_domain_notifications").insert(events.map(([event_type, severity, before, after]) => ({
    document_slug: PROJECT_SLUG, candidate_id: current.candidate_id, domain: current.domain,
    event_type, severity, previous_value: { value: before }, current_value: { value: after }, verification_id: verificationId,
  })));
}

async function recordResult(candidate: CandidateInput, domain: string, tld: string, row: any, price: any, actor: Actor, requestId: string, mode: string) {
  const available = Boolean(row?.is_available ?? row?.isAvailable);
  const premiumRaw = row?.is_premium ?? row?.isPremium;
  const restriction = cleanText(row?.restriction, 500) || null;
  const status = available ? "available" : restriction ? "restricted" : "unavailable";
  const verifiedAt = new Date().toISOString();
  const verification = {
    document_slug: PROJECT_SLUG, candidate_id: candidate.id, candidate_name: candidate.name, domain, tld, request_id: requestId,
    outcome: status, is_available: available, is_premium: typeof premiumRaw === "boolean" ? premiumRaw : null,
    restriction, first_year_price: price?.firstYearPrice ?? null, standard_price: price?.standardPrice ?? null,
    renewal_price: price?.renewalPrice ?? null, premium_price: null, tax_amount: null, total_payable: price?.firstYearPrice ?? null,
    currency: price?.currency ?? null, registration_period: price?.period ?? null, registration_period_unit: price?.periodUnit ?? null,
    purchase_eligible: available && !restriction, promotion_discount: price?.promotionDiscount ?? null,
    price_source: price?.source ?? null, response_snapshot: { availability: row, pricing: price, limitations: { taxes: "not_exposed", premium_price: "not_exposed", renewal_price: price ? "catalog_standard_price" : "unavailable" } },
    verification_mode: mode, verified_at: verifiedAt, ...actorColumns(actor),
  };
  const { data: inserted, error } = await db.from("international_healthcare_brand_domain_verifications").insert(verification).select("id").single();
  if (error) throw new HttpError(500, "The verification result could not be recorded.", "verification_write_failed");
  const { data: previous } = await db.from("international_healthcare_brand_domain_current").select("*")
    .eq("document_slug", PROJECT_SLUG).eq("candidate_id", candidate.id).eq("tld", tld).maybeSingle();
  const current = { ...verification, verification_id: inserted.id, status, updated_at: verifiedAt };
  delete (current as any).request_id; delete (current as any).outcome; delete (current as any).response_snapshot;
  delete (current as any).error_code; delete (current as any).error_message; delete (current as any).verification_mode;
  delete (current as any).actor_app_user_id; delete (current as any).actor_dpr_account_id; delete (current as any).actor_email;
  delete (current as any).created_at;
  const { error: currentError } = await db.from("international_healthcare_brand_domain_current").upsert(current, { onConflict: "document_slug,candidate_id,tld" });
  if (currentError) throw new HttpError(500, "The current domain record could not be updated.", "current_write_failed");
  await createNotifications(previous, current, inserted.id);
  return { ...current, verification_id: inserted.id, verificationId: inserted.id };
}

async function recordFailure(candidate: CandidateInput, domain: string, tld: string, actor: Actor, requestId: string, mode: string, error: unknown) {
  const typed = error instanceof HttpError ? error : new HttpError(502, "Hostinger verification failed.", "hostinger_failed", true);
  const row = {
    document_slug: PROJECT_SLUG, candidate_id: candidate.id, candidate_name: candidate.name, domain, tld, request_id: requestId,
    outcome: "failed", is_available: null, is_premium: null, response_snapshot: {}, error_code: typed.code,
    error_message: cleanText(typed.message, 500), verification_mode: mode, ...actorColumns(actor),
  };
  const { data } = await db.from("international_healthcare_brand_domain_verifications").insert(row).select("id").single();
  return { candidate_id: candidate.id, domain, tld, status: "failed", error_code: typed.code, error_message: typed.message, verification_id: data?.id ?? null };
}

async function verifyCandidate(candidateRaw: any, tlds: string[], actor: Actor, mode = "manual") {
  const candidate: CandidateInput = { id: candidateId(candidateRaw?.id), name: cleanText(candidateRaw?.name, 100) };
  if (!candidate.name) throw new HttpError(422, "Candidate name is required.", "candidate_name_required");
  const domains = Object.fromEntries(tlds.map((tld) => [tld, exactDomain(candidate.name, tld, tld === "com" ? candidateRaw?.comDomain : candidateRaw?.inDomain)]));
  const requestId = crypto.randomUUID();
  const owner = `${requestId}:${candidate.id}`;
  const claimed: string[] = [];
  for (const domain of Object.values(domains)) {
    const { data } = await db.rpc("international_healthcare_brand_claim_lock", { p_domain: domain, p_owner_token: owner, p_ttl_seconds: 90 });
    if (!data) {
      for (const held of claimed) await db.rpc("international_healthcare_brand_release_lock", { p_domain: held, p_owner_token: owner });
      throw new HttpError(409, `A fresh check for ${domain} is already running.`, "verification_in_progress");
    }
    claimed.push(domain);
  }
  try {
    let availabilityRows: any[] = [];
    try {
      const labelGroups = new Map<string, string[]>();
      for (const tld of tlds) {
        const label = domains[tld].slice(0, -(tld.length + 1));
        labelGroups.set(label, [...(labelGroups.get(label) ?? []), tld]);
      }
      for (const [label, groupedTlds] of labelGroups) availabilityRows.push(...await availability(label, groupedTlds, requestId));
    } catch (error) {
      const failed = [];
      for (const tld of tlds) failed.push(await recordFailure(candidate, domains[tld], tld, actor, requestId, mode, error));
      return { requestId, results: failed, failed: true };
    }
    const results = [];
    for (const tld of tlds) {
      const domain = domains[tld];
      const row = availabilityRows.find((item) => cleanText(item?.domain, 253).toLowerCase() === domain) ?? availabilityRows.find((item) => cleanText(item?.domain, 253).toLowerCase().endsWith(`.${tld}`));
      if (!row) {
        results.push(await recordFailure(candidate, domain, tld, actor, requestId, mode, new HttpError(502, "Hostinger did not return this TLD.", "missing_tld_result")));
        continue;
      }
      const price = await catalogPrice(tld, requestId, "INR");
      results.push(await recordResult(candidate, domain, tld, row, price, actor, requestId, mode));
    }
    return { requestId, results, failed: false };
  } finally {
    for (const domain of claimed) await db.rpc("international_healthcare_brand_release_lock", { p_domain: domain, p_owner_token: owner });
  }
}

function sanitiseCandidate(raw: any): CandidateInput {
  const name = cleanText(raw?.name ?? raw?.brandName, 100);
  const id = candidateId(raw?.id);
  return {
    id, name, comDomain: exactDomain(name, "com", raw?.comDomain ?? raw?.domain),
    inDomain: exactDomain(name, "in", raw?.inDomain ?? raw?.indiaDomain), status: cleanText(raw?.status ?? raw?.candidateStatus, 80),
  };
}

async function syncCandidates(rawCandidates: any[], actor: Actor) {
  if (!Array.isArray(rawCandidates) || rawCandidates.length > 2500) throw new HttpError(422, "Candidate sync must contain no more than 2,500 records.", "candidate_limit");
  const unique = new Map<string, CandidateInput>();
  for (const raw of rawCandidates) { const candidate = sanitiseCandidate(raw); unique.set(candidate.id, candidate); }
  const rows = [...unique.values()].map((candidate) => ({
    document_slug: PROJECT_SLUG, candidate_id: candidate.id, candidate_name: candidate.name,
    com_domain: candidate.comDomain, in_domain: candidate.inDomain, candidate_status: candidate.status || "Awaiting review",
    is_active: !["Not interested", "Rejected permanently"].includes(candidate.status || ""),
    is_shortlisted: candidate.status === "Shortlisted", is_approved: candidate.status === "Visual identity requested",
    synced_by_app_user_id: actor.appUserId, synced_by_dpr_account_id: actor.dprAccountId, synced_at: new Date().toISOString(),
  }));
  for (let index = 0; index < rows.length; index += 250) {
    const { error } = await db.from("international_healthcare_brand_candidates").upsert(rows.slice(index, index + 250), { onConflict: "document_slug,candidate_id" });
    if (error) throw new HttpError(500, "Candidate monitoring metadata could not be synchronized.", "candidate_sync_failed");
  }
  return { synchronized: rows.length };
}

function actorKey(actor: Actor) {
  return actor.appUserId ? `app:${actor.appUserId}` : actor.dprAccountId ? `dpr:${actor.dprAccountId}` : `email:${actor.email.toLowerCase()}`;
}

function candidateRecord(raw: any) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new HttpError(422, "Candidate record must be an object.", "invalid_candidate_record");
  const serialised = JSON.stringify(raw);
  if (serialised.length > 250000) throw new HttpError(422, "Candidate record is too large.", "candidate_record_too_large");
  const candidate = sanitiseCandidate(raw);
  const record = { ...raw, id: candidate.id, brandName: candidate.name, domain: candidate.comDomain, indiaDomain: candidate.inDomain };
  for (const key of Object.keys(record)) if (key.startsWith("_")) delete record[key];
  return { candidate, record };
}

async function saveCandidateRecords(rawCandidates: any[], actor: Actor, eventType = "candidate_saved") {
  if (!Array.isArray(rawCandidates) || !rawCandidates.length || rawCandidates.length > 100) throw new HttpError(422, "Save between 1 and 100 candidate records per request.", "candidate_save_limit");
  const prepared = [...new Map(rawCandidates.map((raw: any) => { const item = candidateRecord(raw); return [item.candidate.id, item]; })).values()];
  const ids = prepared.map((item: any) => item.candidate.id);
  const { data: existing, error: readError } = await db.from("international_healthcare_brand_candidates").select("candidate_id,candidate_record,record_version").eq("document_slug", PROJECT_SLUG).in("candidate_id", ids);
  if (readError) throw new HttpError(500, "Existing candidate records could not be read.", "candidate_read_failed");
  const previous = new Map((existing ?? []).map((row: any) => [row.candidate_id, row]));
  const timestamp = new Date().toISOString();
  const rows = prepared.map(({ candidate, record }: any) => ({
    document_slug: PROJECT_SLUG, candidate_id: candidate.id, candidate_name: candidate.name,
    com_domain: candidate.comDomain, in_domain: candidate.inDomain, candidate_status: candidate.status || "Awaiting review",
    is_active: !["Not interested", "Rejected permanently"].includes(candidate.status || ""),
    is_shortlisted: candidate.status === "Shortlisted", is_approved: candidate.status === "Visual identity requested",
    candidate_record: record, record_version: Number(previous.get(candidate.id)?.record_version ?? 0) + 1,
    synced_by_app_user_id: actor.appUserId, synced_by_dpr_account_id: actor.dprAccountId, synced_at: timestamp, updated_at: timestamp,
  }));
  const { data: saved, error } = await db.from("international_healthcare_brand_candidates").upsert(rows, { onConflict: "document_slug,candidate_id" }).select("candidate_id,candidate_record,record_version,updated_at");
  if (error) throw new HttpError(500, "Candidate records could not be saved.", "candidate_save_failed");
  const events = rows.filter((row: any) => JSON.stringify(previous.get(row.candidate_id)?.candidate_record ?? null) !== JSON.stringify(row.candidate_record)).map((row: any) => ({
    document_slug: PROJECT_SLUG, candidate_id: row.candidate_id, event_type: cleanText(eventType, 80) || "candidate_saved",
    previous_record: previous.get(row.candidate_id)?.candidate_record ?? null, current_record: row.candidate_record,
    actor_app_user_id: actor.appUserId, actor_dpr_account_id: actor.dprAccountId, actor_email: actor.email,
  }));
  if (events.length) {
    const { error: eventError } = await db.from("international_healthcare_brand_candidate_events").insert(events);
    if (eventError) throw new HttpError(500, "Candidate audit history could not be recorded.", "candidate_audit_failed");
  }
  return { saved: saved ?? [], count: saved?.length ?? 0 };
}

async function saveWorkspaceState(raw: any, actor: Actor) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || JSON.stringify(raw).length > 50000) throw new HttpError(422, "Workspace state is invalid.", "invalid_workspace_state");
  const row = { document_slug: PROJECT_SLUG, actor_key: actorKey(actor), workspace_state: raw, updated_by_app_user_id: actor.appUserId, updated_by_dpr_account_id: actor.dprAccountId, updated_at: new Date().toISOString() };
  const { data, error } = await db.from("international_healthcare_brand_workspace_state").upsert(row, { onConflict: "document_slug,actor_key" }).select("workspace_state,updated_at").single();
  if (error) throw new HttpError(500, "Workspace preferences could not be saved.", "workspace_save_failed");
  return data;
}

async function createJob(body: any, actor: Actor, processImmediately = true) {
  const tlds = requestedTlds(body?.tlds);
  if (!Array.isArray(body?.candidates) || !body.candidates.length || body.candidates.length > 2000) throw new HttpError(422, "Provide between 1 and 2,000 candidates.", "candidate_limit");
  const candidates = [...new Map(body.candidates.map((raw: any) => { const item = sanitiseCandidate(raw); return [item.id, item]; })).values()] as CandidateInput[];
  const { data: job, error } = await db.from("international_healthcare_brand_domain_jobs").insert({
    document_slug: PROJECT_SLUG, scope: cleanText(body?.scope, 80) || "selected", status: "queued", tlds,
    created_by_app_user_id: actor.appUserId, created_by_dpr_account_id: actor.dprAccountId, created_by_email: actor.email,
    options: { requested_candidates: candidates.length, source: actor.system ? "scheduled" : "workspace" },
  }).select("*").single();
  if (error) throw new HttpError(500, "The verification job could not be created.", "job_create_failed");
  const items = candidates.flatMap((candidate) => tlds.map((tld) => ({
    job_id: job.id, candidate_id: candidate.id, candidate_name: candidate.name,
    domain: tld === "com" ? candidate.comDomain : candidate.inDomain, tld,
  })));
  for (let index = 0; index < items.length; index += 500) {
    const { error: itemError } = await db.from("international_healthcare_brand_domain_job_items").insert(items.slice(index, index + 500));
    if (itemError) throw new HttpError(500, "The verification queue could not be populated.", "job_items_failed");
  }
  await db.rpc("international_healthcare_brand_refresh_job", { p_job_id: job.id });
  if (processImmediately) await processQueue(actor, job.id);
  const { data: refreshed } = await db.from("international_healthcare_brand_domain_jobs").select("*").eq("id", job.id).single();
  return refreshed;
}

async function enqueueMonitoringDue(actor: Actor) {
  const { data: settings } = await db.from("international_healthcare_brand_domain_monitoring_settings").select("*").eq("document_slug", PROJECT_SLUG).maybeSingle();
  if (!settings?.enabled) return null;
  const start = new Date(); start.setUTCHours(0, 0, 0, 0);
  const { count: used } = await db.from("international_healthcare_brand_domain_api_usage").select("id", { count: "exact", head: true }).gte("occurred_at", start.toISOString()).like("endpoint", "/api/domains/%");
  const remaining = Math.max(0, Number(settings.maximum_daily_requests) - Number(used ?? 0));
  if (!remaining) return null;
  const { data: candidates } = await db.from("international_healthcare_brand_candidates").select("*").eq("document_slug", PROJECT_SLUG).eq("is_active", true).limit(Math.min(remaining, 500));
  if (!candidates?.length) return null;
  const { data: current } = await db.from("international_healthcare_brand_domain_current").select("candidate_id,verified_at").eq("document_slug", PROJECT_SLUG);
  const latest = new Map<string, number>();
  for (const row of current ?? []) latest.set(row.candidate_id, Math.max(latest.get(row.candidate_id) ?? 0, new Date(row.verified_at).getTime()));
  const now = Date.now();
  const due = candidates.filter((candidate: any) => {
    const hours = candidate.is_shortlisted ? settings.shortlist_interval_hours : candidate.is_approved ? settings.approved_interval_hours : settings.active_interval_hours;
    return !latest.get(candidate.candidate_id) || now - (latest.get(candidate.candidate_id) ?? 0) >= Number(hours) * 3600000;
  });
  if (!due.length) return null;
  const { data: activeJobs } = await db.from("international_healthcare_brand_domain_jobs").select("id").in("status", ["queued", "processing"]);
  const jobIds = (activeJobs ?? []).map((job: any) => job.id);
  const queuedIds = new Set<string>();
  if (jobIds.length) {
    const { data: activeItems } = await db.from("international_healthcare_brand_domain_job_items").select("candidate_id").in("job_id", jobIds).in("status", ["queued", "processing"]);
    for (const item of activeItems ?? []) queuedIds.add(item.candidate_id);
  }
  const selected = due.filter((candidate: any) => !queuedIds.has(candidate.candidate_id)).slice(0, Math.min(remaining, 500));
  if (!selected.length) return null;
  return await createJob({ scope: "scheduled-monitoring", tlds: ["com", "in"], candidates: selected.map((row: any) => ({ id: row.candidate_id, name: row.candidate_name, comDomain: row.com_domain, inDomain: row.in_domain, status: row.candidate_status })) }, actor, false);
}

async function processQueue(actor: Actor, onlyJobId?: string) {
  if (!onlyJobId) await enqueueMonitoringDue(actor);
  const { data: settings } = await db.from("international_healthcare_brand_domain_monitoring_settings").select("batch_size").eq("document_slug", PROJECT_SLUG).maybeSingle();
  const batchSize = Math.max(1, Math.min(Number(settings?.batch_size ?? 25), 25));
  const worker = `edge:${crypto.randomUUID()}`;
  const { data: claimed, error } = await db.rpc("international_healthcare_brand_claim_job_items", { p_limit: batchSize, p_worker: worker });
  if (error) throw new HttpError(500, "The verification queue could not be claimed.", "queue_claim_failed");
  const items = claimed ?? [];
  const groups = new Map<string, any[]>();
  for (const item of items) { const key = `${item.job_id}:${item.candidate_id}`; groups.set(key, [...(groups.get(key) ?? []), item]); }
  const touchedJobs = new Set<string>();
  const processGroup = async (group: any[]) => {
    const first = group[0]; touchedJobs.add(first.job_id);
    try {
      const result = await verifyCandidate({ id: first.candidate_id, name: first.candidate_name, comDomain: group.find((item: any) => item.tld === "com")?.domain, inDomain: group.find((item: any) => item.tld === "in")?.domain }, group.map((item: any) => item.tld), actor, actor.system ? "scheduled" : "bulk");
      for (const item of group) {
        const verified = result.results.find((row: any) => row.tld === item.tld);
        if (verified?.status === "failed") throw new HttpError(502, verified.error_message || "Verification failed.", verified.error_code || "verification_failed", true);
        await db.from("international_healthcare_brand_domain_job_items").update({ status: "succeeded", verification_id: verified?.verification_id, locked_at: null, locked_by: null, last_error: null }).eq("id", item.id);
      }
    } catch (error) {
      for (const item of group) {
        const retry = Number(item.attempts) < 3;
        await db.from("international_healthcare_brand_domain_job_items").update({
          status: retry ? "queued" : "failed", next_attempt_at: new Date(Date.now() + (2 ** Number(item.attempts)) * 60000).toISOString(),
          locked_at: null, locked_by: null, last_error: cleanText((error as Error)?.message, 500),
        }).eq("id", item.id);
      }
    }
  };
  const pendingGroups = [...groups.values()];
  for (let index = 0; index < pendingGroups.length; index += 3) {
    await Promise.all(pendingGroups.slice(index, index + 3).map(processGroup));
  }
  for (const jobId of touchedJobs) await db.rpc("international_healthcare_brand_refresh_job", { p_job_id: jobId });
  return { claimed: items.length, jobs: [...touchedJobs] };
}

async function snapshot(actor: Actor) {
  const [current, notifications, jobs, settings, usage, candidates, workspace] = await Promise.all([
    db.from("international_healthcare_brand_domain_current").select("*").eq("document_slug", PROJECT_SLUG).order("verified_at", { ascending: false }).limit(5000),
    db.from("international_healthcare_brand_domain_notifications").select("*").eq("document_slug", PROJECT_SLUG).order("created_at", { ascending: false }).limit(50),
    db.from("international_healthcare_brand_domain_jobs").select("*").eq("document_slug", PROJECT_SLUG).order("created_at", { ascending: false }).limit(20),
    db.from("international_healthcare_brand_domain_monitoring_settings").select("*").eq("document_slug", PROJECT_SLUG).maybeSingle(),
    db.from("international_healthcare_brand_domain_api_usage").select("http_status,error_code,occurred_at").order("occurred_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("international_healthcare_brand_candidates").select("candidate_id,candidate_record,record_version,updated_at").eq("document_slug", PROJECT_SLUG).order("candidate_id", { ascending: true }).limit(5000),
    db.from("international_healthcare_brand_workspace_state").select("workspace_state,updated_at").eq("document_slug", PROJECT_SLUG).eq("actor_key", actorKey(actor)).maybeSingle(),
  ]);
  return {
    current: current.data ?? [], notifications: notifications.data ?? [], jobs: jobs.data ?? [], settings: settings.data ?? null,
    candidates: (candidates.data ?? []).filter((row: any) => row.candidate_record && Object.keys(row.candidate_record).length).map((row: any) => ({ ...row.candidate_record, _recordVersion: row.record_version, _recordUpdatedAt: row.updated_at })),
    workspaceState: workspace.data?.workspace_state ?? {}, workspaceStateUpdatedAt: workspace.data?.updated_at ?? null,
    connection: usage.data ? { status: usage.data.http_status && usage.data.http_status < 400 ? "connected" : "degraded", checkedAt: usage.data.occurred_at, errorCode: usage.data.error_code } : { status: hostingerToken ? "not_tested" : "not_configured", checkedAt: null },
    capabilities: { availability: true, bulkTlds: true, premiumFlag: true, standardCatalogPricing: true, taxes: false, domainSpecificPremiumPrice: false, purchase: false },
  };
}

async function jobControl(body: any, actor: Actor) {
  const id = cleanText(body?.jobId, 64);
  const command = cleanText(body?.command, 20);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["pause", "resume", "cancel"].includes(command)) throw new HttpError(422, "Invalid job control request.", "invalid_job_control");
  if (command === "cancel") {
    await db.from("international_healthcare_brand_domain_jobs").update({ status: "cancelled", completed_at: new Date().toISOString() }).eq("id", id);
    await db.from("international_healthcare_brand_domain_job_items").update({ status: "cancelled", locked_at: null, locked_by: null }).eq("job_id", id).in("status", ["queued", "processing"]);
  } else {
    await db.from("international_healthcare_brand_domain_jobs").update({ status: command === "pause" ? "paused" : "queued", completed_at: null, last_error: null }).eq("id", id);
  }
  if (command === "resume") await processQueue(actor, id);
  const { data } = await db.from("international_healthcare_brand_domain_jobs").select("*").eq("id", id).single();
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed." }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const action = cleanText(body?.action, 40) || "snapshot";
    const actor = await authorise(req, action);
    if (action === "snapshot") return json(req, { ok: true, ...(await snapshot(actor)) });
    if (action === "connection-status") {
      const requestId = crypto.randomUUID();
      const results = await availability("varadanexus", ["com", "in"], requestId);
      const pricing = { com: await catalogPrice("com", requestId, "INR"), in: await catalogPrice("in", requestId, "INR") };
      return json(req, { ok: true, tested: true, availability: results, pricing, capabilities: (await snapshot(actor)).capabilities });
    }
    if (action === "verify") return json(req, { ok: true, ...(await verifyCandidate(body?.candidate, requestedTlds(body?.tlds), actor, cleanText(body?.mode, 20) || "manual")) });
    if (action === "sync-candidates") return json(req, { ok: true, ...(await syncCandidates(body?.candidates, actor)) });
    if (action === "save-candidates") return json(req, { ok: true, ...(await saveCandidateRecords(body?.candidates, actor, body?.eventType)) });
    if (action === "save-workspace-state") return json(req, { ok: true, workspace: await saveWorkspaceState(body?.state, actor) });
    if (action === "create-job") return json(req, { ok: true, job: await createJob(body, actor) });
    if (action === "process-queue") return json(req, { ok: true, ...(await processQueue(actor)) });
    if (action === "job-status") {
      const { data } = await db.from("international_healthcare_brand_domain_jobs").select("*").eq("id", cleanText(body?.jobId, 64)).single();
      return json(req, { ok: true, job: data });
    }
    if (action === "job-control") return json(req, { ok: true, job: await jobControl(body, actor) });
    if (action === "history") {
      const id = candidateId(body?.candidateId);
      const [history, notifications, candidateEvents] = await Promise.all([
        db.from("international_healthcare_brand_domain_verifications").select("*").eq("document_slug", PROJECT_SLUG).eq("candidate_id", id).order("verified_at", { ascending: false }).limit(100),
        db.from("international_healthcare_brand_domain_notifications").select("*").eq("document_slug", PROJECT_SLUG).eq("candidate_id", id).order("created_at", { ascending: false }).limit(50),
        db.from("international_healthcare_brand_candidate_events").select("id,event_type,actor_email,created_at,previous_record,current_record").eq("document_slug", PROJECT_SLUG).eq("candidate_id", id).order("created_at", { ascending: false }).limit(100),
      ]);
      return json(req, { ok: true, history: history.data ?? [], notifications: notifications.data ?? [], candidateEvents: candidateEvents.data ?? [] });
    }
    if (action === "update-settings") {
      if (!actor.isAdmin) throw new HttpError(403, "Administrator access is required.", "admin_required");
      const allowed = ["enabled", "shortlist_interval_hours", "approved_interval_hours", "active_interval_hours", "freshness_threshold_hours", "maximum_daily_requests", "batch_size", "preferred_currency", "price_change_threshold_percent", "monitoring_scope"];
      const update: Record<string, unknown> = { updated_by_app_user_id: actor.appUserId, updated_by_dpr_account_id: actor.dprAccountId, updated_at: new Date().toISOString() };
      for (const key of allowed) if (Object.prototype.hasOwnProperty.call(body?.settings ?? {}, key)) update[key] = body.settings[key];
      const { data, error } = await db.from("international_healthcare_brand_domain_monitoring_settings").update(update).eq("document_slug", PROJECT_SLUG).select("*").single();
      if (error) throw new HttpError(422, "Monitoring settings are invalid.", "invalid_settings");
      return json(req, { ok: true, settings: data });
    }
    throw new HttpError(404, "Unknown domain intelligence action.", "unknown_action");
  } catch (error) {
    const typed = error instanceof HttpError ? error : new HttpError(500, "The domain intelligence request could not be completed.", "internal_error");
    console.error("hostinger-domain-intelligence", { code: typed.code, status: typed.status, message: typed.message });
    return json(req, { ok: false, error: typed.message, code: typed.code }, typed.status);
  }
});
