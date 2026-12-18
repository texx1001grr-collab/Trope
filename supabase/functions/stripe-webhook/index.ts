import Stripe from "https://esm.sh/stripe@17.6.0?target=deno";
import {
  generateOpaqueToken,
  getStripeClient,
  getSupabaseAdmin,
  sha256Hex,
} from "../_shared/clients.ts";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const signature = req.headers.get("stripe-signature");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!signature || !webhookSecret) {
    return new Response("Missing Stripe signature or webhook secret", { status: 400 });
  }

  const stripe = getStripeClient();
  const supabase = getSupabaseAdmin();
  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, webhookSecret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid signature";
    return new Response(`Webhook signature verification failed: ${msg}`, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.client_reference_id ?? session.metadata?.supabase_user_id;
        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id ?? null;
        const customerId =
          typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;

        if (userId) {
          let trialEndsAt: string | null = null;
          let renewalDate: string | null = null;
          let status: "trial" | "active" = "trial";

          if (subscriptionId) {
            const sub = await stripe.subscriptions.retrieve(subscriptionId);
            status = sub.status === "trialing" ? "trial" : "active";
            if (sub.trial_end) {
              trialEndsAt = new Date(sub.trial_end * 1000).toISOString();
            }
            if (sub.current_period_end) {
              renewalDate = new Date(sub.current_period_end * 1000).toISOString();
            }
          }

          await supabase
            .from("user_profiles")
            .update({
              stripe_customer_id: customerId,
              stripe_subscription_id: subscriptionId,
              subscription_status: status,
              trial_ends_at: trialEndsAt,
              renewal_date: renewalDate,
            })
            .eq("id", userId);

          // Issue one-time deep link token for immediate iOS auth sync
          const rawToken = generateOpaqueToken();
          const tokenHash = await sha256Hex(rawToken);
          await supabase.from("one_time_auth_tokens").insert({
            user_id: userId,
            token_hash: tokenHash,
            purpose: "ios_deeplink",
            expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          });

          await supabase.from("analytics_events").insert({
            user_id: userId,
            event_name: "trial_paid_1usd",
            properties: {
              stripe_session_id: session.id,
              stripe_subscription_id: subscriptionId,
              utm_source: session.metadata?.utm_source ?? null,
              creator_id: session.metadata?.creator_id ?? null,
            },
          });
        }
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const statusMap: Record<string, "trial" | "active" | "canceled" | "expired"> = {
          trialing: "trial",
          active: "active",
          canceled: "canceled",
          incomplete_expired: "expired",
          unpaid: "expired",
          past_due: "active",
        };
        const mappedStatus = statusMap[sub.status] ?? "active";
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("id")
          .eq("stripe_subscription_id", sub.id)
          .maybeSingle();

        await supabase
          .from("user_profiles")
          .update({
            subscription_status: sub.cancel_at_period_end ? "canceled" : mappedStatus,
            trial_ends_at: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
            renewal_date: sub.current_period_end
              ? new Date(sub.current_period_end * 1000).toISOString()
              : null,
          })
          .eq("stripe_subscription_id", sub.id);

        if (profile?.id) {
          await supabase.from("analytics_events").insert({
            user_id: profile.id,
            event_name: "subscription_updated",
            properties: { stripe_status: sub.status, cancel_at_period_end: sub.cancel_at_period_end },
          });
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("id")
          .eq("stripe_subscription_id", sub.id)
          .maybeSingle();

        await supabase
          .from("user_profiles")
          .update({ subscription_status: "canceled" })
          .eq("stripe_subscription_id", sub.id);

        if (profile?.id) {
          await supabase.from("analytics_events").insert({
            user_id: profile.id,
            event_name: "subscription_deleted",
            properties: { stripe_subscription_id: sub.id },
          });
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id ?? null;

        if (customerId) {
          const { data: profile } = await supabase
            .from("user_profiles")
            .select("id")
            .eq("stripe_customer_id", customerId)
            .maybeSingle();

          await supabase
            .from("user_profiles")
            .update({ subscription_status: "expired" })
            .eq("stripe_customer_id", customerId);

          if (profile?.id) {
            await supabase.from("analytics_events").insert({
              user_id: profile.id,
              event_name: "invoice_payment_failed",
              properties: { invoice_id: invoice.id, attempt_count: invoice.attempt_count },
            });
          }
        }
        break;
      }

      case "charge.dispute.created": {
        const dispute = event.data.object as Stripe.Dispute;
        const chargeId =
          typeof dispute.charge === "string" ? dispute.charge : dispute.charge?.id ?? null;
        let userId: string | null = null;

        if (chargeId) {
          const charge = await stripe.charges.retrieve(chargeId);
          const customerId =
            typeof charge.customer === "string" ? charge.customer : charge.customer?.id ?? null;
          if (customerId) {
            const { data: profile } = await supabase
              .from("user_profiles")
              .select("id, stripe_subscription_id")
              .eq("stripe_customer_id", customerId)
              .maybeSingle();

            if (profile?.id) {
              userId = profile.id;
              if (profile.stripe_subscription_id) {
                await stripe.subscriptions.cancel(profile.stripe_subscription_id).catch(() => {});
              }
              await supabase
                .from("user_profiles")
                .update({ subscription_status: "canceled" })
                .eq("id", profile.id);
            }
          }
        }

        await supabase.from("analytics_events").insert({
          user_id: userId,
          event_name: "charge_dispute_created",
          properties: {
            dispute_id: dispute.id,
            reason: dispute.reason,
            amount: dispute.amount,
          },
        });
        break;
      }

      default:
        break;
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook processing error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
