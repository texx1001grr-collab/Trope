"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Smartphone, ArrowRight } from "lucide-react";
import { formatUsd } from "@/lib/funnelMath";

interface PostCheckoutData {
  userId: string;
  deepLinkToken: string;
  deepLinkUrl: string;
  profile?: {
    email: string;
    goal_title: string;
    goal_target_usd: number;
    trial_ends_at: string;
  };
}

function WelcomeContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id") ?? "";
  const [data, setData] = useState<PostCheckoutData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) {
      setLoading(false);
      return;
    }
    fetch("/api/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "issue_post_checkout_token", sessionId }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Could not load your activation link");
        setData(json);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Activation error"))
      .finally(() => setLoading(false));
  }, [sessionId]);

  const appStoreUrl =
    process.env.NEXT_PUBLIC_IOS_APP_STORE_URL ?? "https://apps.apple.com/us/app/trove/id000000000";

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#1A1D1B] flex flex-col">
      <header className="w-full border-b border-[#DDD6C9] bg-[#F6F3EC]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/" className="font-display text-2xl font-semibold text-[#182C22]">
            Trove
          </Link>
          <Link href="/manage" className="text-sm font-medium text-[#5C625B] hover:text-[#182C22] transition-colors">
            Manage Plan
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-5 py-12 animate-trove-step">
        <div className="bg-[#FBF9F4] border border-[#DDD6C9] rounded-[28px] p-8 trove-shadow-soft">
          <div className="w-11 h-11 rounded-2xl bg-[#ECE6DA] flex items-center justify-center mb-5">
            <CheckCircle2 className="w-6 h-6 text-[#182C22]" />
          </div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#182C22] mb-2">
            Your $1 trial is active.
          </h1>
          <p className="text-sm text-[#5C625B] mb-6 leading-relaxed">
            {data?.profile
              ? `Synced for ${data.profile.email}. Your evening shield is ready to protect your ${data.profile.goal_title} (${formatUsd(data.profile.goal_target_usd)}) goal.`
              : "Install Trove on your iPhone and tap below to sync your subscription automatically."}
          </p>

          {loading ? (
            <div className="p-4 rounded-2xl bg-[#ECE6DA] text-sm text-[#5C625B]">
              Preparing your one-time iPhone activation link...
            </div>
          ) : error ? (
            <div className="p-4 rounded-2xl bg-[#F4E4E2] text-sm text-[#9B4438] mb-5">
              {error}
            </div>
          ) : (
            <div className="space-y-3">
              <a
                href={data?.deepLinkUrl ?? "trove://auth"}
                className="w-full py-4 px-6 rounded-xl bg-[#182C22] text-[#FBF9F4] text-base font-semibold hover:bg-[#112119] transition-colors flex items-center justify-center gap-2 min-h-[52px]"
              >
                <Smartphone className="w-5 h-5" />
                Open Trove App
                <ArrowRight className="w-4 h-4" />
              </a>

              <a
                href={appStoreUrl}
                className="w-full py-3.5 px-6 rounded-xl border border-[#DDD6C9] bg-white text-[#1A1D1B] text-sm font-semibold hover:bg-[#ECE6DA] transition-colors flex items-center justify-center"
              >
                Download Trove on the iOS App Store
              </a>
            </div>
          )}

          <p className="mt-6 text-xs text-[#5C625B] text-center">
            Need help or prefer to cancel?{" "}
            <Link href="/manage" className="underline text-[#182C22] font-medium">
              Open self-serve portal
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default function WelcomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F3EC]" />}>
      <WelcomeContent />
    </Suspense>
  );
}
