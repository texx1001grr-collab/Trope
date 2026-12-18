import React, { useEffect, useState } from "react";
import { CheckCircle2, Lock, Mail, ShieldCheck, XCircle } from "lucide-react";
import { MagneticButton } from "./MotionPrimitives";
import { formatUsd, isValidEmail } from "../lib/funnelMath";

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

interface ManagePortalProps {
  initialToken: string | null;
  defaultEmail: string;
  embedded?: boolean;
  onStatusChanged?: (status: PortalProfile["subscription_status"]) => void;
}

export const ManagePortal: React.FC<ManagePortalProps> = ({
  initialToken,
  defaultEmail,
  embedded = false,
  onStatusChanged,
}) => {
  const [email, setEmail] = useState(defaultEmail);
  const [previewMagicToken, setPreviewMagicToken] = useState<string | null>(null);
  const [portalToken, setPortalToken] = useState<string | null>(initialToken);
  const [profile, setProfile] = useState<PortalProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelResult, setCancelResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const exchangeToken = async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "exchange", token }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Invalid or expired sign-in link");
      setProfile(json.profile);
      setPortalToken(json.portalToken ?? token);
      setPreviewMagicToken(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify link");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialToken) {
      void exchangeToken(initialToken);
    }
  }, [initialToken]);

  const handleRequestMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPreviewMagicToken(null);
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
      if (!res.ok) throw new Error(json.error ?? "Failed to send sign-in link");
      if (json.previewMagicToken) {
        setPreviewMagicToken(json.previewMagicToken);
      }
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
      setProfile((prev) =>
        prev ? { ...prev, subscription_status: "canceled" } : prev,
      );
      onStatusChanged?.("canceled");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancellation failed");
    } finally {
      setCancelLoading(false);
    }
  };

  const innerContent = (
    <>
      {!embedded && (
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-[#596CFF] mb-1">
              Subscription
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-[#191C2B]">
              Manage plan
            </h1>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#F7F6F2] flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4 text-[#191C2B]" />
          </div>
        </div>
      )}

        {loading ? (
          <div className="p-5 rounded-2xl bg-[#F7F6F2] text-sm text-[#191C2B] font-medium">
            Verifying account link...
          </div>
        ) : profile ? (
          <div className="space-y-6 animate-trove-step">
            <div className="p-5 rounded-2xl bg-[#F7F6F2] space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#777986]">Account</span>
                <span className="font-medium text-[#191C2B] truncate">{profile.email}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#777986]">Status</span>
                <span
                  className="inline-flex items-center gap-1.5 font-semibold capitalize text-[#191C2B]"
                  data-testid="portal-status"
                >
                  {profile.subscription_status === "trial" ||
                  profile.subscription_status === "active" ? (
                    <CheckCircle2 className="w-4 h-4 text-[#104935]" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#777986]" />
                  )}
                  {profile.subscription_status}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#777986]">Goal</span>
                <span className="font-medium text-[#191C2B] font-num tabular-nums">
                  {profile.goal_title} ({formatUsd(profile.goal_target_usd)})
                </span>
              </div>
              {profile.renewal_date && profile.subscription_status !== "canceled" && (
                <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#E6E4DD]">
                  <span className="text-[#777986]">Next billing</span>
                  <span className="font-num tabular-nums font-medium text-[#191C2B]">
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
              <div className="p-4 rounded-2xl bg-[#D8F36A]/45 text-[#191C2B] text-sm flex items-start gap-2.5 leading-relaxed">
                <CheckCircle2 className="w-5 h-5 text-[#191C2B] shrink-0 mt-0.5" />
                <span>{cancelResult}</span>
              </div>
            ) : profile.subscription_status !== "canceled" ? (
              <MagneticButton
                type="button"
                disabled={cancelLoading}
                loading={cancelLoading}
                onClick={handleOneTapCancelRefund}
                className="w-full py-4 px-6 rounded-full bg-[#FF705F] text-white text-sm font-semibold hover:bg-[#EB5E4D] disabled:opacity-60 min-h-[50px] cursor-pointer"
              >
                {cancelLoading
                  ? "Canceling..."
                  : "Cancel & refund in 1 tap"}
              </MagneticButton>
            ) : (
              <div className="p-4 rounded-2xl bg-[#F7F6F2] text-sm text-[#777986]">
                Subscription canceled. No future charges will occur.
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleRequestMagicLink} className="space-y-4">
            <div>
              <label
                className="block text-xs font-medium text-[#777986] mb-1.5"
                htmlFor="manage-email"
              >
                Checkout email
              </label>
              <input
                id="manage-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-3.5 rounded-xl border border-[#E6E4DD] bg-[#F7F6F2] text-base text-[#191C2B] focus:outline-none focus:border-[#596CFF]"
              />
            </div>
            <MagneticButton
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-full bg-[#596CFF] text-white text-sm font-semibold hover:bg-[#4558EB] inline-flex items-center justify-center gap-2 min-h-[48px] cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              Send sign-in link
            </MagneticButton>

            {previewMagicToken && (
              <div className="p-4 rounded-2xl bg-[#D8F36A]/45 text-[#191C2B] text-sm space-y-2 animate-trove-step">
                <p className="font-medium">Magic link ready for {email}:</p>
                <button
                  type="button"
                  onClick={() => exchangeToken(previewMagicToken)}
                  className="underline underline-offset-4 font-semibold hover:text-[#596CFF] transition-colors cursor-pointer"
                >
                  Open account portal
                </button>
              </div>
            )}
          </form>
        )}

        {error && (
          <p className="mt-4 text-sm text-[#D93E30] font-medium" role="alert">
            {error}
          </p>
        )}

      <div className="mt-7 pt-5 border-t border-[#E6E4DD] flex items-center gap-2 text-xs text-[#777986]">
        <ShieldCheck className="w-4 h-4 text-[#596CFF] shrink-0" />
        <span>30-day guarantee · Statement: TROVE APP SAVINGS</span>
      </div>
    </>
  );

  if (embedded) {
    return <div className="space-y-4">{innerContent}</div>;
  }

  return (
    <section className="max-w-xl mx-auto px-5 py-6 animate-trove-step">
      <div className="bg-[#FFFFFF] border border-[#E6E4DD] rounded-[28px] p-6 sm:p-8 trove-shadow-subtle">
        {innerContent}
      </div>
    </section>
  );
};

