
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);

  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function verifySession(request, secret) {
  if (!secret) return false;

  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(/(?:^|;\s*)bidnepal_admin_session=([^;]+)/);

  if (!match) return false;

  let token;
  try {
    token = decodeURIComponent(match[1]);
  } catch {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [timestampText, signatureText] = parts;
  const timestamp = Number(timestampText);
  const now = Math.floor(Date.now() / 1000);

  if (!Number.isSafeInteger(timestamp)) return false;
  if (timestamp > now || now - timestamp > 14400) return false;

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    const expected = new Uint8Array(
      await crypto.subtle.sign(
        "HMAC",
        key,
        new TextEncoder().encode(timestampText)
      )
    );

    const received = decodeBase64Url(signatureText);

    if (expected.length !== received.length) return false;

    let difference = 0;
    for (let i = 0; i < expected.length; i++) {
      difference |= expected[i] ^ received[i];
    }

    return difference === 0;
  } catch {
    return false;
  }
}

export async function onRequestGet({ request, env }) {
  if (!env.DB || !env.PROOFS || !env.ADMIN_SESSION_SECRET) {
    return json({ error: "Server configuration is incomplete." }, 500);
  }

  const authenticated = await verifySession(
    request,
    env.ADMIN_SESSION_SECRET
  );

  if (!authenticated) {
    return json({ error: "Unauthorized." }, 401);
  }

  const url = new URL(request.url);
  const id = Number(url.searchParams.get("id"));

  if (!Number.isSafeInteger(id) || id <= 0) {
    return json({ error: "A valid bid ID is required." }, 400);
  }

  try {
    const bid = await env.DB.prepare(
      "SELECT payment_proof_key FROM bids WHERE id = ?"
    ).bind(id).first();

    if (!bid || !bid.payment_proof_key) {
      return json({ error: "Payment proof not found." }, 404);
    }

    const object = await env.PROOFS.get(bid.payment_proof_key);

    if (!object) {
      return json({ error: "Payment proof file is missing." }, 404);
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    const contentType =
      object.httpMetadata?.contentType || "application/octet-stream";

    if (!allowedTypes.includes(contentType)) {
      return json({ error: "Unsupported proof file type." }, 415);
    }

    return new Response(object.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(object.size),
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer"
      }
    });
  } catch {
    return json({ error: "Unable to load payment proof." }, 500);
  }
}
