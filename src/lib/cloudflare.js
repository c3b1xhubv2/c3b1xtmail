// Thin Cloudflare API v4 client for automated Email Routing setup.
//
// Configure via environment variables:
//   CLOUDFLARE_API_TOKEN    – token with: Zone:Read, Zone Settings:Edit,
//                             Email Routing Rules:Edit
//   CLOUDFLARE_EMAIL_WORKER – the Worker script name that receives mail
//                             (the catch-all rule is pointed at this worker).
//                             If unset, routing is enabled but no catch-all
//                             is set (you can wire it in the dashboard).
//
// Everything degrades gracefully: with no token the helpers report
// { configured: false, reason: "no_token" } and the DNS-verification flow
// still works on its own.

const API = "https://api.cloudflare.com/client/v4";

export function cfEnabled() {
  return Boolean(process.env.CLOUDFLARE_API_TOKEN);
}

function token() {
  return process.env.CLOUDFLARE_API_TOKEN || "";
}

export function emailWorker() {
  return (process.env.CLOUDFLARE_EMAIL_WORKER || "").trim();
}

async function cf(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token()}`,
      "content-type": "application/json",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  let json = {};
  try {
    json = await res.json();
  } catch {
    json = {};
  }
  if (!json.success) {
    const msg =
      (json.errors && json.errors[0] && json.errors[0].message) ||
      `Cloudflare API error (HTTP ${res.status})`;
    const err = new Error(msg);
    err.cfErrors = json.errors;
    throw err;
  }
  return json.result;
}

// GET /zones?name=domain  → zone id (or null if the domain isn't in the account)
export async function getZoneId(domain) {
  const result = await cf(`/zones?name=${encodeURIComponent(domain)}`);
  return Array.isArray(result) && result[0] ? result[0].id : null;
}

// GET /zones/{id}/email/routing  → { enabled, status, name, ... }
export async function getRouting(zoneId) {
  return cf(`/zones/${zoneId}/email/routing`);
}

// POST /zones/{id}/email/routing/enable  (adds + locks MX/SPF records)
export async function enableRouting(zoneId) {
  return cf(`/zones/${zoneId}/email/routing/enable`, {
    method: "POST",
    body: {},
  });
}

// GET /zones/{id}/email/routing/dns  → the per-zone MX/SPF records
export async function getRoutingDns(zoneId) {
  const result = await cf(`/zones/${zoneId}/email/routing/dns`);
  // Newer API returns { record: [...] }; older returns an array.
  return Array.isArray(result) ? result : result?.record || [];
}

// PUT /zones/{id}/email/routing/rules/catch_all  → send all mail to a Worker
export async function setCatchAllWorker(zoneId, worker) {
  return cf(`/zones/${zoneId}/email/routing/rules/catch_all`, {
    method: "PUT",
    body: {
      name: "Catch-all to Worker",
      enabled: true,
      matchers: [{ type: "all" }],
      actions: [{ type: "worker", value: [worker] }],
    },
  });
}

// Orchestrator: fully set up Email Routing for a domain that lives in the
// operator's Cloudflare account. Never throws — always returns a status.
export async function configureDomain(domain) {
  if (!cfEnabled()) {
    return { configured: false, reason: "no_token" };
  }
  try {
    const zoneId = await getZoneId(domain);
    if (!zoneId) {
      return { configured: false, reason: "not_a_zone" };
    }

    let routing = null;
    try {
      routing = await getRouting(zoneId);
    } catch {
      routing = null;
    }

    if (!routing || !routing.enabled) {
      await enableRouting(zoneId);
      try {
        routing = await getRouting(zoneId);
      } catch {}
    }

    const worker = emailWorker();
    let catchAll = false;
    if (worker) {
      try {
        await setCatchAllWorker(zoneId, worker);
        catchAll = true;
      } catch (e) {
        // routing is enabled but catch-all failed (e.g. worker name wrong)
        return {
          configured: true,
          zoneId,
          routingStatus: routing?.status || "unknown",
          catchAll: false,
          worker,
          warning: `Email Routing aktif, tapi catch-all ke worker gagal: ${e.message}`,
        };
      }
    }

    let records = [];
    try {
      records = await getRoutingDns(zoneId);
    } catch {}

    return {
      configured: true,
      zoneId,
      routingStatus: routing?.status || "unknown",
      catchAll,
      worker: worker || null,
      records,
    };
  } catch (e) {
    return { configured: false, reason: "error", error: e.message };
  }
}
