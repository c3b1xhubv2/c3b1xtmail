// Cloudflare Email Worker — receives mail for your domain and forwards it
// to the Ghostbox app as clean JSON.
//
// Deploy with Wrangler (see wrangler.toml in this folder), then in the
// Cloudflare dashboard: Email → Email Routing → Routes → Catch-all →
// "Send to a Worker" → pick this worker.
//
// Requires the postal-mime package:  npm i postal-mime

import PostalMime from "postal-mime";

export default {
  async email(message, env) {
    let parsed = {};
    try {
      parsed = await PostalMime.parse(message.raw);
    } catch (e) {
      parsed = {};
    }

    const payload = {
      // message.to is the exact recipient that was routed (works with catch-all)
      to: message.to,
      from: parsed.from?.address || message.from || "",
      from_name: parsed.from?.name || "",
      subject: parsed.subject || "(no subject)",
      html: parsed.html || "",
      text: parsed.text || "",
    };

    await fetch(env.WEBHOOK_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-webhook-secret": env.WEBHOOK_SECRET,
      },
      body: JSON.stringify(payload),
    });
  },
};
