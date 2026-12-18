"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Lock, Mail, ShieldCheck } from "lucide-react";
import { formatUsd, isValidEmail } from "@/lib/funnelMath";

interface PortalProfile {
  id: string;
  email: string;
  subscription_status: "trial" | "active" | "canceled" | "expired";
  trial_ends_at: string | null;
  renewal_date: string | null;
  goal_title: string;
  goal_target_usd: number;
  total_saved_usd: number;
}

function ManageContent() {
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token");

  const [email, setEmail] = useState("");
  const [linkSentMsg, setLinkSentMsg] = useState<string | null>(null);
  const [portalToken, setPortalToken] = useState<string | null>(tokenFromUrl);
  const [profile, setProfile] = useState<PortalProfile | null>(null);
  const [loading, setLoading] = useState(Boolean(tokenFromUrl));
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelResult, setCancelResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tokenFromUrl) return;
    fetch("/api/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "exchange", token: tokenFromUrl }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Invalid or expired sign-in link");
        setProfile(json.profile);
        setPortalToken(json.portalToken ?? tokenFromUrl);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not verify link"))
      .finally(() => setLoading(false));
  }, [tokenFromUrl]);

  const handleRequestMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLinkSentMsg(null);
    if (!isValidEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "issue_magic_link", email }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to send link");
      setLinkSentMsg(json.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  };

  const handleOneTapCancelRefund = async () => {
    if (!portalToken) return;
    setCancelLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel_refund", portalToken }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Cancellation failed");
      setCancelResult(json.message);
      setProfile((prev) => (prev ? { ...prev, subscription_status: "canceled" } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancellation failed");
    } finally {
      setCancelLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#1A1D1B] flex flex-col">
      <header className="w-full border-b border-[#DDD6C9] bg-[#F6F3EC]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/" className="font-display text-2xl font-semibold text-[#182C22]">
            Trove
          </Link>
          <Link href="/" className="text-sm font-medium text-[#5C625B] hover:text-[#182C22] transition-colors">
            Back to Home
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-5 py-12 animate-trove-step">
        <div className="bg-[#FBF9F4] border border-[#DDD6C9] rounded-[28px] p-8 trove-shadow-soft">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <p className="text-xs font-medium text-[#5C625B] mb-1">
                Self-Serve Account &amp; Billing
              </p>
              <h1 className="font-display text-3xl font-medium tracking-tight text-[#182C22]">
                Manage Subscription
              </h1>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#ECE6DA] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-[#182C22]" />
            </div>
          </div>

          <p className="text-sm text-[#5C625B] mb-6 leading-relaxed">
            View your renewal schedule or cancel and trigger an automatic 30-day guarantee refund in one tap.
          </p>

          {loading ? (
            <div className="p-4 rounded-2xl bg-[#ECE6DA] text-sm text-[#182C22]">
              Verifying your account...
            </div>
          ) : profile ? (
            <div className="space-y-6">
              <div className="p-5 rounded-2xl bg-[#ECE6DA] space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#5C625B]">Account</span>
                  <span className="font-medium text-[#1A1D1B]">{profile.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5C625B]">Status</span>
                  <span className="font-semibold capitalize text-[#182C22]">{profile.subscription_status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5C625B]">Goal</span>
                  <span className="font-medium font-mono-num">
                    {profile.goal_title} ({formatUsd(profile.goal_target_usd)})
                  </span>
                </div>
                {profile.renewal_date && profile.subscription_status !== "canceled" && (
                  <div className="flex justify-between pt-2 border-t border-[#DDD6C9]">
                    <span className="text-[#5C625B]">Next billing date</span>
                    <span className="font-mono-num font-medium text-[#182C22]">
                      {new Date(profile.renewal_date).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                )}
              </div>

              {cancelResult ? (
                <div className="p-4 rounded-2xl bg-[#E3EDE7] border border-[#6D9D81]/35 text-[#182C22] text-sm flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{cancelResult}</span>
                </div>
              ) : profile.subscription_status !== "canceled" ? (
                <button
                  type="button"
                  disabled={cancelLoading}
                  onClick={handleOneTapCancelRefund}
                  className="w-full py-4 px-6 rounded-xl bg-[#9B4438] text-[#FBF9F4] text-sm font-semibold hover:bg-[#82362C] disabled:opacity-60 transition-colors min-h-[50px] cursor-pointer"
                >
                  {cancelLoading
                    ? "Processing Instant Cancellation & Refund..."
                    : "Cancel Subscription & Refund in 1 Tap"}
                </button>
              ) : (
                <p className="text-sm text-[#5C625B]">
                  Your subscription is canceled. No future charges will occur.
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleRequestMagicLink} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C625B] mb-1.5" htmlFor="manage-email">
                  Email used at checkout
                </label>
                <input
                  id="manage-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-3.5 rounded-xl border border-[#DDD6C9] bg-white text-base focus:outline-none focus:border-[#182C22]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-6 rounded-xl bg-[#182C22] text-[#FBF9F4] text-sm font-semibold hover:bg-[#112119] transition-colors inline-flex items-center justify-center gap-2 min-h-[48px] cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                Send Magic Sign-In Link
              </button>
              {linkSentMsg && (
                <p className="text-sm text-[#182C22] font-medium">{linkSentMsg}</p>
              )}
            </form>
          )}

          {error && <p className="mt-4 text-sm text-[#9B4438] font-medium">{error}</p>}

          <div className="mt-7 pt-5 border-t border-[#DDD6C9] space-y-2 text-xs text-[#5C625B] leading-relaxed">
            <div className="flex items-center gap-2 text-[#182C22] font-medium">
              <ShieldCheck className="w-4 h-4 text-[#6D9D81]" />
              <span>30-day money-back guarantee · Statement descriptor: TROVE APP SAVINGS</span>
            </div>
            <p>
              <strong className="text-[#182C22]">Data transparency:</strong> Screen Time app selections remain strictly on your iPhone, and no bank credentials are ever collected.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function ManagePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F3EC]" />}>
      <ManageContent />
    </Suspense>
  );
}
