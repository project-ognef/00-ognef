"use client";

import { useState } from "react";
import { AuthorizeAgentFlow } from "./AuthorizeAgentFlow";
import { IdentityCheckFlow } from "./IdentityCheckFlow";
import { SelfieCheckFlow } from "./SelfieCheckFlow";
import { WorldIdFlow } from "./WorldIdFlow";
import type { VerificationDraft, WorldCheckPayload } from "./worldClient";
import type { Entity } from "~~/types/ognef";

const TABS = [
  { id: "world-id", label: "World ID proof" },
  { id: "authorize-agent", label: "Authorize an agent" },
  { id: "selfie", label: "Selfie Check" },
  { id: "identity", label: "Identity Check" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/** Four primitives over one RP. Each writes evidence; only one of them mints authority. */
export const VerifyFlows = ({
  disabled,
  entityId,
  subjectName,
  agents,
  onComplete,
  onAuthorized,
}: {
  disabled: boolean;
  entityId?: string;
  subjectName: string;
  agents: Entity[];
  onComplete: (draft: VerificationDraft, payload: WorldCheckPayload) => void;
  onAuthorized: (input: { draft: VerificationDraft; payload: WorldCheckPayload; agentId: string }) => void;
}) => {
  const [tab, setTab] = useState<TabId>("world-id");
  const flowProps = { disabled, entityId, onComplete };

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
      {tab === "authorize-agent" && (
        <AuthorizeAgentFlow
          disabled={disabled}
          humanId={entityId}
          humanName={subjectName}
          agents={agents}
          onAuthorized={onAuthorized}
        />
      )}
      {tab === "selfie" && <SelfieCheckFlow {...flowProps} />}
      {tab === "identity" && <IdentityCheckFlow {...flowProps} />}
    </div>
  );
};
