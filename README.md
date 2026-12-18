# Trove V1 — Late-Night Impulse Shield & Savings Sanctuary

Trove intercepts impulsive late-night food delivery orders and marketplace scrolling at the iOS Screen Time level, shows the impulse cost as a percentage of a real user goal, and credits every resisted evening to a virtual savings jar and an animated Keeper character.

## Repository Layout

- `/supabase` — PostgreSQL schema with Row Level Security (`user_profiles`, `block_windows`, `evening_sessions`, `analytics_events`, `one_time_auth_tokens`), `pg_cron` 48-hour pre-billing job, and Deno Edge Functions (`create-checkout-session`, `stripe-webhook`, `portal-cancel-refund`, `send-prebilling-reminder`, `auth-token`, `delete-account`).
- `/web` — Next.js (App Router, TypeScript, Tailwind CSS) Web2App conversion funnel: 7-step quiz -> Personalized Annual Leak calculator -> $1 7-day trial / $79.99/yr Stripe checkout -> Post-checkout Universal Link / `trove://auth?token=...` screen -> `/manage` self-serve Magic Link & 1-tap cancel/refund portal.
- `/ios` — Swift 5.9+ / SwiftUI (iOS 17.0+) application + `SharedCore` Swift Package + `DeviceActivityMonitorExtension`, `ShieldConfigurationExtension`, `ShieldActionExtension`, and `TroveWidgetExtension`.

---

## 1. Supabase & Stripe Setup

1. Create a Supabase project and install the Supabase CLI:
   ```bash
   supabase login
   supabase link --project-ref <YOUR_PROJECT_REF>
   supabase db push
   ```
2. In Stripe Dashboard (US / USD):
   - Create a recurring annual price of **$79.99 / year** (`STRIPE_ANNUAL_PRICE_ID`).
   - Optionally create a one-time **$1.00** price (`STRIPE_TRIAL_PRICE_ID`); otherwise `create-checkout-session` generates it inline.
   - Set your account statement descriptor to **`TROVE APP SAVINGS`**.
   - Create a Webhook endpoint pointing to `https://<PROJECT_REF>.supabase.co/functions/v1/stripe-webhook` listening for:
     - `checkout.session.completed`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.payment_failed`
     - `charge.dispute.created`
3. Copy `/supabase/.env.example` secrets into Supabase Edge Function Secrets:
   ```bash
   supabase secrets set --env-file supabase/.env
   supabase functions deploy create-checkout-session
   supabase functions deploy stripe-webhook
   supabase functions deploy portal-cancel-refund
   supabase functions deploy send-prebilling-reminder
   supabase functions deploy auth-token
   supabase functions deploy delete-account
   ```
4. Configure `app.supabase_functions_url` and `app.cron_secret` in Postgres so `pg_cron` runs `send-prebilling-reminder` every hour.

---

## 2. Web2App Funnel (`/web`)

1. Copy `/web/.env.example` to `/web/.env.local` and fill in your Supabase URL, anon key, service role key, Stripe keys, and App Store URL.
2. Update `/web/public/.well-known/apple-app-site-association` with your Apple Team ID (`TEAMID.com.trove.app`).
3. Install and run:
   ```bash
   cd web
   npm install
   npm run dev
   ```
4. Deploy to Vercel or any Node host and set `WEB_APP_URL` in Supabase secrets to your production domain.

---

## 3. iOS App, Entitlements & Building on a Physical iPhone

> **Important:** Apple's `FamilyControls` / `ManagedSettings` / `DeviceActivity` APIs require a **physical iPhone** (iOS 17.0+) and Apple approval for the `com.apple.developer.family-controls` entitlement. They cannot block apps inside the Xcode Simulator.

1. **Request Family Controls Entitlement:**
   - Log in to [developer.apple.com/contact/request/family-controls-distribution](https://developer.apple.com/contact/request/family-controls-distribution) and request `com.apple.developer.family-controls` (Distribution) for your App ID (`com.trove.app`) and all three Screen Time extension App IDs (`com.trove.app.device-activity-monitor`, `com.trove.app.shield-configuration`, `com.trove.app.shield-action`).
2. **Create App Group:**
   - In Apple Developer Portal -> Identifiers -> App Groups, register **`group.com.trove.app`** and enable it on all 5 targets (`TroveApp`, `DeviceActivityMonitorExtension`, `ShieldConfigurationExtension`, `ShieldActionExtension`, `TroveWidgetExtension`).
3. **Generate Xcode Project & Configure Secrets:**
   - Copy `/ios/Config.plist.example` to `/ios/TroveApp/Config.plist` with your Supabase URL and anon key.
   - Install [XcodeGen](https://github.com/yonaskolb/XcodeGen) and generate `Trove.xcodeproj`:
     ```bash
     cd ios
     xcodegen generate
     open Trove.xcodeproj
     ```
4. **Run `SharedCore` Unit Tests:**
   ```bash
   cd ios/SharedCore
   swift test
   ```
5. **Build to Physical iPhone:**
   - Select your Apple Developer Team under Signing & Capabilities for all 5 targets, connect a physical iPhone running iOS 17.0+, and press **Cmd + R** on the `TroveApp` scheme.
