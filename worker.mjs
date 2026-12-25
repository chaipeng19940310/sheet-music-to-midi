import { checkoutHandoff } from "./lib/shipsite-checkout.mjs";
import analyticsConfig from "./lib/site-config.json" with { type: "json" };
import { handleShipsiteAuth } from "./lib/shipsite-auth.mjs";
import { handleShipsiteRelay } from "./lib/shipsite-relay.mjs";
const checkoutAnalytics = analyticsConfig.runtimePrivacy?.analytics !== "none";
// Sheet Music to MIDI — site Worker: static pages + /api routes (auth, pay, usage, contact).

const IS_DEV_HOST = (h) => {
  if (!h) return true;
  const host = h.replace(/:\d+$/, "");
  return host === "localhost" || host.endsWith(".localhost") || /^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host === "[::1]";
};

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
const err = (code, status) => json({ error: code }, status);

const enc = new TextEncoder();
async function sha256Hex(s) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const b64url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function hmacHex(key, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const randToken = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
const nowSec = () => Math.floor(Date.now() / 1000);

function cookieGet(req, name) {
  const h = req.headers.get("Cookie") || "";
  for (const part of h.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}
function cookieSet(name, value, maxAge, extra = "") {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Lax${extra ? "; " + extra : ""}`;
}

const TIER_PRICE = { teacher: { month: 799, year: 7900 }, studio: { month: 1499, year: 14900 } };
const PLAN_LIMITS = { free: { project: 1, monthly: null }, teacher: { project: 10, monthly: 60 }, studio: { project: 30, monthly: 200 } };
// GET /api/pay/plan answers "plans": every tier with the same limits the Worker enforces,
// so QA and the pages can read allowances from one source.
const PLAN_ANSWER = {
  free: { limits: { pages_per_project: PLAN_LIMITS.free.project, pages_per_month: PLAN_LIMITS.free.monthly, merged_export: false, merged_export_pages: 0, split_export: false, split_export_pages: 0, parts_per_score: 1, batch_exports_per_file: 0 } },
  teacher: { limits: { pages_per_project: PLAN_LIMITS.teacher.project, pages_per_month: PLAN_LIMITS.teacher.monthly, merged_export: true, merged_export_pages: PLAN_LIMITS.teacher.project, split_export: false, split_export_pages: 0, parts_per_score: 4, batch_exports_per_file: 1 } },
  "teacher-year": { limits: { pages_per_project: PLAN_LIMITS.teacher.project, pages_per_month: PLAN_LIMITS.teacher.monthly, merged_export: true, merged_export_pages: PLAN_LIMITS.teacher.project, split_export: false, split_export_pages: 0, parts_per_score: 4, batch_exports_per_file: 1 } },
  studio: { limits: { pages_per_project: PLAN_LIMITS.studio.project, pages_per_month: PLAN_LIMITS.studio.monthly, merged_export: true, merged_export_pages: PLAN_LIMITS.studio.project, split_export: true, split_export_pages: PLAN_LIMITS.studio.project, parts_per_score: 8, batch_exports_per_file: 8 } },
  "studio-year": { limits: { pages_per_project: PLAN_LIMITS.studio.project, pages_per_month: PLAN_LIMITS.studio.monthly, merged_export: true, merged_export_pages: PLAN_LIMITS.studio.project, split_export: true, split_export_pages: PLAN_LIMITS.studio.project, parts_per_score: 8, batch_exports_per_file: 8 } },
};

function sameOrigin(req) {
  const origin = req.headers.get("Origin");
  if (!origin) return true; // same-site fetch without Origin (e.g. form fallback)
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

// ---------- rate limiting (writes only; hashed subjects, short windows) ----------
async function rateLimit(env, scope, subject, max, windowSec) {
  if (!env.DB) return true;
  const t = nowSec();
  const ws = t - (t % windowSec);
  const sh = await sha256Hex(subject);
  try {
    await env.DB
      .prepare(
        `INSERT INTO rate_windows (scope, subject_hash, window_start, hits, expires_at) VALUES (?,?,?,?,?)
         ON CONFLICT(scope,subject_hash,window_start) DO UPDATE SET hits = hits + 1
         WHERE hits < ?`,
      )
      .bind(scope, sh, ws, 1, ws + 86400, max)
      .run();
    const row = await env.DB
      .prepare("SELECT hits FROM rate_windows WHERE scope=? AND subject_hash=? AND window_start=?")
      .bind(scope, sh, ws)
      .first();
    if ((row?.hits ?? 0) > max) return false;
    if (Math.random() < 0.05) await env.DB.prepare("DELETE FROM rate_windows WHERE expires_at < ?").bind(t).run();
    return true;
  } catch {
    return true; // a rate-limit failure must never block the free path
  }
}

const ip = (req) => req.headers.get("CF-Connecting-IP") || "unknown";

// ---------- Google sign-in ----------
const googleConnected = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

async function handleGoogleStart(req, env, url) {
  // Same-site destinations only: the page the visitor signed in from (the pricing page, a guide,
  // the home page) or the checkout they came from. Anything else — "//host", "/\host", a scheme —
  // falls back to the pricing page. Parsed first, so a sign-in that cannot even start still returns
  // the visitor to the page they tapped from, with a message, never to another page.
  let next = url.searchParams.get("next") || "/pricing/";
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) next = "/pricing/";
  if (!/^\/[A-Za-z0-9\-._~/?#=&%+:@]*$/.test(next)) next = "/pricing/";
  const backPath = next.startsWith("/api/pay/checkout")
    ? "/checkout/"
    : "/" + next.slice(1).split("?")[0].split("#")[0];
  if (!googleConnected(env)) {
    const acceptsHtml = (req.headers.get("Accept") || "").includes("text/html");
    if (acceptsHtml) {
      return new Response(null, {
        status: 302,
        headers: { Location: `${backPath}?signin=unavailable`, "Cache-Control": "no-store" },
      });
    }
    return err("google_auth_not_configured", 409);
  }
  // Every sign-in request is recorded here, where it really starts (owner: record every sign-in
  // request): a visitor who never comes back leaves the request itself, not just a bounce.
  await recordWorkerEvent(env, "signin_started", backPath, {
    method: "google",
    from: next.startsWith("/api/pay/checkout") ? "checkout" : "page",
  });
  const state = randToken(24);
  const nonce = randToken(16);
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", enc.encode(verifier)));
  // The visitor's browser token is generated here and HASHED here: the row must carry the hash of
  // the value the cookie is set to, or the callback can never match it (that was the
  // "invalid_state" every first sign-in hit).
  let browser = cookieGet(req, "smt_browser");
  if (!browser) browser = randToken(16);
  const setBrowser = cookieGet(req, "smt_browser") ? null : cookieSet("smt_browser", browser, 31536000);
  const browserHash = await sha256Hex(browser);
  await env.DB.prepare(
    "INSERT INTO auth_challenges (state_hash, browser_hash, nonce, verifier, next, expires_at) VALUES (?,?,?,?,?,?)",
  ).bind(await sha256Hex(state), browserHash, nonce, verifier, next, nowSec() + 1800).run();
  const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  auth.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  auth.searchParams.set("response_type", "code");
  auth.searchParams.set("scope", "openid email");
  auth.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
  auth.searchParams.set("state", state);
  auth.searchParams.set("nonce", nonce);
  auth.searchParams.set("code_challenge", challenge);
  auth.searchParams.set("code_challenge_method", "S256");
  const headers = { Location: auth.toString(), "Cache-Control": "no-store" };
  if (setBrowser) headers["Set-Cookie"] = setBrowser;
  return new Response(null, { status: 302, headers });
}

// base64url → bytes: "-" and "_" are alphabet characters (62/63), not padding, and atob needs the
// "=" padding back. Replacing "_" with "=" corrupted every id_token that contained one, which
// threw inside the callback and surfaced as {"error":"db_unavailable"} in the visitor's tab.
function b64urlBytes(s) {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + pad;
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
const b64urlText = (s) => new TextDecoder().decode(b64urlBytes(s));

async function verifyIdToken(env, idToken, nonce) {
  const certsRes = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!certsRes.ok) return null;
  const jwks = await certsRes.json();
  const [h, p, s] = String(idToken || "").split(".");
  if (!h || !p || !s) return null;
  let header;
  let payload;
  try {
    header = JSON.parse(b64urlText(h));
    payload = JSON.parse(b64urlText(p));
  } catch {
    return null;
  }
  // Google rotates its signing keys, so verify with the key the token's header names (keys[0] is
  // not always the signer) and fall back to every published key only when the header names none.
  const all = jwks.keys || [];
  const named = header.kid ? all.filter((k) => k.kid === header.kid) : [];
  const candidates = named.length ? named : all;
  const sig = b64urlBytes(s);
  const signed = enc.encode(`${h}.${p}`);
  let ok = false;
  for (const jwk of candidates) {
    try {
      const key = await crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );
      ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, signed);
    } catch {
      ok = false;
    }
    if (ok) break;
  }
  if (!ok) return null;
  if (payload.iss !== "https://accounts.google.com" && payload.iss !== "accounts.google.com") return null;
  if (payload.aud !== env.GOOGLE_CLIENT_ID) return null;
  if (nonce && payload.nonce !== nonce) return null;
  if (!payload.email_verified) return null;
  const t = nowSec();
  if (payload.exp < t || payload.iat < t - 600) return null;
  return payload;
}

async function handleGoogleCallback(req, env, url) {
  // The visitor gets here by navigating back from Google, so a failure has to land on a page of
  // the site with a readable message, never raw JSON in the browser tab.
  const wantsHtml = (req.headers.get("Accept") || "").includes("text/html");
  let returnPath = "/pricing/";
  const fail = async (code, status) => {
    // Every failed return is recorded with its reason: a sign-in that bounces back used to leave no
    // trace, so the only thing measurable was "clicked, came back, still not signed in". The write
    // is awaited: a promise left floating when the redirect is returned may never run.
    await recordWorkerEvent(env, "signin_error", returnPath, { code, method: "google" });
    return wantsHtml
      ? new Response(null, {
          status: 303,
          headers: { Location: `${returnPath}?signin=error`, "Cache-Control": "no-store" },
        })
      : err(code, status);
  };
  if (!googleConnected(env)) return fail("google_auth_not_configured", 409);
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const providerError = url.searchParams.get("error");
  if (!state || (!code && !providerError)) return fail("invalid_state", 400);
  const stateHash = await sha256Hex(state);
  const challenge = await env.DB.prepare("SELECT * FROM auth_challenges WHERE state_hash=?").bind(stateHash).first();
  if (!challenge || challenge.expires_at < nowSec()) return fail("invalid_state", 400);
  // The browser cookie is a second check on a state that is already single-use, unguessable and
  // PKCE-bound: enforce it when the browser sent one, and let a browser that stores no cookie through.
  const browserCookie = cookieGet(req, "smt_browser");
  // The state is the real protection: unguessable, single-use, PKCE-bound and short-lived. The
  // browser cookie is only a second signal, and refusing on it bounced real phone visitors: two
  // taps on "Sign in with Google" mint two challenges whose cookies race, so the challenge Google
  // comes back with can point at a cookie the browser no longer has — the visitor landed on
  // /pricing/?signin=error with no signed-in state. Record the mismatch, never fail the sign-in.
  const browserMismatch = Boolean(browserCookie) && challenge.browser_hash !== (await sha256Hex(browserCookie));
  const del = await env.DB.prepare("DELETE FROM auth_challenges WHERE state_hash=?").bind(stateHash).run();
  if (!del.meta.changes) return fail("invalid_state", 400);
  // Name the page the visitor really signed in from (the pricing page, a guide, the home page) in
  // the login event, and keep the checkout's own destination for a buy click that needed sign-in.
  if (challenge.next?.startsWith("/api/pay/checkout")) returnPath = "/checkout/";
  else if (challenge.next?.startsWith("/")) returnPath = challenge.next.split("?")[0];
  if (providerError) return fail("login_denied", 403);
  let tokenRes;
  try {
    tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        code,
        grant_type: "authorization_code",
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        code_verifier: challenge.verifier,
      }),
    });
  } catch {
    return fail("google_unavailable", 502);
  }
  if (!tokenRes.ok) return fail("google_unavailable", 502);
  const tokens = await tokenRes.json();
  const idp = await verifyIdToken(env, tokens.id_token, challenge.nonce);
  if (!idp) return fail("login_denied", 403);
  // The live users table declares created_at and updated_at NOT NULL, so an INSERT that omitted
  // them threw on every sign-in and the catch-all answered {"error":"db_unavailable"}. Write both.
  // RETURNING id: sessions.user_id references users(id), so use the id the row really has (an
  // account created by an older code version could carry another one) instead of assuming it.
  const stamp = new Date().toISOString();
  const subHash = await sha256Hex(idp.sub);
  let userId;
  try {
    await env.DB
      .prepare(
        `INSERT INTO users (id, google_sub, email, created_at, updated_at) VALUES (?,?,?,?,?)
         ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email, updated_at=excluded.updated_at`,
      )
      .bind(subHash, idp.sub, idp.email, stamp, stamp)
      .run();
    // Read the id back instead of relying on RETURNING: the row may have been created by an older
    // code version with another id, and sessions.user_id must point at the id the row really has.
    const row = await env.DB.prepare("SELECT id FROM users WHERE google_sub=?").bind(idp.sub).first();
    userId = row?.id;
  } catch (e) {
    // Log what the database actually refused: a bare db_unavailable hid this bug for two releases.
    console.error("signin_user_write", e && (e.message || String(e)));
    return fail("db_unavailable", 503);
  }
  if (!userId) return fail("db_unavailable", 503);
  const token = randToken(32);
  await env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND kind='login'").bind(userId).run();
  await env.DB
    .prepare("INSERT INTO sessions (token_hash, user_id, kind, expires_at) VALUES (?,?,?,?)")
    .bind(await sha256Hex(token), userId, "login", nowSec() + 2592000)
    .run();
  let dest = challenge.next || "/pricing/";
  // A single-use OAuth challenge can reach this point only after its session was persisted, so
  // "login" is recorded here and nowhere else — a visitor who bounces back failed and records
  // "signin_error" instead.
  await recordWorkerEvent(env, "login", returnPath, {
    method: "google",
    browser_cookie: browserMismatch ? "mismatch" : "ok",
  });
  // Every destination says in its URL that the sign-in just finished — the pricing page as much as
  // the checkout — so the page the visitor lands on can show the signed-in state instead of
  // looking exactly as it did before they went to Google.
  dest += `${dest.includes("?") ? "&" : "?"}signed_in=1`;
  return new Response(null, {
    status: 303,
    headers: {
      Location: dest,
      "Set-Cookie": cookieSet("smt_session", token, 2592000),
      "Cache-Control": "no-store",
    },
  });
}

async function userFromSession(req, env) {
  if (!env.DB) return null;
  const ownToken = cookieGet(req, "smt_session");
  if (ownToken) {
    const row = await env.DB
      .prepare("SELECT s.user_id, s.expires_at, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash=? AND s.kind='login'")
      .bind(await sha256Hex(ownToken)).first();
    if (row && row.expires_at >= nowSec()) return { id: row.user_id, email: row.email };
  }
  const qaToken = cookieGet(req, "shipsite_session");
  if (!qaToken) return null;
  const row = await env.DB
    .prepare("SELECT user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash=?")
    .bind(await sha256Hex(qaToken)).first();
  if (!row || Date.parse(row.expires_at) <= Date.now()) return null;
  return { id: row.user_sub, email: row.user_email };
}

async function buyerFromCookie(req, env) {
  const token = cookieGet(req, "smt_buyer");
  if (!token || !env.DB) return null;
  const row = await env.DB
    .prepare(
      "SELECT s.user_id, s.expires_at, p.stripe_customer FROM sessions s LEFT JOIN plans p ON p.user_id = s.user_id WHERE s.token_hash=? AND s.kind='buyer'",
    )
    .bind(await sha256Hex(token))
    .first();
  if (!row || row.expires_at < nowSec()) return null;
  return { userId: row.user_id, customer: row.stripe_customer };
}

// ---------- Stripe ----------
const stripeKey = (env) => {
  if (env.ENVIRONMENT === "production") return env.PAYMENT_SECRET_KEY || null;
  return env.PAYMENT_TEST_SECRET_KEY || null;
};
async function stripe(env, path, params) {
  const key = stripeKey(env);
  if (!key) return { error: "stripe_not_connected" };
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": params.get("client_reference_id") || undefined,
    },
    body: params,
  });
  const data = await res.json();
  if (!res.ok) return { error: "stripe_unavailable", detail: data?.error?.code, message: data?.error?.message };
  return { data };
}
async function stripeGet(env, path) {
  const key = stripeKey(env);
  if (!key) return { error: "stripe_not_connected" };
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) return { error: "stripe_unavailable" };
  return { data: await res.json() };
}

async function checkoutFailure(req, state, code, status, env) {
  // Every checkout failure is recorded with its reason beside the visitor's own notice. Awaited:
  // a floating write after the response is returned can be cut off before it lands.
  if (env) await recordWorkerEvent(env, "checkout_error", "/pricing/", { reason: code === "stripe_unavailable" ? "timeout_or_network" : "other", ...checkoutFlags(req, env) });
  return (req.headers.get("Accept") || "").includes("text/html")
    ? seeOther(`/pricing/?checkout=${state}`)
    : err(code, status);
}

function checkoutFlags(req, env) {
  return {
    ...(req.headers.has("x-shipsite-probe") ? { probe: 1 } : {}),
    ...(env.ENVIRONMENT !== "production" ? { test: true } : {}),
  };
}

// The page the buyer pressed buy on, so cancel returns there instead of a separate page.
// Same-origin path with its query (their billing choice stays in the URL); anything that
// is not a usable same-site page path falls back to the pricing page.
function cancelBackPath(req) {
  const ref = req.headers.get("Referer") || "";
  try {
    const u = new URL(ref);
    if ((u.protocol === "https:" || IS_DEV_HOST(u.host)) && u.pathname.startsWith("/") && !u.pathname.startsWith("//")) {
      if (!u.pathname.startsWith("/api/")) return u.pathname + u.search;
    }
  } catch { /* no usable referer */ }
  return "/pricing/";
}

async function handleCheckout(req, env, url) {
  // accept both the contract query (tier/period/trial) and the page links (?plan=teacher-year)
  const q = url.searchParams;
  let tier = q.get("tier");
  let period = q.get("period");
  const trial = q.get("trial") === "1";
  const plan = q.get("plan");
  if (["plan", "tier", "period", "trial"].some(key => q.getAll(key).length > 1)) return err("invalid_offer", 400);
  if (plan !== null) {
    const match = /^(teacher|studio)(-year)?$/.exec(plan);
    if (!match) return err("invalid_offer", 400);
    const billing = match[2] ? "year" : "month";
    if ((tier !== null && tier !== match[1]) || (period !== null && period !== billing)) return err("invalid_offer", 400);
    tier = match[1];
    period = billing;
  }
  if (!Object.hasOwn(TIER_PRICE, tier) || (period !== "month" && period !== "year")) {
    await recordWorkerEvent(env, "checkout_error", "/pricing/", { reason: "invalid_plan", ...checkoutFlags(req, env) });
    return err("invalid_offer", 400);
  }
  if (trial && !(tier === "teacher" && period === "month")) {
    await recordWorkerEvent(env, "checkout_error", "/pricing/", { reason: "invalid_plan", ...checkoutFlags(req, env) });
    return err("invalid_offer", 400);
  }
  if (env.ENVIRONMENT === "production" && env.SALES_ENABLED !== "1") return err("sales_disabled", 403);

  const user = await userFromSession(req, env);
  const planId = period === "year" ? `${tier}-year` : tier;
  const tags = new URLSearchParams();
  if (checkoutAnalytics) {
    for (const key of ["offer", "variant", "moment", "sfr"]) {
      const value = q.get(key);
      if (!value || !/^[a-z0-9][a-z0-9_.-]{0,39}$/.test(value)) continue;
      if (key === "moment" && !["wait", "limit", "result", "export", "return", "page"].includes(value)) continue;
      if (key === "sfr" && !/^[a-f0-9]{16}$/.test(value)) continue;
      tags.set(key, value);
    }
  }
  const attribution = {
    plan_id: planId, offer_id: tags.get("offer") || planId,
    variant: tags.get("variant") ?? undefined, moment: tags.get("moment") ?? undefined,
    ref: tags.get("sfr") ?? undefined, page_ref: tags.get("sfr") ?? undefined,
    ...checkoutFlags(req, env),
  };
  // Every buy click is recorded before anything can bounce it — the sign-in detour, an error, or a
  // tab the visitor closed — so the checkout path is measurable from the first click on.
  await recordWorkerEvent(env, "checkout_requested", "/pricing/", {
    tier,
    interval: period,
    trial,
    ...attribution,
  });
  if (!user) {
    await recordWorkerEvent(env, "checkout_login_required", "/pricing/", attribution);
    if (!googleConnected(env)) {
      // Google sign-in is not configured yet: never hand a visitor raw JSON.
      // Send them to the checkout page, which explains the state in plain words.
      return new Response(null, {
        status: 303,
        headers: { Location: "/checkout/?signin=unavailable", "Cache-Control": "no-store" },
      });
    }
    const next = `/api/pay/checkout?tier=${tier}&period=${period}${trial ? "&trial=1" : ""}${tags.size ? `&${tags}` : ""}`;
    return new Response(null, { status: 302, headers: { Location: `/api/auth/google/start?next=${encodeURIComponent(next)}`, "Cache-Control": "no-store" } });
  }
  // payment keys missing: send the buyer to a page that says so, never raw JSON
  if (!stripeKey(env)) return seeOther("/pricing/?checkout=checkoutUnavailable");
  if (!(await rateLimit(env, "checkout", user.id, 10, 600))) return checkoutFailure(req, "checkoutBusy", "rate_limited", 429, env);

  // The unique open-order index includes stale sessions. Keep their binding
  // for delayed Stripe completion, but release the slot before creating another.
  await env.DB.prepare(
    "UPDATE orders SET status='expired' WHERE user_id=? AND status='open' AND (expires_at IS NULL OR expires_at<=?)",
  ).bind(user.id, nowSec()).run();
  const open = await env.DB.prepare(
    "SELECT * FROM orders WHERE user_id=? AND status='open'",
  ).bind(user.id).first();
  if (open) {
    if (open.tier === tier && open.period === period && open.stripe_session && open.trial_requested === (trial ? 1 : 0)) {
      const existing = await stripeGet(env, `checkout/sessions/${open.stripe_session}`);
      if (existing.error) return seeOther("/pricing/?checkout=checkoutUnavailable");
      if (existing.data.status === "complete") return seeOther(`/api/pay/return?session_id=${encodeURIComponent(open.stripe_session)}`);
      if (existing.data.status === "open" && existing.data.url) return seeOther(existing.data.url);
    }
    await env.DB.prepare("UPDATE orders SET status='abandoned' WHERE id=? AND status='open'").bind(open.id).run();
  }
  const amount = TIER_PRICE[tier][period];
  const orderId = crypto.randomUUID();
  const params = new URLSearchParams();
  params.set("mode", "subscription");
  params.set("success_url", `${url.origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`);
  // A buyer who leaves Stripe comes back to the page they pressed buy on, with the
  // canceled line and a try-again link for the same plan and price (?checkout=canceled&plan=<tier id>).
  const back = cancelBackPath(req);
  params.set(
    "cancel_url",
    `${url.origin}${back}${back.includes("?") ? "&" : "?"}checkout=canceled&plan=${encodeURIComponent(plan || `${tier}-${period === "year" ? "year" : "month"}`)}`,
  );
  params.set("client_reference_id", orderId);
  params.set("line_items[0][quantity]", "1");
  const priceId = env[`PRICE_${tier.toUpperCase()}_${period.toUpperCase()}`];
  if (!priceId) return checkoutFailure(req, "checkoutUnavailable", "price_not_configured", 503, env);
  params.set("line_items[0][price]", priceId);
  const tierTag = planId;
  params.set("metadata[shipsite_project_id]", env.SHIPSITE_PROJECT_ID || "");
  params.set("metadata[shipsite_order_id]", orderId);
  params.set("metadata[shipsite_tier_id]", tierTag);
  params.set("subscription_data[metadata][shipsite_project_id]", env.SHIPSITE_PROJECT_ID || "");
  params.set("subscription_data[metadata][shipsite_order_id]", orderId);
  params.set("subscription_data[metadata][shipsite_tier_id]", tierTag);
  // Stripe picks the payment methods itself (cards, Apple Pay, Google Pay, Link),
  // so no payment_method_types list is sent. Recovery does not grant consent;
  // Stripe does not support promotions collection in this account's country.
  params.set("after_expiration[recovery][enabled]", "true");
  if (trial) {
    const firstOrder = await env.DB
      .prepare("SELECT 1 FROM orders WHERE user_id=? AND status IN ('completed','paid') LIMIT 1")
      .bind(user.id)
      .first();
    if (firstOrder) return checkoutFailure(req, "trialUsed", "trial_unavailable", 409, env);
    params.set("subscription_data[trial_period_days]", "7");
  }
  if (checkoutAnalytics) {
    for (const [key, value] of Object.entries({ plan: planId, offer: attribution.offer_id, variant: attribution.variant, moment: attribution.moment, ref: attribution.ref })) {
      if (value) params.set(`metadata[shipsite_${key}]`, value);
    }
  }
  const res = await stripe(env, "checkout/sessions", params);
  if (res.error === "stripe_unavailable") {
    return checkoutFailure(req, "checkoutUnavailable", "stripe_unavailable", 502, env);
  }
  if (res.error) return checkoutFailure(req, "checkoutUnavailable", res.error, res.error === "stripe_not_connected" ? 503 : 502, env);
  const session = res.data;
  if (!session?.id || typeof session.url !== "string" || !URL.canParse(session.url) || new URL(session.url).protocol !== "https:") {
    return checkoutFailure(req, "checkoutUnavailable", "invalid_checkout", 502, env);
  }
  await env.DB.prepare(
    "INSERT INTO orders (id, user_id, tier, period, trial_requested, amount_cents, status, stripe_session, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
  ).bind(orderId, user.id, tier, period, trial ? 1 : 0, amount, "open", session.id, nowSec() + 86400, nowSec()).run();
  await recordWorkerEvent(env, "checkout_started", "/checkout/", {
    ...attribution,
    order_id: session.id,
    provider: "stripe",
    tier,
    interval: period,
    amount_usd: amount / 100,
    ...checkoutFlags(req, env),
  });
  return new Response(null, { status: 303, headers: { Location: session.url, "Cache-Control": "no-store" } });
}

// The verified return and the signed webhook can arrive in either order.
// Claim a session once and commit its grant with the receipt, or retry all three.
async function completeCheckout(env, order, session, eventId) {
  if (!["open", "expired"].includes(order.status) || !session.customer || !session.subscription ||
      !["paid", "no_payment_required"].includes(session.payment_status)) return;
  const key = `checkout:${session.id}`;
  const t0 = nowSec();
  const period = order.trial_requested ? 604800 : order.period === "year" ? 31536000 : 2592000;
  const receipt = id => env.DB.prepare("INSERT INTO pay_event_receipts (event_id, applied_at) VALUES (?,?)").bind(id, t0);
  try {
    await env.DB.batch([
      receipt(key),
      ...(eventId ? [receipt(eventId)] : []),
      env.DB.prepare("UPDATE orders SET status='completed', stripe_customer=?, stripe_subscription=? WHERE id=?")
        .bind(session.customer, session.subscription, order.id),
      env.DB.prepare(`INSERT INTO plans (user_id, stripe_customer, stripe_subscription, tier, period, status, anchor_at, valid_from, valid_until, cancel_at_end, version)
               VALUES (?,?,?,?,?,?,?,?,?,?,1)
               ON CONFLICT(user_id) DO UPDATE SET stripe_customer=excluded.stripe_customer, stripe_subscription=excluded.stripe_subscription,
                 tier=excluded.tier, period=excluded.period, status=excluded.status, anchor_at=excluded.anchor_at,
                 valid_from=excluded.valid_from, valid_until=excluded.valid_until, cancel_at_end=0, version=plans.version+1`)
        .bind(order.user_id, session.customer, session.subscription, order.tier, order.period,
          order.trial_requested ? "trialing" : "active", t0, t0, t0 + period, 0),
    ]);
  } catch (error) {
    if (await env.DB.prepare("SELECT 1 FROM pay_event_receipts WHERE event_id=?").bind(key).first()) return;
    throw error;
  }
  await recordWorkerEvent(env, "purchase", "/checkout/", {
    plan: `${order.tier}-${order.period}`, tier: order.tier, interval: order.period,
    amount_usd: Number(session.amount_total ?? order.amount_cents ?? 0) / 100,
    location: "checkout_return",
  });
}

async function handleReturn(req, env, url) {
  const sessionId = url.searchParams.get("session_id") || "";
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) return err("invalid_session", 400);
  if (!stripeKey(env)) return err("stripe_not_connected", 503);
  const user = await userFromSession(req, env);
  const buyer = await buyerFromCookie(req, env);
  if (!user && !buyer) return err("sign_in_required", 401);
  const res = await stripeGet(env, `checkout/sessions/${sessionId}`);
  if (res.error) return err(res.error, 502);
  const session = res.data;
  const order = await env.DB.prepare("SELECT * FROM orders WHERE stripe_session=?").bind(sessionId).first();
  if (!order) return err("order_not_found", 404);
  const owner = user?.id || buyer?.userId;
  if (order.user_id !== owner) return err("order_not_found", 404);
  if (session.client_reference_id !== order.id) return err("order_not_found", 404);
  if (session.status !== "complete") {
    return new Response(null, { status: 303, headers: { Location: "/checkout/?canceled=1" } });
  }
  await completeCheckout(env, order, session);
  const granted = await env.DB.prepare("SELECT 1 FROM orders WHERE id=? AND user_id=? AND status='completed'")
    .bind(order.id, owner).first();
  if (!granted) return err("payment_pending", 409);
  // Broker-only buyers retain their authenticated session without a local users row.
  const buyerToken = randToken(32);
  const inserted = await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, kind, expires_at) SELECT ?, id, 'buyer', ? FROM users WHERE id=?")
    .bind(await sha256Hex(buyerToken), nowSec() + 2592000, owner)
    .run();
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/?checkout=success",
      ...(inserted.meta?.changes ? { "Set-Cookie": cookieSet("smt_buyer", buyerToken, 2592000) } : {}),
      "Cache-Control": "no-store",
    },
  });
}

// webhook: verify the signature over the raw bytes FIRST — a bad signature is a
// refusal (400), never a server failure, and must be answered before any
// key/DB availability check so the provider never retries an unverifiable event.
// /api/auth/me — the session contract shared with the Shipsite auth mount:
// an unexpired row in shipsite_sessions (broker sessions) or sessions
// (the site's own Google login) answers
// {signedIn:true,user:{email,name,picture},plan,subscription}; everything
// else is 200 {signedIn:false}. Existing rows in both tables stay valid.
async function handleSessionMe(req, env) {
  if (!env.DB) return json({ signedIn: false }, 401);
  try {
    const user = await userFromSession(req, env);
    if (!user) return json({ signedIn: false, user: null }, 200);
    let name = null;
    let picture = null;
    try {
      const identity = await env.DB
        .prepare("SELECT name, picture FROM shipsite_auth_identities WHERE user_sub=? OR LOWER(email)=LOWER(?) ORDER BY updated_at_ms DESC LIMIT 1")
        .bind(String(user.id), String(user.email || "")).first();
      if (identity) { name = identity.name || null; picture = identity.picture || null; }
    } catch { /* the broker identity table may not exist yet */ }
    if (!name && user.email) name = user.email.split("@")[0];
    // broker sessions carry the Google sub as user.id, so the entitlement row
    // is resolved through the site user's email as well as its id
    const planRow = await env.DB
      .prepare("SELECT p.tier, p.status, p.valid_until, p.stripe_subscription FROM plans p LEFT JOIN users u ON u.id = p.user_id WHERE p.user_id=? OR LOWER(u.email)=LOWER(?) ORDER BY p.valid_until DESC LIMIT 1")
      .bind(String(user.id), String(user.email || "")).first();
    const active = Boolean(planRow && planRow.valid_until > nowSec() && ["active", "trialing"].includes(String(planRow.status)));
    return json({
      signedIn: true,
      user: { email: user.email, name, picture },
      plan: active && planRow.tier ? String(planRow.tier) : "free",
      subscription: Boolean(active && planRow && planRow.stripe_subscription),
    });
  } catch {
    return json({ signedIn: false }, 401);
  }
}

async function handleWebhook(req, env) {
  const sigHeader = req.headers.get("Stripe-Signature") || "";
  const parts = Object.fromEntries(sigHeader.split(",").map((p) => p.split("=")));
  const t = parts.t;
  const given = parts.v1;
  const body = await req.text();
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !t || !given) return err("invalid_signature", 400);
  const expected = await hmacHex(secret, `${t}.${body}`);
  if (expected !== given || Math.abs(nowSec() - parseInt(t, 10)) > 300) return err("invalid_signature", 400);
  let event;
  try {
    event = JSON.parse(body);
  } catch {
    return err("invalid_event", 400);
  }
  if (!event.id || !event.type) return err("invalid_event", 400);
  try {
    await fulfillStripeEvent(event, env);
  } catch {
    // a failed write is answered retryable; the provider redelivers the event
    return err("sync_retry", 503);
  }
  return new Response(null, { status: 204 });
}

// Shared fulfillment of an ALREADY VERIFIED Stripe event — no Stripe-Signature
// or OWNER_RELAY_SECRET check in here: the site webhook verifies
// STRIPE_WEBHOOK_SECRET before calling, and lib/shipsite-relay.mjs verifies the
// owner relay before calling. Dedupes by Stripe event id AND by checkout
// effect (the checkout:<session> receipt inside completeCheckout), shared by
// both intake paths. Reports {received:true} only after the DB writes commit;
// throws on failure so every caller answers a retryable failure.
async function fulfillStripeEvent(event, env) {
  if (!env.DB) throw new Error("db_unavailable");
  if (!event.id || !event.type) return { received: true };
  const obj = event.data?.object || {};
  const customerId = obj.customer || null;
  const subscriptionId = obj.subscription || obj.id || null;
  const apply = async (fn) => {
    // dedupe by Stripe event id: an event already applied (by the site webhook
    // or the owner relay, whichever delivered it first) runs no effect again
    const seen = await env.DB.prepare("SELECT 1 AS x FROM pay_event_receipts WHERE event_id=?").bind(event.id).first();
    if (seen) return false;
    await env.DB.prepare("INSERT INTO pay_event_receipts (event_id, applied_at) VALUES (?,?)").bind(event.id, nowSec()).run();
    await fn();
    return true;
  };
  try {
    if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type) && obj.status === "complete") {
      const order = await env.DB.prepare("SELECT * FROM orders WHERE stripe_session=?").bind(obj.id).first();
      if (order) await completeCheckout(env, order, obj, event.id);
    } else if (event.type === "charge.refunded") {
      await apply(() =>
        env.DB.prepare("UPDATE plans SET status='canceled', cancel_at_end=1, version=version+1 WHERE stripe_customer=?").bind(customerId).run(),
      );
      await recordWorkerEvent(env, "refund", "/checkout/", {
        amount_usd: Number(obj.amount_refunded ?? obj.amount ?? 0) / 100,
        location: "refund",
      });
    } else if (event.type === "customer.subscription.deleted") {
      await apply(() =>
        env.DB.prepare("UPDATE plans SET status='canceled', valid_until=MIN(valid_until, ?), cancel_at_end=1, version=version+1 WHERE stripe_subscription=?")
          .bind(nowSec(), subscriptionId).run(),
      );
    } else if (event.type === "customer.subscription.updated") {
      const status = obj.status === "active" ? "active" : obj.status === "trialing" ? "trialing" : "past_due";
      const cancelAtEnd = obj.cancel_at_period_end ? 1 : 0;
      await apply(() =>
        env.DB.prepare("UPDATE plans SET status=?, cancel_at_end=?, version=version+1 WHERE stripe_subscription=?")
          .bind(status, cancelAtEnd, subscriptionId).run(),
      );
    } else if (event.type === "invoice.paid" && obj.paid) {
      const plan = subscriptionId
        ? await env.DB.prepare("SELECT * FROM plans WHERE stripe_subscription=?").bind(subscriptionId).first()
        : null;
      if (plan && obj.billed_at) {
        const period = plan.period === "year" ? 31536000 : 2592000;
        const anchor = plan.anchor_at;
        // month window from the subscription anchor; short months clip to the month end
        let until = anchor;
        const d = new Date(anchor * 1000);
        while (until <= nowSec()) {
          d.setUTCMonth(d.getUTCMonth() + 1);
          until = Math.floor(d.getTime() / 1000);
        }
        void period;
        await apply(() =>
          env.DB.prepare("UPDATE plans SET status='active', valid_until=?, cancel_at_end=0, version=version+1 WHERE stripe_subscription=?")
            .bind(until, subscriptionId).run(),
        );
      } else {
        await apply(() => Promise.resolve());
      }
    } else if (event.type === "invoice.payment_failed") {
      await apply(() =>
        env.DB.prepare("UPDATE plans SET status='past_due', version=version+1 WHERE stripe_subscription=?").bind(subscriptionId).run(),
      );
    } else {
      return { received: true };
    }
    return { received: true };
  } catch (error) {
    throw error;
  }
}


// ---------- plan state ----------
function planWindow(plan, t) {
  if (!plan) return { monthly_limit: null, remaining: null, resets_at: null, status: "free", tier: "free", period: null, valid: false };
  const valid = plan.valid_until > t;
  let windowStart = plan.valid_from;
  let windowEnd = plan.valid_until;
  // trial: a 7-day window with its own 60-page allowance
  if (plan.status === "trialing") {
    windowStart = plan.valid_from;
    windowEnd = plan.valid_from + 604800;
  }
  return { plan, valid, windowStart, windowEnd };
}

async function handlePlan(req, env) {
  const t = nowSec();
  const user = await userFromSession(req, env);
  if (!user || !env.DB) {
    return json({
      tier: "free", plan: "free", status: "free", period: null, project_limit: 1, monthly_limit: null,
      limits: PLAN_ANSWER.free.limits,
      remaining: null, resets_at: null, merged_export: false, split_export: false, pending: false,
      plans: PLAN_ANSWER,
    });
  }
  const plan = await env.DB.prepare("SELECT * FROM plans WHERE user_id=?").bind(user.id).first();
  const w = planWindow(plan, t);
  let remaining = null;
  let resets_at = null;
  let monthly_limit = null;
  let status = "free";
  let tier = "free";
  let period = null;
  if (plan && (w.valid || plan.status === "trialing")) {
    tier = plan.tier;
    period = plan.status === "trialing" ? "month" : plan.period;
    status = plan.valid_until > t ? plan.status : "free";
    monthly_limit = plan.status === "trialing" ? 60 : PLAN_LIMITS[plan.tier].monthly;
    const used = await env.DB
      .prepare("SELECT COALESCE(SUM(successful_pages),0) AS used FROM page_batches WHERE user_id=? AND window_start>=? AND window_start<?")
      .bind(user.id, w.windowStart, w.windowEnd).first();
    remaining = Math.max(0, monthly_limit - (used?.used || 0));
    resets_at = new Date(w.windowEnd * 1000).toISOString();
  }
  const pending = await env.DB
    .prepare("SELECT 1 FROM orders WHERE user_id=? AND status='open' AND expires_at>? LIMIT 1")
    .bind(user.id, t).first();
  return json({
    tier, plan: tier, status, period,
    project_limit: tier === "free" ? 1 : PLAN_LIMITS[tier].project,
    limits: PLAN_ANSWER[tier].limits,
    monthly_limit, remaining, resets_at,
    merged_export: tier === "teacher" || tier === "studio",
    split_export: tier === "studio",
    pending: Boolean(pending),
    plans: PLAN_ANSWER,
  });
}

async function handleUsage(req, env) {
  if (!sameOrigin(req)) return err("invalid_origin", 403);
  const user = await userFromSession(req, env);
  if (!user) return err("sign_in_required", 401);
  if (!(await rateLimit(env, "usage", user.id, 30, 60))) return err("rate_limited", 429);
  let body;
  try {
    body = await req.json();
  } catch {
    return err("invalid_counts", 400);
  }
  const keys = Object.keys(body || {}).sort();
  if (keys.join(",") !== "batch_key,project_pages,successful_pages") return err("invalid_counts", 400);
  const { batch_key, successful_pages, project_pages } = body;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(batch_key || "")) return err("invalid_counts", 400);
  if (!Number.isInteger(successful_pages) || successful_pages <= 0) return err("invalid_counts", 400);
  if (!Number.isInteger(project_pages) || project_pages < successful_pages) return err("invalid_counts", 400);

  const plan = await env.DB.prepare("SELECT * FROM plans WHERE user_id=?").bind(user.id).first();
  const t = nowSec();
  const w = planWindow(plan, t);
  const entitled = plan && (w.valid || (plan.status === "trialing" && plan.valid_from + 604800 > t));
  if (!entitled) return err("paid_plan_required", 403);
  const projectLimit = PLAN_LIMITS[plan.tier].project;
  if (project_pages > projectLimit) return err("project_limit", 409);
  const monthly = plan.status === "trialing" ? 60 : PLAN_LIMITS[plan.tier].monthly;
  const existing = await env.DB
    .prepare("SELECT * FROM page_batches WHERE user_id=? AND batch_key=?")
    .bind(user.id, batch_key).first();
  if (existing) {
    if (existing.successful_pages === successful_pages && existing.project_pages === project_pages) {
      return new Response(null, { status: 204 });
    }
    return err("batch_conflict", 409);
  }
  const used = await env.DB
    .prepare("SELECT COALESCE(SUM(successful_pages),0) AS used FROM page_batches WHERE user_id=? AND window_start>=? AND window_start<?")
    .bind(user.id, w.windowStart, w.windowEnd).first();
  if ((used?.used || 0) + successful_pages > monthly) return err("quota_exceeded", 409);
  await env.DB.prepare(
    "INSERT INTO page_batches (user_id, batch_key, window_start, successful_pages, project_pages, created_at) VALUES (?,?,?,?,?,?)",
  ).bind(user.id, batch_key, w.windowStart, successful_pages, project_pages, t).run();
  return new Response(null, { status: 204 });
}

function seeOther(location) {
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store" } });
}

async function handlePortal(req, env, url) {
  // a visitor-opened backend address must land on a human page, never raw JSON
  if (!stripeKey(env)) return seeOther("/pricing/?billing=unavailable");
  const user = await userFromSession(req, env);
  const buyer = await buyerFromCookie(req, env);
  let userId = user?.id || null;
  let customer = null;
  if (user && buyer) {
    if (buyer.userId !== user.id) return err("identity_mismatch", 403);
    customer = buyer.customer;
  } else if (user) {
    const plan = await env.DB.prepare("SELECT stripe_customer FROM plans WHERE user_id=?").bind(user.id).first();
    customer = plan?.stripe_customer || null;
  } else if (buyer) {
    userId = buyer.userId;
    customer = buyer.customer;
  } else {
    return seeOther("/pricing/?billing=signin");
  }
  if (!customer) return seeOther("/pricing/?billing=notfound");
  if (!(await rateLimit(env, "portal", userId, 10, 600))) return err("rate_limited", 429);
  const params = new URLSearchParams();
  params.set("customer", customer);
  params.set("return_url", `${url.origin}/pricing/`);
  const res = await stripe(env, "billing_portal/sessions", params);
  if (res.error) return err(res.error, 502);
  return new Response(null, { status: 303, headers: { Location: res.data.url, "Cache-Control": "no-store" } });
}

// ---------- contact ----------
async function handleContact(req, env) {
  if (!sameOrigin(req)) return err("invalid_origin", 403);
  if (!(await rateLimit(env, "contact", ip(req), 3, 600))) return err("rate_limited", 429);
  if (!(await rateLimit(env, "contact-day", ip(req), 10, 86400))) return err("rate_limited", 429);
  const ct = req.headers.get("Content-Type") || "";
  if (!ct.includes("application/json")) return err("unsupported_type", 415);
  const raw = await req.text();
  if (raw.length > 20 * 1024) return err("too_large", 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return err("invalid_message", 400);
  }
  const keys = Object.keys(body).sort();
  if (!["email", "message"].every((k) => keys.includes(k)) || keys.some((k) => !["email", "message", "request_id"].includes(k)))
    return err("invalid_message", 400);
  const email = String(body.email || "").trim();
  const message = String(body.message || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{1,}$/.test(email) || email.length > 254) return err("invalid_message", 400);
  if (message.length < 1 || message.length > 4000) return err("invalid_message", 400);
  const requestId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(body.request_id || ""))
    ? body.request_id
    : crypto.randomUUID();
  const existing = await env.DB.prepare("SELECT id FROM shipsite_contact_messages WHERE id=?").bind(requestId).first();
  if (existing) return json({ ok: true, stored: true, replay: true });
  const contentHash = await sha256Hex(`${email}\n${message}`);
  const dupe = await env.DB.prepare("SELECT id FROM shipsite_contact_messages WHERE content_hash=?").bind(contentHash).first();
  if (dupe) return json({ ok: true, stored: false, replay: true });
  await env.DB.prepare("INSERT INTO shipsite_contact_messages (id, email, message, content_hash, created_at) VALUES (?,?,?,?,?)")
    .bind(requestId, email, message, contentHash, nowSec()).run();
  return json({ ok: true, stored: true });
}

// ---------- events ----------
// The site's own event record (owner-accounts.md, "Events"): one row per visit
// and per key action, written by the browser's tracker and by this Worker.
const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const RESERVED_EVENTS = [
  // Recognition and MIDI export are local. Neither browser completion events
  // nor client-reported page counts prove delivery or a job's reserved access.
  "trial_task",
  "login",
  "signin_started",
  "signin_error",
  "purchase",
  "refund",
  "checkout_requested",
  "checkout_login_required",
  "checkout_started",
  "checkout_completed",
  "checkout_error",
];
const hex16 = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");

function cleanProps(props) {
  if (!props || typeof props !== "object" || Array.isArray(props)) return {};
  const out = {};
  for (const [k, v] of Object.entries(props)) {
    if (!/^[a-zA-Z0-9_]{1,30}$/.test(k)) continue;
    if (typeof v === "string") out[k] = v.slice(0, 200);
    else if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    else if (typeof v === "boolean") out[k] = v;
  }
  return out;
}

async function insertEvent(env, prefix, name, path, props) {
  // The existing primary key makes a repeated start for one order an atomic no-op.
  const id = prefix + (name === "checkout_started" ? (await sha256Hex(`checkout_started:${props.order_id}`)).slice(0,16) : hex16());
  await env.DB.prepare("INSERT OR IGNORE INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?,?,?,?,?)")
    .bind(
      id,
      name,
      String(path || "/").slice(0, 300),
      JSON.stringify(cleanProps(props)),
      Math.floor(Date.now() / 1000),
    )
    .run();
  return id;
}

// Verified auth and payment events are server-owned; an analytics failure
// must not interrupt the underlying sign-in or payment.
async function recordWorkerEvent(env, name, path, props) {
  if (!checkoutAnalytics && name.startsWith("checkout_")) return;
  try {
    if (name === "checkout_started") {
      const digest = await crypto.subtle.digest("SHA-256", enc.encode(props.order_id));
      props = { ...props, order_id: b64url(digest) };
    }
    await insertEvent(env, "evs_", name, path, props);
  } catch {
    /* best effort */
  }
}

async function handleEvents(req, env) {
  if (!(await rateLimit(env, "events", ip(req), 120, 60))) return json({ ok: true, stored: false });
  const ct = req.headers.get("Content-Type") || "";
  if (!ct.includes("application/json") && !ct.includes("text/plain")) return err("unsupported_type", 415);
  const raw = await req.text();
  if (raw.length > 4096) return err("too_large", 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return err("invalid_event", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return err("invalid_event", 400);
  const name = String(body.name || "");
  if (!EVENT_NAME_RE.test(name)) return err("invalid_event", 400);
  if (RESERVED_EVENTS.includes(name)) return err("reserved_event", 400);
  const path = typeof body.path === "string" && body.path.startsWith("/") ? body.path : "/";
  // A measurement beacon never fails the visitor's action: if the store is not
  // reachable (a local/development database without the migration), accept the
  // event and drop it instead of answering 5xx into the running tool.
  let stored = false;
  try {
    await insertEvent(env, "evt_", name, path, body.props);
    stored = true;
  } catch (e) {
    console.warn("event_not_stored", name, String(e && e.message ? e.message : e));
  }
  // Housekeeping: a visit record is kept for 90 days.
  if (Math.random() < 0.02) {
    const cutoff = Math.floor((Date.now() - 90 * 86400000) / 1000);
    try {
      await env.DB.prepare("DELETE FROM shipsite_events WHERE occurred_at < ?").bind(cutoff).run();
    } catch {
      /* best effort */
    }
  }
  // Beacon clients do not consume a response body.
  if (stored && req.headers.get("Sec-Fetch-Dest") === "empty" && req.headers.get("Sec-Fetch-Mode") === "no-cors") return new Response(null, {status:204});
  return json({ ok: true, stored });
}

/**
 * The site's own result count for the trust line beside an offer: rows from this site's event
 * record in the last 7 days, never an estimate. Zero is a real answer and is shown as one.
 */
async function handleResults(env) {
  const since = Math.floor((Date.now() - 7 * 86400000) / 1000);
  let rows;
  try {
    ({ results: rows } = await env.DB.prepare(
      "SELECT name, COUNT(*) AS n FROM shipsite_events WHERE occurred_at >= ? AND name IN ('task_complete', 'export') GROUP BY name"
    ).bind(since).all());
  } catch {
    return err("results_unavailable", 503);
  }
  const count = (name) => {
    const hit = (rows || []).find((row) => row.name === name);
    return hit ? Number(hit.n) || 0 : 0;
  };
  return json({
    ok: true,
    window_days: 7,
    scores: count("task_complete"),
    exports: count("export"),
    counted_at: new Date().toISOString(),
  });
}

// ---------- API router ----------
const handleApi = checkoutHandoff(routeApi);
async function routeApi(req, env) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "") || "/api";
  const method = req.method;
  const t = nowSec();
  if (!env.DB) return err("db_unavailable", 503);

  if (path === "/api/auth/config" && method === "GET") {
    return json({ sign_in_ready: googleConnected(env) });
  }
  if (path === "/api/auth/google/start" && method === "GET") {
    if (!(await rateLimit(env, "gstart", ip(req), 10, 600))) return err("rate_limited", 429);
    return handleGoogleStart(req, env, url);
  }
  if (path === "/api/auth/google/callback" && method === "GET") {
    return handleGoogleCallback(req, env, url);
  }
  if (path === "/api/auth/me" && method === "GET") {
    return handleSessionMe(req, env);
  }
  if (path === "/api/auth/logout" && (method === "POST" || method === "GET")) {
    if (method === "POST" && !sameOrigin(req)) return err("invalid_origin", 403);
    if (!(await rateLimit(env, "logout", ip(req), 20, 60))) return err("rate_limited", 429);
    const token = cookieGet(req, "smt_session");
    const buyer = cookieGet(req, "smt_buyer");
    const brokerToken = cookieGet(req, "shipsite_session");
    if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha256Hex(token)).run();
    if (buyer) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha256Hex(buyer)).run();
    if (brokerToken) {
      // broker row in shipsite_sessions: revoke by the SHA-256 of the cookie token
      try { await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash=?").bind(await sha256Hex(brokerToken)).run(); } catch { /* best-effort */ }
    }
    const headers = new Headers({ "Cache-Control": "no-store", Pragma: "no-cache" });
    for (const c of [cookieSet("smt_session", "", 0), cookieSet("smt_buyer", "", 0), cookieSet("shipsite_session", "", 0), cookieSet("shipsite_session_hint", "", 0)]) headers.append("Set-Cookie", c);
    // fetch callers get JSON; a browser navigation lands back on the home page
    const mode = (req.headers.get("sec-fetch-mode") || "").toLowerCase();
    const accept = (req.headers.get("accept") || "").toLowerCase();
    const wantsJson = mode !== "navigate" && mode !== "nested-navigate" && accept.includes("application/json") && !accept.includes("text/html");
    if (wantsJson) {
      headers.set("Content-Type", "application/json; charset=utf-8");
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
    }
    headers.set("Location", new URL(req.url).origin + "/");
    return new Response(null, { status: 303, headers });
  }
  if (path === "/api/pay/checkout" && method === "GET") {
    if (!(await rateLimit(env, "checkout-ip", ip(req), 10, 600))) return checkoutFailure(req, "checkoutBusy", "rate_limited", 429, env);
    return handleCheckout(req, env, url);
  }
  if (path === "/api/pay/return" && method === "GET") {
    return handleReturn(req, env, url);
  }
  if (path === "/api/pay/webhook" && method === "POST") {
    return handleWebhook(req, env);
  }
  if (path === "/api/pay/plan" && method === "GET") {
    return handlePlan(req, env);
  }
  if (path === "/api/pay/portal" && method === "GET") {
    return handlePortal(req, env, url);
  }
  if (path === "/api/pay/status" && method === "GET") {
    const key = stripeKey(env);
    return json({ keysBound: Boolean(key), mode: key && key.startsWith("sk_live_") ? "live" : "test" });
  }
  if (path === "/api/usage/pages" && method === "POST") {
    return handleUsage(req, env);
  }
  if (path === "/api/_site/events" && method === "POST") {
    return handleEvents(req, env);
  }
  if (path === "/api/_site/results" && method === "GET") {
    if (!(await rateLimit(env, "results", ip(req), 60, 60))) return err("rate_limited", 429);
    return handleResults(env);
  }
  if (path === "/api/_site/contact" && method === "POST") {
    return handleContact(req, env);
  }
  return err("not_found", 404);
}

// ---------- public host + retained style helpers ----------
// Production only: the www alias of the configured canonical host moves to the canonical host,
// for static public pages only — never API, auth, payment or preview hosts, never a URL carrying
// an OAuth/session token. Returns null (no redirect) for every uncertain or conflicting case.
export function publicHostRedirect(request, env) {
  if (env.SHIPSITE_ENVIRONMENT !== "production" || !["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  let site;
  try { site = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { return null; }
  if (site.protocol !== "https:" || site.port || site.pathname !== "/" || url.port || url.protocol !== "https:" ||
      !site.hostname.includes(".") || /(?:^|\.)(?:workers\.dev|pages\.dev|localhost)$/.test(site.hostname)) return null;
  const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : "www." + site.hostname;
  if (url.hostname !== twin || !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$|^\/(?:robots\.txt|sitemap\.xml)$/i.test(url.pathname) ||
      /\/(?:api|auth|oauth|callback|login|logout|sign-?in|sign-?up|account|billing|checkout|pay|payment|webhook|admin)(?:\/|$)/i.test(url.pathname) ||
      /(?:^|[?&])(?:code|token|state|session_id)=/i.test(url.search)) return null;
  url.hostname = site.hostname;
  return url.href;
}

// Production only: on a 404 for a public hashed CSS asset, restore the exact cached response for
// that same public URL (deployed files are immutable, so the cached copy is the right one);
// otherwise cache the freshly served public CSS for later. Cache trouble never blocks delivery.
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

// ---------- static + transport ----------
// Mounted platform answers (auth broker, payment relay) come from modules that
// build their own Responses (some via Response.redirect, whose headers are
// immutable), so the transport headers are re-applied on a fresh Response.
function withTransportHeaders(res, env) {
  const headers = new Headers(res.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  if (env.ENVIRONMENT === "production") headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  else headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(res.body, { status: res.status, headers });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const host = url.host;
    const isProduction = env.ENVIRONMENT === "production";
    const productionHost = env.NEXT_PUBLIC_SITE_URL ? new URL(env.NEXT_PUBLIC_SITE_URL).host : null;

    // Shipsite platform mounts (unified sign-in broker + payment relay) answer
    // first, before any site handler. With their bindings absent both return
    // null and every site route below serves unchanged; /api/auth/me,
    // /api/auth/logout and /api/pay/webhook still reach this file's own
    // handlers whenever the broker is not bound.
    const authResponse = await handleShipsiteAuth(request, env, { projectId: env.SHIPSITE_PROJECT_ID });
    if (authResponse?.status === 401 && new URL(request.url).pathname === "/api/auth/me" && request.method === "GET") return withTransportHeaders(Response.json({signedIn:false,user:null},{headers:{"Cache-Control":"no-store"}}),env);
    if (authResponse) return withTransportHeaders(authResponse, env);
    const relayResponse = await handleShipsiteRelay(request, env, {
      projectId: env.SHIPSITE_PROJECT_ID,
      fulfill: (event, e) => fulfillStripeEvent(event, e),
    });
    if (relayResponse) return withTransportHeaders(relayResponse, env);

    if (url.pathname.startsWith("/api/")) {
      let res;
      try {
        res = await handleApi(request, env);
      } catch (e) {
        // A thrown error is a bug in a handler, not a missing database: log it so it can be fixed
        // and answer with its own code, instead of blaming D1 for everything.
        console.error("api_error", url.pathname, e && (e.stack || e.message || String(e)));
        res = err("api_error", 500);
      }
      res.headers.set("X-Content-Type-Options", "nosniff");
      if (isProduction) res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
      return res;
    }

    // http → https (never for localhost / IP)
    if (url.protocol === "http:" && !IS_DEV_HOST(host)) {
      const https = new URL(url.toString());
      https.protocol = "https:";
      return new Response(null, {
        status: request.method === "GET" || request.method === "HEAD" ? 301 : 308,
        headers: { Location: https.toString() },
      });
    }
    // production: workers.dev host → the site's own domain
    if (isProduction && productionHost && host !== productionHost && !IS_DEV_HOST(host) && host.endsWith(".workers.dev")) {
      const target = new URL(url.toString());
      target.hostname = productionHost;
      return new Response(null, {
        status: 301,
        headers: { Location: target.toString() },
      });
    }
    // Keep the short policy URLs working without duplicating the canonical pages.
    if (request.method === "GET" || request.method === "HEAD") {
      const policyPath = /^\/cookies\/?$/.test(url.pathname) ? "/privacy/"
        : /^\/refund\/?$/.test(url.pathname) ? "/refund-policy/" : null;
      if (policyPath) {
        const headers = new Headers({ Location: policyPath + url.search });
        if (!isProduction) headers.set("X-Robots-Tag", "noindex, nofollow");
        return new Response(null, { status: 308, headers });
      }
    }
    // page URLs get their trailing slash (not /api, which is handled above)
    const isAsset = /^\/(_next|pdfjs|images|favicon|logo|indexnow-key)/.test(url.pathname) || /\.[A-Za-z0-9]+$/.test(url.pathname);
    if (!isAsset && !url.pathname.endsWith("/") && url.pathname !== "") {
      const target = new URL(url.toString());
      target.pathname += "/";
      return new Response(null, {
        status: 308,
        headers: { Location: target.pathname + target.search },
      });
    }

    // Static public pages on the www alias of the canonical production host move to the
    // canonical host. This runs after the custom routes above; publicHostRedirect itself
    // refuses API/auth/payment paths, token-carrying queries, non-https and the preview.
    const publicRedirect = publicHostRedirect(request, env);
    if (publicRedirect) return Response.redirect(publicRedirect, 301);

    const assetRequest = new Request(url.toString(), request);
    // A bodyless 304 would replace the cached page's CSP with an empty hash list.
    if (url.pathname.endsWith("/") || url.pathname.endsWith(".html")) {
      assetRequest.headers.delete("If-None-Match");
      assetRequest.headers.delete("If-Modified-Since");
    }
    let res = await env.ASSETS.fetch(assetRequest);
    // Production only: on a 404 for a public hashed CSS file, the cached copy of the exact
    // same URL is restored instead. Awaited before the security headers below are applied,
    // so a restored 200 skips the 404 page substitution and keeps every header from it.
    res = await retainedStyle(request, res, env, ctx);
    const ct = res.headers.get("Content-Type") || "";
    const isHtml = ct.includes("text/html");
    const status = res.status;
    let body = res.body;
    const headers = new Headers(res.headers);
    if (status === 404) {
      // serve the site's own 404.html for unknown page URLs.
      // The assets binding maps /404 to 404.html (html_handling), answering with the page's status itself.
      const nf = await env.ASSETS.fetch(new Request("https://assets.local/404"));
      if (nf.status === 200 || nf.status === 404) {
        body = nf.body;
        headers.set("Content-Type", "text/html; charset=utf-8");
      }
    }
    headers.set("X-Content-Type-Options", "nosniff");
    if (url.pathname.startsWith("/_next/static/")) headers.set("Cache-Control", "public, max-age=31536000, immutable");
    if (isProduction) {
      headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
      headers.set("X-Frame-Options", "DENY");
    } else {
      headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    if (isHtml || headers.get("Content-Type")?.includes("text/html")) {
      // Authorize only the inline scripts in this static export (including Next hydration).
      const hashes = new Set();
      if (body) {
        const html = await new Response(body).text();
        body = html;
        headers.delete("Content-Encoding");
        headers.delete("Content-Length");
        for (const [, code] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
          if (!code) continue;
          const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code.replace(/\r\n?/g, "\n")));
          hashes.add(`'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`);
        }
      }
      headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
      headers.set("Content-Security-Policy",
        "default-src 'self'; script-src 'self' " + [...hashes].join(" ") + " https://www.googletagmanager.com https://static.clarity.ms https://www.clarity.ms https://scripts.clarity.ms https://plausible.shipsolo.io https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https://www.googletagmanager.com https://www.google-analytics.com https://www.clarity.ms https://*.clarity.ms https://c.clarity.ms https://c.bing.com https://plausible.shipsolo.io; font-src 'self' https://fonts.gstatic.com; connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://region1.google-analytics.com https://plausible.shipsolo.io https://www.clarity.ms https://*.clarity.ms https://static.cloudflareinsights.com https://cloudflareinsights.com; worker-src 'self' blob:; frame-src https://www.googletagmanager.com; frame-ancestors 'none'");
    }
    return new Response(body, { status, headers });
  },
};
