
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

function response(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json"
    }
  });
}

function isAdmin(request, env) {
  const token = request.headers.get("Authorization");
  return Boolean(env.ADMIN_TOKEN && token === `Bearer ${env.ADMIN_TOKEN}`);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (path === "/api/leaderboard" && request.method === "GET") {
      const result = await env.DB.prepare(
        `SELECT business_name, website, bid_amount, status
         FROM bids
         WHERE bid_date = ? AND status IN ('confirmed', 'pending')
         ORDER BY
           CASE status WHEN 'confirmed' THEN 0 ELSE 1 END,
           bid_amount DESC`
      ).bind(new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Kathmandu"
      })).all();

      return response(result.results);
    }

    if (path === "/api/bids" && request.method === "POST") {
      const form = await request.formData();

      const businessName = String(form.get("business_name") || "").trim();
      const website = String(form.get("website") || "").trim();
      const amount = Number(form.get("bid_amount"));
      const payerName = String(form.get("payer_name") || "").trim();
      const transactionId = String(form.get("transaction_id") || "").trim();
      const proof = form.get("payment_proof");

      if (!businessName || !website || !payerName ||
          !transactionId || !Number.isInteger(amount) || amount < 1) {
        return response({ error: "Invalid bid details" }, 400);
      }

      if (!(proof instanceof File) || !proof.type.startsWith("image/") ||
          proof.size > 5 * 1024 * 1024) {
        return response({ error: "Valid image under 5 MB required" }, 400);
      }

      const date = new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Kathmandu"
      });

      try {
        await env.DB.prepare(
          `INSERT INTO bids
           (business_name, website, bid_amount, payer_name,
            transaction_id, status, bid_date)
           VALUES (?, ?, ?, ?, ?, 'pending', ?)`
        ).bind(
          businessName, website, amount, payerName,
          transactionId, date
        ).run();
      } catch {
        return response({ error: "Transaction ID already used or bid failed" }, 409);
      }

      return response({
        success: true,
        message: "Bid submitted for verification"
      }, 201);
    }

    if (path === "/api/admin/bids" && request.method === "GET") {
      if (!isAdmin(request, env)) {
        return response({ error: "Unauthorized" }, 401);
      }

      const result = await env.DB.prepare(
        "SELECT * FROM bids ORDER BY created_at DESC"
      ).all();

      return response(result.results);
    }

    if (path.startsWith("/api/admin/bids/") &&
        request.method === "PATCH") {
      if (!isAdmin(request, env)) {
        return response({ error: "Unauthorized" }, 401);
      }

      const id = path.split("/").pop();
      const body = await request.json();
      const status = body.status;

      if (!["confirmed", "rejected"].includes(status)) {
        return response({ error: "Invalid status" }, 400);
      }

      const result = await env.DB.prepare(
        `UPDATE bids
         SET status = ?, verified_at = CURRENT_TIMESTAMP
         WHERE id = ? AND status = 'pending'`
      ).bind(status, id).run();

      return response({
        success: true,
        changes: result.meta.changes
      });
    }

    return response({ error: "Not found" }, 404);
  }
};
