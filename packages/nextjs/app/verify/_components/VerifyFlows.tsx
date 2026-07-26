"use client";

import { useState } from "react";
import { IdentityCheckFlow } from "./IdentityCheckFlow";
import { SelfieCheckFlow } from "./SelfieCheckFlow";
import { WorldIdFlow } from "./WorldIdFlow";
import type { VerificationDraft } from "./worldClient";

const TABS = [
  { id: "world-id", label: "World ID proof" },
  { id: "selfie", label: "Selfie Check" },
  { id: "identity", label: "Identity Check" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/** The three sibling primitives. Each writes evidence; none of them grants authority. */
export const VerifyFlows = ({
  disabled,
  onComplete,
}: {
  disabled: boolean;
  onComplete: (draft: VerificationDraft) => void;
}) => {
  const [tab, setTab] = useState<TabId>("world-id");
  const flowProps = { disabled, onComplete };

  return (
    <div className="space-y-4">
      <div role="tablist" className="tabs tabs-box bg-surface">
        {TABS.map(entry => (
          <button
            key={entry.id}
            role="tab"
            type="button"
            aria-selected={tab === entry.id}
            className={`tab ${tab === entry.id ? "tab-active" : ""}`}
            onClick={() => setTab(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {disabled && (
        <div className="alert alert-warning alert-soft text-sm">Select a subject before running a check.</div>
      )}

      {tab === "world-id" && <WorldIdFlow {...flowProps} />}
      {tab === "selfie" && <SelfieCheckFlow {...flowProps} />}
      {tab === "identity" && <IdentityCheckFlow {...flowProps} />}
    </div>
  );
};
