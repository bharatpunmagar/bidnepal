
const SESSION_COOKIE = "bidnepal_admin_session";
const SESSION_DURATION = 4 * 60 * 60 * 1000;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value)
  );

  return base64url(new Uint8Array(signature));
}

async function verifySession(request, env) {
  if (!env.ADMIN_SESSION_SECRET) return false;

  const cookieHeader = request.headers.get("Cookie") || "";
  const cookie = cookieHeader
    .split(";")
    .map(value => value.trim())
    .find(value => value.startsWith(SESSION_COOKIE + "="));

  if (!cookie) return false;

  const token = cookie.substring(SESSION_COOKIE.length + 1);
  const parts = token.split(".");

  if (parts.length !== 2) return false;

  const [timestampText, signature] = parts;
  const timestamp = Number(timestampText);

  if (
    !Number.isSafeInteger(timestamp) ||
    Date.now() - timestamp > SESSION_DURATION ||
    timestamp > Date.now()
  ) {
    return false;
  }

  const expected = await sign(timestampText, env.ADMIN_SESSION_SECRET);

  const a = new TextEncoder().encode(signature);
  const b = new TextEncoder().encode(expected);

  if (a.length !== b.length) return false;

  let difference = 0;

  for (let i = 0; i < a.length; i++) {
    difference |= a[i] ^ b[i];
  }

  return difference === 0;
}

function sessionCookie(value, maxAge) {
  return [
    `${SESSION_COOKIE}=${value}`,
    "HttpOnly",
    "Secure",
    "SameSite=Strict",
    "Path=/api/admin",
    `Max-Age=${maxAge}`
  ].join("; ");
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function onRequest({ request, env }) {
  if (!env.DB) {
    return json({ error: "Database is not configured." }, 503);
  }

  const url = new URL(request.url);

  if (request.method === "POST") {
    const body = await readBody(request);

    if (!body) {
      return json({ error: "Invalid request body." }, 400);
    }

    if (body.action === "login") {
      if (
        !env.ADMIN_PASSWORD ||
        !env.ADMIN_SESSION_SECRET
      ) {
        return json({
          error: "Admin security secrets are not configured."
        }, 503);
      }

      if (
        typeof body.password !== "string" ||
        body.password.length > 256 ||
        body.password !== env.ADMIN_PASSWORD
      ) {
        return json({ error: "Incorrect password." }, 401);
      }

      const timestamp = String(Date.now());
      const signature = await sign(
        timestamp,
        env.ADMIN_SESSION_SECRET
      );

      return json(
        { success: true, message: "Admin login successful." },
        200,
        {
          "Set-Cookie": sessionCookie(
            `${timestamp}.${signature}`,
            SESSION_DURATION / 1000
          )
        }
      );
    }

    if (body.action === "logout") {
      return json(
        { success: true },
        200,
        {
          "Set-Cookie": sessionCookie("", 0)
        }
      );
    }

    const authenticated = await verifySession(request, env);

    if (!authenticated) {
      return json({ error: "Unauthorized." }, 401);
    }

    if (body.action === "update") {
      const id = Number(body.id);
      const status = body.status;
      const note = String(body.admin_note || "").trim();

      if (
        !Number.isSafeInteger(id) ||
        id < 1 ||
        !["confirmed", "rejected"].includes(status) ||
        note.length > 500
      ) {
        return json({ error: "Invalid bid update." }, 400);
      }

      const result = await env.DB.prepare(`
        UPDATE bids
        SET
          status = ?,
          verified_at = CURRENT_TIMESTAMP,
          admin_note = ?
        WHERE id = ? AND status = 'pending'
      `).bind(status, note || null, id).run();

      if (!result.meta.changes) {
        return json({
          error: "Bid not found or already reviewed."
        }, 404);
      }

      return json({
        success: true,
        message: `Bid ${status} successfully.`
      });
    }

    return json({ error: "Unknown action." }, 400);
  }

  if (request.method === "GET") {
    const authenticated = await verifySession(request, env);

    if (!authenticated) {
      return json({ error: "Unauthorized." }, 401);
    }

    const status = url.searchParams.get("status") || "pending";

    if (!["pending", "confirmed", "rejected", "all"].includes(status)) {
      return json({ error: "Invalid status filter." }, 400);
    }

    let result;

    if (status === "all") {
      result = await env.DB.prepare(`
        SELECT
          id,
          business_name,
          website,
          bid_amount,
          payer_name,
          transaction_id,
          payment_proof_key,
          status,
          bid_date,
          created_at,
          verified_at,
          admin_note
        FROM bids
        ORDER BY created_at DESC
        LIMIT 200
      `).all();
    } else {
      result = await env.DB.prepare(`
        SELECT
          id,
          business_name,
          website,
          bid_amount,
          payer_name,
          transaction_id,
          payment_proof_key,
          status,
          bid_date,
          created_at,
          verified_at,
          admin_note
        FROM bids
        WHERE status = ?
        ORDER BY created_at DESC
        LIMIT 200
      `).bind(status).all();
    }

    return json({
      success: true,
      bids: result.results || []
    });
  }

  return json(
    { error: "Method not allowed." },
    405,
    { Allow: "GET, POST" }
  );
}
