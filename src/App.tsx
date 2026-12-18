import React, { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { ManagePortal } from "./components/ManagePortal";
import { OnboardingFlow } from "./components/OnboardingFlow";
import { TroveAppShell } from "./components/TroveAppShell";
import { extractAttributionParams, inferGoalIcon } from "./lib/funnelMath";
import {
  createDefaultAppState,
  loadPersistedAppState,
  resetPersistedAppState,
  savePersistedAppState,
  type TroveAppState,
} from "./lib/troveStore";

type RootMode = "onboarding" | "retake_quiz" | "app" | "manage_direct";

export default function App() {
  const [appState, setAppState] = useState<TroveAppState>(() =>
    loadPersistedAppState(),
  );
  const [portalToken, setPortalToken] = useState<string | null>(null);
  const [rootMode, setRootMode] = useState<RootMode>(() => {
    if (typeof window === "undefined") return "onboarding";
    const params = new URLSearchParams(window.location.search);
    if (window.location.pathname === "/manage" || params.get("token")) {
      return "manage_direct";
    }
    if (params.get("autostart") === "1") {
      return "app";
    }
    return loadPersistedAppState().onboardingCompleted ? "app" : "onboarding";
  });

  // Hydrate attribution params & /manage token once on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const { utmSource, creatorId } = extractAttributionParams(
      window.location.search,
    );
    const token = params.get("token");
    if (token) setPortalToken(token);

    if (utmSource || creatorId) {
      setAppState((prev) => ({
        ...prev,
        answers: { ...prev.answers, utmSource, creatorId },
      }));
    }

    if (params.get("autostart") === "1") {
      setAppState((prev) =>
        prev.onboardingCompleted
          ? prev
          : { ...prev, onboardingCompleted: true },
      );
    }

    void fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventName: "app_opened",
        properties: { utm_source: utmSource, creator_id: creatorId },
      }),
    }).catch(() => {});
  }, []);

  // Persist every meaningful state change cleanly to localStorage
  useEffect(() => {
    savePersistedAppState(appState);
  }, [appState]);

  const syncQuizAnswersIntoState = (
    prev: TroveAppState,
    nextAnswersUpdater: (a: TroveAppState["answers"]) => TroveAppState["answers"],
  ): TroveAppState => {
    const nextAnswers = nextAnswersUpdater(prev.answers);
    const nextGoals = prev.goals.map((g, idx) =>
      idx === 0
        ? {
            ...g,
            title: nextAnswers.goalTitle.trim() || g.title,
            targetUsd:
              nextAnswers.goalTargetUsd >= 50
                ? nextAnswers.goalTargetUsd
                : g.targetUsd,
            icon: inferGoalIcon(nextAnswers.goalTitle || g.title),
          }
        : g,
    );

    return {
      ...prev,
      answers: nextAnswers,
      goals: nextGoals,
      protection: {
        ...prev.protection,
        foodCategoryOn: nextAnswers.impulseCategory !== "late_night_shopping",
        shoppingCategoryOn: nextAnswers.impulseCategory !== "food_delivery",
      },
    };
  };

  if (rootMode === "manage_direct") {
    return (
      <div className="min-h-screen bg-[#F7F6F2] text-[#191C2B] px-4 py-6 sm:py-10">
        <div className="max-w-xl mx-auto mb-4">
          <button
            type="button"
            onClick={() =>
              setRootMode(appState.onboardingCompleted ? "app" : "onboarding")
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFFFF] border border-[#E6E4DD] text-xs font-semibold text-[#191C2B] hover:bg-[#EFEDE6] cursor-pointer min-h-[38px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Trove
          </button>
        </div>
        <ManagePortal
          initialToken={portalToken}
          defaultEmail={appState.subscription.email || appState.answers.email}
          onStatusChanged={(status) => {
            if (status === "canceled") {
              setAppState((prev) => ({
                ...prev,
                subscription: { ...prev.subscription, status: "canceled" },
              }));
            }
          }}
        />
      </div>
    );
  }

  if (rootMode === "onboarding" || rootMode === "retake_quiz") {
    return (
      <OnboardingFlow
        mode={rootMode === "retake_quiz" ? "retake" : "first_launch"}
        answers={appState.answers}
        permissionMode={appState.protection.permissionMode}
        onChangeAnswers={(updater) =>
          setAppState((prev) => syncQuizAnswersIntoState(prev, updater))
        }
        onChangePermissionMode={(permissionMode) =>
          setAppState((prev) => ({
            ...prev,
            protection: { ...prev.protection, permissionMode },
          }))
        }
        onTrialActivated={(subscription) =>
          setAppState((prev) => ({ ...prev, subscription }))
        }
        onComplete={() => {
          setAppState((prev) => ({ ...prev, onboardingCompleted: true }));
          setRootMode("app");
        }}
        onOpenManagePortal={() => setRootMode("manage_direct")}
        onCancelRetake={() => setRootMode("app")}
      />
    );
  }

  return (
    <TroveAppShell
      state={appState}
      initialProfilePortalToken={portalToken}
      onUpdateState={setAppState}
      onRetakeQuiz={() => setRootMode("retake_quiz")}
      onResetApp={() => {
        resetPersistedAppState();
        setAppState(createDefaultAppState());
        setRootMode("onboarding");
      }}
    />
  );
}
