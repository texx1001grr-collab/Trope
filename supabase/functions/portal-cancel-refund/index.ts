import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { getStripeClient, getSupabaseAdmin, sha256Hex } from "../_shared/clients.ts";

interface CancelRefundRequest {
  portalToken?: string;
  reason?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const supabase = getSupabaseAdmin();
    const stripe = getStripeClient();
    const body = (await req.json().catch(() => ({}))) as CancelRefundRequest;

    let userId: string | null = null;

    // Path A: Supabase JWT Authorization header
    const authHeader = req.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const jwt = authHeader.slice(7);
      const { data: userRes, error } = await supabase.auth.getUser(jwt);
      if (!error && userRes.user?.id) {
        userId = userRes.user.id;
      }
    }

    // Path B: One-tap cancel/portal token from 48h reminder email or /manage magic link
    if (!userId && body.portalToken) {
      const tokenHash = await sha256Hex(body.portalToken);
      const { data: tokenRow } = await supabase
        .from("one_time_auth_tokens")
        .select("id, user_id, expires_at, consumed_at")
        .eq("token_hash", tokenHash)
        .eq("purpose", "portal_magic_link")
        .maybeSingle();

      if (tokenRow && new Date(tokenRow.expires_at).getTime() > Date.now()) {
        userId = tokenRow.user_id;
        await supabase
          .from("one_time_auth_tokens")
          .update({ consumed_at: new Date().toISOString() })
          .eq("id", tokenRow.id);
      }
    }

    if (!userId) {
      return jsonResponse({ error: "Authentication required" }, 401);
    }

    const { data: profile, error: profileErr } = await supabase
      .from("user_profiles")
      .select("id, email, stripe_customer_id, stripe_subscription_id, subscription_status")
      .eq("id", userId)
      .single();

    if (profileErr || !profile) {
      return jsonResponse({ error: "User profile not found" }, 404);
    }

    let canceledSubscription = false;
    let refundedAmountCents = 0;
    let refundId: string | null = null;

    if (profile.stripe_subscription_id) {
      try {
        const sub = await stripe.subscriptions.retrieve(profile.stripe_subscription_id);
        if (sub.status !== "canceled") {
          await stripe.subscriptions.cancel(profile.stripe_subscription_id);
        }
        canceledSubscription = true;
      } catch {
        canceledSubscription = true;
      }
    }

    // Automatically refund the most recent charge within the 30-day guarantee window
    if (profile.stripe_customer_id) {
      const charges = await stripe.charges.list({
        customer: profile.stripe_customer_id,
        limit: 5,
      });

      const thirtyDaysAgoSec = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
      const eligibleCharge = charges.data.find(
        (c) => c.paid && !c.refunded && c.created >= thirtyDaysAgoSec && c.amount_captured > 0,
      );

      if (eligibleCharge) {
        const refund = await stripe.refunds.create({
          charge: eligibleCharge.id,
          reason: "requested_by_customer",
          metadata: {
            supabase_user_id: profile.id,
            self_serve_portal: "true",
          },
        });
        refundId = refund.id;
        refundedAmountCents = refund.amount;
      }
    }

    await supabase
      .from("user_profiles")
      .update({ subscription_status: "canceled" })
      .eq("id", profile.id);

    await supabase.from("analytics_events").insert({
      user_id: profile.id,
      event_name: "portal_cancel_refund_completed",
      properties: {
        canceled_subscription: canceledSubscription,
        refunded_amount_cents: refundedAmountCents,
        refund_id: refundId,
        reason: body.reason ?? "self_serve_1tap",
      },
    });

    return jsonResponse({
      status: "canceled",
      canceledSubscription,
      refundedAmountUsd: Number((refundedAmountCents / 100).toFixed(2)),
      refundId,
      message:
        refundedAmountCents > 0
          ? `Subscription canceled and $${(refundedAmountCents / 100).toFixed(2)} refunded automatically.`
          : "Subscription canceled immediately. You will not be billed again.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to cancel subscription";
    return jsonResponse({ error: message }, 500);
  }
});
