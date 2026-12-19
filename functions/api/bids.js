
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

function nepalDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map(part => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

export async function onRequestPost({ request, env }) {
  if (!env.DB || !env.PROOFS) {
    return json({
      error: "Database or payment storage is not configured."
    }, 503);
  }

  const contentLength = Number(
    request.headers.get("Content-Length") || 0
  );

  if (contentLength > 6 * 1024 * 1024) {
    return json({ error: "Upload size is too large." }, 413);
  }

  let form;

  try {
    form = await request.formData();
  } catch {
    return json({ error: "Invalid form submission." }, 400);
  }

  const businessName = String(
    form.get("business_name") || ""
  ).trim();

  const website = String(
    form.get("website") || ""
  ).trim();

  const amount = Number(form.get("bid_amount"));

  const payerName = String(
    form.get("payer_name") || ""
  ).trim();

  const transactionId = String(
    form.get("transaction_id") || ""
  ).trim();

  const proof = form.get("payment_proof");

  if (
    !businessName ||
    !website ||
    !payerName ||
    !transactionId ||
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > 100000000
  ) {
    return json({ error: "Please enter valid bid details." }, 400);
  }

  if (
    businessName.length > 120 ||
    payerName.length > 100 ||
    transactionId.length > 150
  ) {
    return json({ error: "One or more fields are too long." }, 400);
  }

  let parsedWebsite;

  try {
    parsedWebsite = new URL(website);

    if (
      !["http:", "https:"].includes(parsedWebsite.protocol) ||
      !parsedWebsite.hostname.includes(".")
    ) {
      throw new Error("Invalid website");
    }
  } catch {
    return json({ error: "Please enter a valid website URL." }, 400);
  }

  if (
    !(proof instanceof File) ||
    proof.size === 0 ||
    proof.size > 5 * 1024 * 1024
  ) {
    return json({
      error: "Payment screenshot must be under 5 MB."
    }, 400);
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(proof.type)) {
    return json({
      error: "Only JPG, PNG and WebP screenshots are accepted."
    }, 400);
  }

  const fileExtension = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  }[proof.type];

  const proofKey = `payment-proofs/${crypto.randomUUID()}.${fileExtension}`;

  let uploaded = false;

  try {
    await env.PROOFS.put(proofKey, proof.stream(), {
      httpMetadata: {
        contentType: proof.type
      }
    });

    uploaded = true;

    const date = nepalDate();

    await env.DB.prepare(`
      INSERT INTO bids (
        business_name,
        website,
        bid_amount,
        payer_name,
        transaction_id,
        payment_proof_key,
        status,
        bid_date
      )
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
    `).bind(
      businessName,
      parsedWebsite.href,
      amount,
      payerName,
      transactionId,
      proofKey,
      date
    ).run();

    return json({
      success: true,
      message: "Your bid has been submitted for verification.",
      status: "pending"
    }, 201);

  } catch (error) {
    if (uploaded) {
      try {
        await env.PROOFS.delete(proofKey);
      } catch {
        // Storage cleanup can be retried separately.
      }
    }

    if (
      error.message &&
      error.message.toLowerCase().includes("unique")
    ) {
      return json({
        error: "This transaction ID has already been submitted."
      }, 409);
    }

    return json({
      error: "Bid submission failed. Please try again later."
    }, 500);
  }
}

export async function onRequest({ request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }
}
