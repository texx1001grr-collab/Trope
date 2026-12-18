import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Globe,
  Lock,
  Plus,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Utensils,
} from "lucide-react";
import {
  computeProtectionStatus,
  formatWindowRangeLabel,
  normalizeAndValidateDomain,
  type PermissionMode,
} from "../lib/funnelMath";
import type { CooldownOption, ProtectionSettings } from "../lib/troveStore";
import { MagneticButton, ToggleSwitch } from "./MotionPrimitives";

interface ProtectionManagerProps {
  protection: ProtectionSettings;
  windowStart: string;
  windowEnd: string;
  onUpdateProtection: (patch: Partial<ProtectionSettings>) => void;
  onUpdateWindow: (start: string, end: string) => void;
  onPreviewShield: () => void;
  onClose?: () => void;
}

const WINDOW_CHOICES = [
  { label: "7:30 PM – 12:30 AM", start: "19:30:00", end: "00:30:00" },
  { label: "8:30 PM – 1:30 AM", start: "20:30:00", end: "01:30:00" },
  { label: "6:00 PM – 11:00 PM", start: "18:00:00", end: "23:00:00" },
];

export const ProtectionManager: React.FC<ProtectionManagerProps> = ({
  protection,
  windowStart,
  windowEnd,
  onUpdateProtection,
  onUpdateWindow,
  onPreviewShield,
  onClose,
}) => {
  const [newDomain, setNewDomain] = useState("");
  const [domainError, setDomainError] = useState<string | null>(null);

  const windowLabel = formatWindowRangeLabel(windowStart, windowEnd);
  const status = computeProtectionStatus({
    shieldEnabled: protection.shieldEnabled,
    foodCategoryOn: protection.foodCategoryOn,
    shoppingCategoryOn: protection.shoppingCategoryOn,
    domainsCount: protection.domains.length,
    permissionMode: protection.permissionMode,
    windowLabel,
  });

  const handleAddDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const res = normalizeAndValidateDomain(newDomain);
    if (!res.valid) {
      setDomainError(res.error ?? "Invalid domain");
      return;
    }
    if (protection.domains.includes(res.domain)) {
      setDomainError(`${res.domain} is already listed.`);
      return;
    }
    setDomainError(null);
    onUpdateProtection({ domains: [...protection.domains, res.domain] });
    setNewDomain("");
  };

  const handlePermissionToggle = (mode: PermissionMode) => {
    onUpdateProtection({ permissionMode: mode });
  };

  return (
    <div className="space-y-5 animate-trove-step" data-testid="protection-manager">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="w-10 h-10 rounded-full bg-[#FFFFFF] border border-[#E6E4DD] hover:bg-[#EFEDE6] flex items-center justify-center text-[#191C2B] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[#191C2B]">
              Evening protection
            </h2>
            <p className="text-xs text-[#777986] font-num tabular-nums">{windowLabel}</p>
          </div>
        </div>

        <MagneticButton
          type="button"
          onClick={onPreviewShield}
          className="px-4 py-2 rounded-full bg-[#191C2B] hover:bg-[#2C314B] text-white text-xs font-semibold min-h-[38px] cursor-pointer whitespace-nowrap"
        >
          Preview shield
        </MagneticButton>
      </div>

      {/* Master Shield Status + Visual Schedule */}
      <div className="p-5 sm:p-6 rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                status.tone === "protected"
                  ? "bg-[#7BD8B5]/35 text-[#104935]"
                  : status.tone === "warning"
                  ? "bg-[#FF705F]/20 text-[#B33122]"
                  : "bg-[#F7F6F2] text-[#777986]"
              }`}
            >
              {status.tone === "protected" ? (
                <ShieldCheck className="w-5 h-5" />
              ) : status.tone === "warning" ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#191C2B]" data-testid="protection-badge">
                {status.badgeLabel}
              </div>
              <div className="text-xs text-[#777986]">{status.detailLabel}</div>
            </div>
          </div>

          <ToggleSwitch
            checked={protection.shieldEnabled}
            onToggle={() =>
              onUpdateProtection({ shieldEnabled: !protection.shieldEnabled })
            }
            label="Master evening shield"
            activeColor="#596CFF"
          />
        </div>

        {/* Visual Evening Schedule Bar + Window Selector */}
        <div className="space-y-2.5 pt-2 border-t border-[#E6E4DD]">
          <div className="flex items-center justify-between text-xs text-[#777986]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#191C2B]">
              <Clock className="w-3.5 h-3.5 text-[#596CFF]" />
              Schedule window
            </span>
            <span className="font-num tabular-nums font-semibold text-[#191C2B]">
              {windowLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {WINDOW_CHOICES.map((choice) => {
              const active =
                windowStart === choice.start && windowEnd === choice.end;
              return (
                <button
                  key={choice.label}
                  type="button"
                  onClick={() => onUpdateWindow(choice.start, choice.end)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-num tabular-nums font-semibold cursor-pointer transition-colors min-h-[40px] ${
                    active
                      ? "bg-[#596CFF] text-white border-[#596CFF]"
                      : "bg-[#F7F6F2] text-[#191C2B] border-[#E6E4DD] hover:bg-[#EFEDE6]"
                  }`}
                >
                  {choice.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Categories & Cooldown */}
      <div className="p-5 sm:p-6 rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-semibold text-[#191C2B]">
            Shielded categories & cooldown
          </div>
          <span className="text-xs font-semibold text-[#596CFF] font-num tabular-nums">
            Cooldown {protection.cooldown}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5 p-1 rounded-full bg-[#F7F6F2] border border-[#E6E4DD]">
          {(["15m", "1h", "6h", "24h"] as CooldownOption[]).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onUpdateProtection({ cooldown: opt })}
              className={`py-2 rounded-full text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                protection.cooldown === opt
                  ? "bg-[#596CFF] text-white"
                  : "text-[#777986] hover:text-[#191C2B]"
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        <div className="divide-y divide-[#E6E4DD]">
          <div className="py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F7F6F2] text-[#191C2B] flex items-center justify-center shrink-0">
                <Utensils className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-[#191C2B]">
                Food delivery apps
              </span>
            </div>
            <ToggleSwitch
              checked={protection.foodCategoryOn}
              onToggle={() =>
                onUpdateProtection({ foodCategoryOn: !protection.foodCategoryOn })
              }
              label="Food delivery apps"
              activeColor="#596CFF"
            />
          </div>

          <div className="py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F7F6F2] text-[#191C2B] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-[#191C2B]">
                Marketplace shopping
              </span>
            </div>
            <ToggleSwitch
              checked={protection.shoppingCategoryOn}
              onToggle={() =>
                onUpdateProtection({
                  shoppingCategoryOn: !protection.shoppingCategoryOn,
                })
              }
              label="Marketplace shopping"
              activeColor="#596CFF"
            />
          </div>
        </div>
      </div>

      {/* Custom Websites with Strict Validation & Empty State */}
      <div className="p-5 sm:p-6 rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#191C2B]">Blocked websites</h3>
          <span className="text-xs font-num tabular-nums text-[#777986]">
            {protection.domains.length} sites
          </span>
        </div>

        <form onSubmit={handleAddDomain} className="flex gap-2">
          <input
            type="text"
            value={newDomain}
            onChange={(e) => {
              setNewDomain(e.target.value);
              if (domainError) setDomainError(null);
            }}
            placeholder="e.g. instacart.com"
            aria-label="Add website domain"
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#E6E4DD] bg-[#F7F6F2] text-xs text-[#191C2B] focus:outline-none focus:border-[#596CFF]"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#191C2B] hover:bg-[#2C314B] text-white text-xs font-semibold inline-flex items-center gap-1 min-h-[44px] cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </form>

        {domainError && (
          <p className="text-xs font-medium text-[#D93E30]" role="alert">
            {domainError}
          </p>
        )}

        {protection.domains.length === 0 ? (
          <div className="py-5 text-center rounded-2xl bg-[#F7F6F2] text-xs text-[#777986]">
            No custom websites added.
          </div>
        ) : (
          <div className="divide-y divide-[#E6E4DD]">
            {protection.domains.map((domain) => (
              <div key={domain} className="py-2 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#191C2B]">
                  <Globe className="w-3.5 h-3.5 text-[#777986]" />
                  {domain}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProtection({
                      domains: protection.domains.filter((d) => d !== domain),
                    })
                  }
                  aria-label={`Remove ${domain}`}
                  className="p-2 cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center text-[#777986] hover:text-[#B33122]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Honest Screen Time Boundary & Simulation Mode */}
      <div className="p-5 rounded-[24px] bg-[#F7F6F2] border border-[#E6E4DD] space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#191C2B]">
            <Shield className="w-4 h-4 text-[#596CFF]" />
            iOS Screen Time status
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => handlePermissionToggle("authorized")}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                protection.permissionMode === "authorized"
                  ? "bg-[#596CFF] text-white"
                  : "bg-[#FFFFFF] text-[#777986] border border-[#E6E4DD]"
              }`}
            >
              Preview on
            </button>
            <button
              type="button"
              onClick={() => handlePermissionToggle("needed")}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                protection.permissionMode === "needed"
                  ? "bg-[#FF705F] text-white"
                  : "bg-[#FFFFFF] text-[#777986] border border-[#E6E4DD]"
              }`}
            >
              Needed
            </button>
          </div>
        </div>
        <p className="text-[#777986] leading-relaxed">
          Real system blocking of external apps requires Apple Screen Time (FamilyControls) on iPhone. Browser mode previews shield prompts and tracks your virtual savings jar.
        </p>
      </div>
    </div>
  );
};
