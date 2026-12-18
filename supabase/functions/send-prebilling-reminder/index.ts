import { jsonResponse } from "../_shared/cors.ts";
import { generateOpaqueToken, getSupabaseAdmin, sha256Hex } from "../_shared/clients.ts";

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
}) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL") ?? "Trove <care@usetrove.app>";
  if (!apiKey) {
    throw new Error("Missing RESEND_API_KEY");
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Resend API error: ${text}`);
  }
}

async function sendApnsReminder(deviceToken: string, chargeDateLabel: string) {
  // Uses APNs HTTP/2 push when configured via environment secrets
  const teamId = Deno.env.get("APNS_TEAM_ID");
  const keyId = Deno.env.get("APNS_KEY_ID");
  const bundleId = Deno.env.get("APNS_BUNDLE_ID") ?? "com.trove.app";
  const privateKeyPem = Deno.env.get("APNS_PRIVATE_KEY");
  if (!teamId || !keyId || !privateKeyPem) {
    return { skipped: true };
  }

  // Create ES256 JWT for APNs provider auth
  const headerB64 = btoa(JSON.stringify({ alg: "ES256", kid: keyId })).replace(/=/g, "");
  const claimsB64 = btoa(
    JSON.stringify({ iss: teamId, iat: Math.floor(Date.now() / 1000) }),
  ).replace(/=/g, "");
  const unsigned = `${headerB64}.${claimsB64}`;

  const pemBody = privateKeyPem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const keyBytes = Uint8Array.from(atob(pemBody), (c) => c.charCodeAt(0));
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyBytes,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    cryptoKey,
    new TextEncoder().encode(unsigned),
  );
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sigBuf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");

  const apnsRes = await fetch(`https://api.push.apple.com/3/device/${deviceToken}`, {
    method: "POST",
    headers: {
      authorization: `bearer ${unsigned}.${sigB64}`,
      "apns-topic": bundleId,
      "apns-push-type": "alert",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      aps: {
        alert: {
          title: "Your Trove trial ends in 48 hours",
          body: `Your $79.99/yr plan begins on ${chargeDateLabel}. Keep protecting your evenings or cancel in 1 tap.`,
        },
        sound: "default",
      },
    }),
  });

  return { ok: apnsRes.ok, status: apnsRes.status };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const cronSecret = Deno.env.get("CRON_SECRET");
  const authHeader = req.headers.get("Authorization");
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  try {
    const supabase = getSupabaseAdmin();
    const webAppUrl = Deno.env.get("WEB_APP_URL") ?? "https://usetrove.app";

    const now = Date.now();
    const windowStart = new Date(now + 44 * 60 * 60 * 1000).toISOString();
    const windowEnd = new Date(now + 52 * 60 * 60 * 1000).toISOString();

    const { data: candidates, error } = await supabase
      .from("user_profiles")
      .select("id, email, trial_ends_at, total_saved_usd, goal_title, apns_device_token")
      .eq("subscription_status", "trial")
      .is("prebilling_reminder_sent_at", null)
      .gte("trial_ends_at", windowStart)
      .lte("trial_ends_at", windowEnd);

    if (error) throw error;

    let sentCount = 0;
    const failures: string[] = [];

    for (const user of candidates ?? []) {
      try {
        const rawToken = generateOpaqueToken();
        const tokenHash = await sha256Hex(rawToken);
        await supabase.from("one_time_auth_tokens").insert({
          user_id: user.id,
          token_hash: tokenHash,
          purpose: "portal_magic_link",
          expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
        });

        const chargeDate = new Date(user.trial_ends_at);
        const chargeDateLabel = chargeDate.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        });
        const oneTapCancelUrl = `${webAppUrl}/manage?token=${rawToken}&action=cancel`;
        const manageUrl = `${webAppUrl}/manage?token=${rawToken}`;

        await sendResendEmail({
          to: user.email,
          subject: `Heads up: Your Trove trial renews on ${chargeDateLabel}`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; color: #1E201E; background: #F5F1EB; border-radius: 16px;">
              <h2 style="margin: 0 0 12px; font-size: 22px;">48-hour trial reminder</h2>
              <p style="margin: 0 0 16px; line-height: 1.6; color: #4A4D48;">
                Your $1 7-day Trove trial ends in 48 hours. Your annual membership ($79.99/year) is scheduled to bill on <strong>${chargeDateLabel}</strong> (statement: <strong>TROVE APP SAVINGS</strong>).
              </p>
              <p style="margin: 0 0 24px; line-height: 1.6; color: #4A4D48;">
                Saved so far toward <strong>${user.goal_title}</strong>: <strong>$${Number(user.total_saved_usd).toFixed(2)}</strong>.
              </p>
              <a href="${oneTapCancelUrl}" style="display: inline-block; padding: 14px 22px; background: #1E201E; color: #F5F1EB; text-decoration: none; border-radius: 10px; font-weight: 600;">
                Cancel in 1 Tap
              </a>
              <p style="margin: 20px 0 0; font-size: 13px; color: #6B6F68;">
                Or manage your membership anytime at <a href="${manageUrl}" style="color: #4A6B5D;">${manageUrl}</a>. Covered by our 30-day money-back guarantee.
              </p>
            </div>
          `,
        });

        if (user.apns_device_token) {
          await sendApnsReminder(user.apns_device_token, chargeDateLabel).catch(() => null);
        }

        await supabase
          .from("user_profiles")
          .update({ prebilling_reminder_sent_at: new Date().toISOString() })
          .eq("id", user.id);

        await supabase.from("analytics_events").insert({
          user_id: user.id,
          event_name: "prebilling_reminder_sent",
          properties: { trial_ends_at: user.trial_ends_at },
        });

        sentCount += 1;
      } catch (err) {
        failures.push(`${user.id}: ${err instanceof Error ? err.message : "unknown"}`);
      }
    }

    return jsonResponse({
      processed: (candidates ?? []).length,
      sentCount,
      failures,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Reminder job failed";
    return jsonResponse({ error: message }, 500);
  }
});
