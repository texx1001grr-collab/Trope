import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import {
  generateOpaqueToken,
  getStripeClient,
  getSupabaseAdmin,
  sha256Hex,
} from "../_shared/clients.ts";

interface AuthTokenRequest {
  action: "issue_magic_link" | "exchange" | "issue_post_checkout_token";
  email?: string;
  token?: string;
  sessionId?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const body = (await req.json()) as AuthTokenRequest;
    const supabase = getSupabaseAdmin();
    const webAppUrl = Deno.env.get("WEB_APP_URL") ?? "https://usetrove.app";

    if (body.action === "issue_magic_link") {
      const email = (body.email ?? "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        return jsonResponse({ error: "Valid email is required" }, 400);
      }

      const { data: profile } = await supabase
        .from("user_profiles")
        .select("id, email")
        .eq("email", email)
        .maybeSingle();

      // Always return generic success to avoid email enumeration
      if (profile) {
        const rawToken = generateOpaqueToken();
        const tokenHash = await sha256Hex(rawToken);
        await supabase.from("one_time_auth_tokens").insert({
          user_id: profile.id,
          token_hash: tokenHash,
          purpose: "portal_magic_link",
          expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        });

        const magicUrl = `${webAppUrl}/manage?token=${rawToken}`;
        const resendKey = Deno.env.get("RESEND_API_KEY");
        const from = Deno.env.get("RESEND_FROM_EMAIL") ?? "Trove <care@usetrove.app>";
        if (resendKey) {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from,
              to: [profile.email],
              subject: "Your Trove account sign-in link",
              html: `<p>Sign in to manage your Trove membership or request an instant refund:</p><p><a href="${magicUrl}">${magicUrl}</a></p><p>This link expires in 30 minutes.</p>`,
            }),
          });
        }
      }

      return jsonResponse({
        sent: true,
        message: "If an account matches that email, a one-time sign-in link has been sent.",
      });
    }

    if (body.action === "issue_post_checkout_token") {
      const sessionId = (body.sessionId ?? "").trim();
      if (!sessionId) {
        return jsonResponse({ error: "sessionId is required" }, 400);
      }

      const stripe = getStripeClient();
      const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId);
      const userId =
        checkoutSession.client_reference_id ?? checkoutSession.metadata?.supabase_user_id;

      if (!userId) {
        return jsonResponse({ error: "No user linked to checkout session" }, 404);
      }

      const rawToken = generateOpaqueToken();
      const tokenHash = await sha256Hex(rawToken);
      await supabase.from("one_time_auth_tokens").insert({
        user_id: userId,
        token_hash: tokenHash,
        purpose: "ios_deeplink",
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      });

      const { data: profile } = await supabase
        .from("user_profiles")
        .select("id, email, goal_title, goal_target_usd, avg_order_usd, trial_ends_at, subscription_status")
        .eq("id", userId)
        .single();

      return jsonResponse({
        userId,
        deepLinkToken: rawToken,
        deepLinkUrl: `trove://auth?token=${rawToken}&user_id=${userId}`,
        profile,
      });
    }

    if (body.action === "exchange") {
      const rawToken = (body.token ?? "").trim();
      if (!rawToken) {
        return jsonResponse({ error: "Token is required" }, 400);
      }

      const tokenHash = await sha256Hex(rawToken);
      const { data: tokenRow } = await supabase
        .from("one_time_auth_tokens")
        .select("id, user_id, purpose, expires_at, consumed_at")
        .eq("token_hash", tokenHash)
        .maybeSingle();

      if (!tokenRow || tokenRow.consumed_at) {
        return jsonResponse({ error: "Invalid or already used token" }, 401);
      }
      if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
        return jsonResponse({ error: "Token has expired" }, 401);
      }

      await supabase
        .from("one_time_auth_tokens")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", tokenRow.id);

      const { data: profile } = await supabase
        .from("user_profiles")
        .select("*")
        .eq("id", tokenRow.user_id)
        .single();

      if (!profile) {
        return jsonResponse({ error: "Profile not found" }, 404);
      }

      // Generate a short-lived Supabase recovery/magiclink token for native client signIn
      const { data: linkData } = await supabase.auth.admin.generateLink({
        type: "magiclink",
        email: profile.email,
      });

      // Re-issue a fresh short-lived portal token if needed for 1-tap cancel action on /manage
      let freshPortalToken: string | null = null;
      if (tokenRow.purpose === "portal_magic_link") {
        freshPortalToken = generateOpaqueToken();
        await supabase.from("one_time_auth_tokens").insert({
          user_id: profile.id,
          token_hash: await sha256Hex(freshPortalToken),
          purpose: "portal_magic_link",
          expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        });
      }

      return jsonResponse({
        profile,
        portalToken: freshPortalToken,
        supabaseHashedToken: linkData?.properties?.hashed_token ?? null,
      });
    }

    return jsonResponse({ error: "Unsupported action" }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Auth token error";
    return jsonResponse({ error: message }, 500);
  }
});
