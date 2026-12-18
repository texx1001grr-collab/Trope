import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { getStripeClient, getSupabaseAdmin } from "../_shared/clients.ts";

interface CheckoutRequest {
  email: string;
  goalTitle: string;
  goalTargetUsd: number;
  avgOrderUsd: number;
  ordersPerWeek?: number;
  impulseCategory?: string;
  windowStart?: string;
  windowEnd?: string;
  utmSource?: string | null;
  creatorId?: string | null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const body = (await req.json()) as CheckoutRequest;
    const email = (body.email ?? "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return jsonResponse({ error: "Valid email is required" }, 400);
    }

    const goalTitle = (body.goalTitle ?? "Japan Trip").trim().slice(0, 80) || "Japan Trip";
    const goalTargetUsd = Math.max(50, Math.min(250000, Number(body.goalTargetUsd) || 2000));
    const avgOrderUsd = Math.max(5, Math.min(1000, Number(body.avgOrderUsd) || 38));
    const windowStart = body.windowStart ?? "19:30:00";
    const windowEnd = body.windowEnd ?? "00:30:00";
    const utmSource = body.utmSource ? String(body.utmSource).slice(0, 100) : null;
    const creatorId = body.creatorId ? String(body.creatorId).slice(0, 100) : null;

    const supabase = getSupabaseAdmin();
    const stripe = getStripeClient();
    const webAppUrl = Deno.env.get("WEB_APP_URL") ?? "http://localhost:3001";
    const annualPriceId = Deno.env.get("STRIPE_ANNUAL_PRICE_ID");

    if (!annualPriceId) {
      return jsonResponse({ error: "Missing STRIPE_ANNUAL_PRICE_ID configuration" }, 500);
    }

    // Ensure auth user & profile exist
    let userId: string | null = null;
    const { data: existingProfile } = await supabase
      .from("user_profiles")
      .select("id, stripe_customer_id")
      .eq("email", email)
      .maybeSingle();

    let stripeCustomerId = existingProfile?.stripe_customer_id ?? null;

    if (existingProfile?.id) {
      userId = existingProfile.id;
    } else {
      const { data: createdAuth, error: authErr } = await supabase.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { utm_source: utmSource, creator_id: creatorId },
      });

      if (authErr && !authErr.message.toLowerCase().includes("already")) {
        throw authErr;
      }

      if (createdAuth?.user?.id) {
        userId = createdAuth.user.id;
      } else {
        const { data: usersPage, error: listErr } = await supabase.auth.admin.listUsers();
        if (listErr) throw listErr;
        const matched = usersPage.users.find((u) => u.email?.toLowerCase() === email);
        if (!matched) throw new Error("Unable to locate user record for email");
        userId = matched.id;
      }
    }

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email,
        metadata: {
          supabase_user_id: userId,
          utm_source: utmSource ?? "",
          creator_id: creatorId ?? "",
        },
      });
      stripeCustomerId = customer.id;
    }

    const trialEndDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await supabase.from("user_profiles").upsert(
      {
        id: userId,
        email,
        stripe_customer_id: stripeCustomerId,
        subscription_status: "trial",
        trial_ends_at: trialEndDate.toISOString(),
        renewal_date: trialEndDate.toISOString(),
        goal_title: goalTitle,
        goal_target_usd: goalTargetUsd,
        avg_order_usd: avgOrderUsd,
        utm_source: utmSource,
        creator_id: creatorId,
      },
      { onConflict: "id" },
    );

    // Ensure default block window is seeded
    const { count: windowCount } = await supabase
      .from("block_windows")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);

    if (!windowCount || windowCount === 0) {
      await supabase.from("block_windows").insert({
        user_id: userId,
        name: "Late-Night Protection",
        start_time: windowStart,
        end_time: windowEnd,
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        is_enabled: true,
        cooldown_minutes: 60,
      });
    }

    // Create Stripe Checkout Session:
    // $1 immediate invoice item for 7-day trial, followed by $79.99/year subscription.
    const trialFeePriceId = Deno.env.get("STRIPE_TRIAL_PRICE_ID");
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: stripeCustomerId,
      client_reference_id: userId,
      line_items: [
        ...(trialFeePriceId
          ? [{ price: trialFeePriceId, quantity: 1 }]
          : [
              {
                price_data: {
                  currency: "usd",
                  product_data: {
                    name: "Trove 7-Day Trial Access",
                    description: "Full iOS Screen Time shield & savings tracker for 7 days",
                  },
                  unit_amount: 100,
                },
                quantity: 1,
              },
            ]),
        {
          price: annualPriceId,
          quantity: 1,
        },
      ],
      subscription_data: {
        trial_period_days: 7,
        description: "Trove Annual Membership ($79.99/year after 7-day $1 trial)",
        metadata: {
          supabase_user_id: userId,
          utm_source: utmSource ?? "",
          creator_id: creatorId ?? "",
          statement_descriptor: "TROVE APP SAVINGS",
        },
      },
      payment_intent_data: undefined,
      custom_text: {
        submit: {
          message: `Statement descriptor: TROVE APP SAVINGS. First $79.99 annual charge on ${trialEndDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} unless canceled in 1 tap.`,
        },
      },
      metadata: {
        supabase_user_id: userId,
        utm_source: utmSource ?? "",
        creator_id: creatorId ?? "",
        goal_title: goalTitle,
        statement_descriptor: "TROVE APP SAVINGS",
      },
      success_url: `${webAppUrl}/welcome?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${webAppUrl}/checkout?canceled=1`,
    });

    await supabase.from("analytics_events").insert({
      user_id: userId,
      event_name: "checkout_session_created",
      properties: {
        stripe_session_id: session.id,
        utm_source: utmSource,
        creator_id: creatorId,
        goal_title: goalTitle,
        goal_target_usd: goalTargetUsd,
        avg_order_usd: avgOrderUsd,
      },
    });

    return jsonResponse({
      sessionId: session.id,
      url: session.url,
      userId,
      firstAnnualBillingDate: trialEndDate.toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create checkout session";
    return jsonResponse({ error: message }, 500);
  }
});
