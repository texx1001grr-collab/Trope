import crypto from "node:crypto";
import path from "node:path";
import express from "express";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";

dotenv.config();

interface AccountRecord {
  id: string;
  email: string;
  subscription_status: "trial" | "active" | "canceled" | "expired";
  trial_ends_at: string;
  renewal_date: string;
  goal_title: string;
  goal_target_usd: number;
  avg_order_usd: number;
  total_saved_usd: number;
  utm_source: string | null;
  creator_id: string | null;
  paid_trial_cents: number;
}

interface TokenRecord {
  userId: string;
  purpose: "ios_deeplink" | "portal_magic_link";
  expiresAt: number;
  consumed: boolean;
}

const accountsByEmail = new Map<string, AccountRecord>();
const accountsById = new Map<string, AccountRecord>();
const tokenMap = new Map<string, TokenRecord>();
const analyticsLog: Array<{ eventName: string; properties: Record<string, unknown>; createdAt: string }> = [];

function createToken(userId: string, purpose: "ios_deeplink" | "portal_magic_link"): string {
  const token = crypto.randomBytes(24).toString("hex");
  tokenMap.set(token, {
    userId,
    purpose,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    consumed: false,
  });
  return token;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  app.post("/api/analytics", async (req, res) => {
    const eventName = typeof req.body?.eventName === "string" ? req.body.eventName.slice(0, 80) : "";
    if (!eventName) {
      res.status(400).json({ error: "eventName is required" });
      return;
    }
    const properties = typeof req.body?.properties === "object" && req.body.properties ? req.body.properties : {};
    analyticsLog.push({ eventName, properties, createdAt: new Date().toISOString() });
    res.json({ ok: true });
  });

  app.post("/api/checkout", async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Please enter a valid email address." });
      return;
    }

    // Proxy to real Supabase Edge Function when configured
    if (supabaseUrl && supabaseAnonKey) {
      try {
        const upstream = await fetch(`${supabaseUrl}/functions/v1/create-checkout-session`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${supabaseAnonKey}`,
          },
          body: JSON.stringify(req.body),
        });
        const data = await upstream.json();
        res.status(upstream.status).json(data);
        return;
      } catch (err) {
        res.status(502).json({ error: err instanceof Error ? err.message : "Upstream checkout error" });
        return;
      }
    }

    // Local preview checkout persistence (without external Stripe keys)
    const goalTitle = typeof req.body?.goalTitle === "string" && req.body.goalTitle.trim()
      ? req.body.goalTitle.trim().slice(0, 80)
      : "Japan Trip";
    const goalTargetUsd = Math.max(50, Math.min(250000, Number(req.body?.goalTargetUsd) || 2000));
    const avgOrderUsd = Math.max(5, Math.min(1000, Number(req.body?.avgOrderUsd) || 38));
    const utmSource = typeof req.body?.utmSource === "string" ? req.body.utmSource.slice(0, 100) : null;
    const creatorId = typeof req.body?.creatorId === "string" ? req.body.creatorId.slice(0, 100) : null;

    const existing = accountsByEmail.get(email);
    const id = existing?.id ?? crypto.randomUUID();
    const billingDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const record: AccountRecord = {
      id,
      email,
      subscription_status: "trial",
      trial_ends_at: billingDate,
      renewal_date: billingDate,
      goal_title: goalTitle,
      goal_target_usd: goalTargetUsd,
      avg_order_usd: avgOrderUsd,
      total_saved_usd: existing?.total_saved_usd ?? 0,
      utm_source: utmSource,
      creator_id: creatorId,
      paid_trial_cents: 100,
    };

    accountsByEmail.set(email, record);
    accountsById.set(id, record);

    const deepLinkToken = createToken(id, "ios_deeplink");
    const portalToken = createToken(id, "portal_magic_link");

    analyticsLog.push({
      eventName: "trial_paid_1usd",
      properties: { utm_source: utmSource, creator_id: creatorId, goal_title: goalTitle },
      createdAt: new Date().toISOString(),
    });

    res.json({
      mode: "preview",
      userId: id,
      deepLinkToken,
      deepLinkUrl: `trove://auth?token=${deepLinkToken}&user_id=${id}`,
      portalToken,
      firstAnnualBillingDate: billingDate,
      profile: record,
    });
  });

  app.post("/api/portal", async (req, res) => {
    const action = req.body?.action;

    if (supabaseUrl && supabaseAnonKey) {
      const fnName = action === "cancel_refund" ? "portal-cancel-refund" : "auth-token";
      try {
        const upstream = await fetch(`${supabaseUrl}/functions/v1/${fnName}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${supabaseAnonKey}`,
          },
          body: JSON.stringify(req.body),
        });
        const data = await upstream.json();
        res.status(upstream.status).json(data);
        return;
      } catch (err) {
        res.status(502).json({ error: err instanceof Error ? err.message : "Upstream portal error" });
        return;
      }
    }

    if (action === "issue_magic_link") {
      const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: "Enter a valid email address." });
        return;
      }

      const account = accountsByEmail.get(email);
      if (!account) {
        res.status(404).json({
          error: "No subscription found for that email yet. Start a $1 trial first to manage it here.",
        });
        return;
      }

      const token = createToken(account.id, "portal_magic_link");
      res.json({
        sent: true,
        previewMagicToken: token,
        message: "One-time sign-in link ready.",
      });
      return;
    }

    if (action === "exchange") {
      const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
      const record = tokenMap.get(token);
      if (!record || record.consumed || record.expiresAt <= Date.now()) {
        res.status(401).json({ error: "Invalid or expired sign-in link." });
        return;
      }
      record.consumed = true;
      const profile = accountsById.get(record.userId);
      if (!profile) {
        res.status(404).json({ error: "Profile not found." });
        return;
      }
      const freshPortalToken = createToken(profile.id, "portal_magic_link");
      res.json({ profile, portalToken: freshPortalToken });
      return;
    }

    if (action === "cancel_refund") {
      const portalToken = typeof req.body?.portalToken === "string" ? req.body.portalToken.trim() : "";
      const record = tokenMap.get(portalToken);
      if (!record || record.consumed || record.expiresAt <= Date.now()) {
        res.status(401).json({ error: "Session expired. Please request a fresh sign-in link." });
        return;
      }
      record.consumed = true;
      const profile = accountsById.get(record.userId);
      if (!profile) {
        res.status(404).json({ error: "Account not found." });
        return;
      }

      profile.subscription_status = "canceled";
      const refundedUsd = Number((profile.paid_trial_cents / 100).toFixed(2));
      profile.paid_trial_cents = 0;

      res.json({
        status: "canceled",
        refundedAmountUsd: refundedUsd,
        message:
          refundedUsd > 0
            ? `Subscription canceled and $${refundedUsd.toFixed(2)} refunded automatically.`
            : "Subscription canceled immediately. No future charges will occur.",
      });
      return;
    }

    res.status(400).json({ error: "Unsupported portal action" });
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Trove server running at http://localhost:${port}`);
  });
}

startServer();
