const SESSION_DAYS = 30;
const PASSWORD_ITERATIONS = 310000;
const encoder = new TextEncoder();

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
}
function bytesToBase64(bytes) {
  let binary = "";
  bytes.forEach(byte => binary += String.fromCharCode(byte));
  return btoa(binary);
}
function base64ToBytes(value) {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0));
}
function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return bytesToBase64(new Uint8Array(digest));
}
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: PASSWORD_ITERATIONS, hash: "SHA-256" }, key, 256);
  return bytesToBase64(new Uint8Array(bits));
}
function cookieValue(request, name) {
  const cookies = request.headers.get("Cookie") || "";
  const entry = cookies.split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  return entry ? entry.slice(name.length + 1) : null;
}
function sessionCookie(token, maxAge = SESSION_DAYS * 86400) {
  return "marktivo_session=" + token + "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + maxAge;
}
async function readJson(request) {
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > 300000) throw new Error("REQUEST_TOO_LARGE");
  try { return await request.json(); } catch { throw new Error("INVALID_JSON"); }
}
async function currentUser(request, db) {
  const token = cookieValue(request, "marktivo_session");
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await db.prepare(
    "SELECT users.id, users.username FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.expires_at > ?"
  ).bind(tokenHash, Date.now()).first();
  return row || null;
}
async function createSession(userId, db) {
  const token = bytesToBase64(randomBytes(32)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const now = Date.now();
  await db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .bind(await sha256(token), userId, now + SESSION_DAYS * 86400000, now).run();
  return token;
}
async function handleApi(request, env, url) {
  const path = url.pathname;
  if (path === "/api/health") {
    if (!env.DB) return json({ ok: false, game: "MARKTIVO", database: "binding-missing", missingTables: ["users", "sessions", "saves"] }, 503);
    try {
      const result = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('users', 'sessions', 'saves')").all();
      const found = (result.results || []).map(row => row.name);
      const missingTables = ["users", "sessions", "saves"].filter(name => !found.includes(name));
      return json({ ok: missingTables.length === 0, game: "MARKTIVO", version: "0.2.1", database: missingTables.length ? "tables-missing" : "ready", missingTables }, missingTables.length ? 503 : 200);
    } catch (error) {
      console.error("MARKTIVO D1 health check failed:", error);
      return json({ ok: false, database: "query-failed", diagnostic: String(error && error.message || "unknown").slice(0, 180) }, 503);
    }
  }
  if (!env.DB) return json({ error: "DATABASE_NOT_CONFIGURED" }, 503);
  const db = env.DB;

  if (path === "/api/auth/register" && request.method === "POST") {
    const body = await readJson(request);
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return json({ error: "USERNAME_INVALID" }, 400);
    if (password.length < 10 || password.length > 128) return json({ error: "PASSWORD_INVALID" }, 400);
    const id = crypto.randomUUID();
    const salt = randomBytes(16);
    const hash = await passwordHash(password, salt);
    try {
      await db.prepare("INSERT INTO users (id, username, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(id, username, hash, bytesToBase64(salt), Date.now()).run();
    } catch (error) {
      const detail = String(error && error.message || "");
      if (/UNIQUE constraint failed/i.test(detail)) return json({ error: "USERNAME_TAKEN" }, 409);
      throw error;
    }
    const token = await createSession(id, db);
    return json({ user: { username } }, 201, { "Set-Cookie": sessionCookie(token) });
  }

  if (path === "/api/auth/login" && request.method === "POST") {
    const body = await readJson(request);
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    const user = await db.prepare("SELECT id, username, password_hash, password_salt FROM users WHERE username = ? COLLATE NOCASE").bind(username).first();
    if (!user || password.length > 128) return json({ error: "LOGIN_FAILED" }, 401);
    const actual = await passwordHash(password, base64ToBytes(user.password_salt));
    const expectedBytes = encoder.encode(user.password_hash);
    const actualBytes = encoder.encode(actual);
    let mismatch = expectedBytes.length ^ actualBytes.length;
    for (let i = 0; i < Math.min(expectedBytes.length, actualBytes.length); i++) mismatch |= expectedBytes[i] ^ actualBytes[i];
    if (mismatch !== 0) return json({ error: "LOGIN_FAILED" }, 401);
    const token = await createSession(user.id, db);
    return json({ user: { username: user.username } }, 200, { "Set-Cookie": sessionCookie(token) });
  }

  if (path === "/api/auth/logout" && request.method === "POST") {
    const token = cookieValue(request, "marktivo_session");
    if (token) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
  }

  if (path === "/api/auth/me" && request.method === "GET") {
    const user = await currentUser(request, db);
    return user ? json({ user: { username: user.username } }) : json({ user: null }, 401);
  }

  const user = await currentUser(request, db);
  if (!user) return json({ error: "UNAUTHORIZED" }, 401);

  if (path === "/api/save" && request.method === "GET") {
    const row = await db.prepare("SELECT data, updated_at FROM saves WHERE user_id = ?").bind(user.id).first();
    return json({ save: row ? JSON.parse(row.data) : null, updatedAt: row ? row.updated_at : null });
  }
  if (path === "/api/save" && request.method === "PUT") {
    const body = await readJson(request);
    if (!body.save || typeof body.save !== "object" || Array.isArray(body.save)) return json({ error: "INVALID_SAVE" }, 400);
    const data = JSON.stringify(body.save);
    if (encoder.encode(data).length > 250000) return json({ error: "SAVE_TOO_LARGE" }, 413);
    const now = Date.now();
    await db.prepare("INSERT INTO saves (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
      .bind(user.id, data, now).run();
    return json({ ok: true, updatedAt: now });
  }
  if (path === "/api/save" && request.method === "DELETE") {
    await db.prepare("DELETE FROM saves WHERE user_id = ?").bind(user.id).run();
    return json({ ok: true });
  }
  return json({ error: "NOT_FOUND" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try { return await handleApi(request, env, url); }
      catch (error) {
        const message = error && error.message;
        if (message === "REQUEST_TOO_LARGE") return json({ error: "REQUEST_TOO_LARGE" }, 413);
        if (message === "INVALID_JSON") return json({ error: "INVALID_JSON" }, 400);
        console.error("MARKTIVO API error:", error);
        if (/no such table/i.test(String(message || ""))) return json({ error: "DATABASE_SETUP_INCOMPLETE" }, 503);
        if (/no such column/i.test(String(message || ""))) return json({ error: "DATABASE_SCHEMA_MISMATCH" }, 503);
        return json({ error: "SERVER_ERROR" }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  }
};