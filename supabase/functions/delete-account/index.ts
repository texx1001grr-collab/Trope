import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { getStripeClient, getSupabaseAdmin } from "../_shared/clients.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Missing authorization token" }, 401);
    }

    const supabase = getSupabaseAdmin();
    const jwt = authHeader.slice(7);
    const { data: userRes, error: userErr } = await supabase.auth.getUser(jwt);
    if (userErr || !userRes.user) {
      return jsonResponse({ error: "Invalid session" }, 401);
    }

    const userId = userRes.user.id;
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("stripe_subscription_id")
      .eq("id", userId)
      .maybeSingle();

    if (profile?.stripe_subscription_id) {
      const stripe = getStripeClient();
      await stripe.subscriptions.cancel(profile.stripe_subscription_id).catch(() => null);
    }

    await supabase.from("user_profiles").delete().eq("id", userId);
    const { error: deleteErr } = await supabase.auth.admin.deleteUser(userId);
    if (deleteErr) {
      throw deleteErr;
    }

    return jsonResponse({ deleted: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete account";
    return jsonResponse({ error: message }, 500);
  }
});
