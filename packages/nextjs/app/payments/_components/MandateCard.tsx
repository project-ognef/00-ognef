"use client";

import { formatCountdown } from "../_lib/hedera";
import { NoSymbolIcon } from "@heroicons/react/24/outline";
import { EvidenceRow, SimulatedTag } from "~~/components/ognef/EvidenceRow";
import { KindBadge } from "~~/components/ognef/KindBadge";
import { formatHbar } from "~~/types/ognef";
import type { CapabilityToken, Entity } from "~~/types/ognef";

type MandateState = "revoked" | "expired" | "exhausted" | "active";

const STATE_BADGE: Record<MandateState, { label: string; className: string }> = {
  revoked: { label: "revoked", className: "badge-error" },
  expired: { label: "expired", className: "badge-warning" },
  exhausted: { label: "cap reached", className: "badge-warning" },
  active: { label: "active", className: "badge-success" },
};

const stateOf = (mandate: CapabilityToken, nowMs: number): MandateState => {
  if (mandate.revokedAt) return "revoked";
  if (new Date(mandate.expiresAt).getTime() < nowMs) return "expired";
  if (mandate.spentTinybar >= mandate.spendCapTinybar) return "exhausted";
  return "active";
};

export const MandateCard = ({
  mandate,
  agent,
  nowMs,
  onRevoke,
}: {
  mandate: CapabilityToken;
  agent?: Entity;
  nowMs: number;
  onRevoke: (id: string) => void;
}) => {
  const state = stateOf(mandate, nowMs);
  const badge = STATE_BADGE[state];
  const remaining = Math.max(0, mandate.spendCapTinybar - mandate.spentTinybar);
  const dead = state === "revoked" || state === "expired";

  return (
    <div
      className={`panel p-4 ${dead ? "opacity-60 border-error/40" : ""}`}
      data-mandate-state={state}
      aria-disabled={dead}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`badge badge-sm ${badge.className} font-mono text-xs`}>{badge.label}</span>
            <span className={`font-mono text-sm ${dead ? "line-through" : "text-foreground"}`}>{mandate.scope}</span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <KindBadge kind="agent" />
            <span className="truncate">{agent ? agent.name : "unknown agent"}</span>
          </div>
        </div>
        <button
          className="btn btn-xs btn-outline btn-error"
          disabled={Boolean(mandate.revokedAt)}
          onClick={() => onRevoke(mandate.id)}
        >
          <NoSymbolIcon className="h-3.5 w-3.5" /> Revoke
        </button>
      </div>

      <div className="mt-3">
        <progress
          className={`progress w-full ${dead ? "progress-error" : "progress-primary"}`}
          value={Math.min(mandate.spentTinybar, mandate.spendCapTinybar)}
          max={mandate.spendCapTinybar}
        />
        <div className="mt-1 flex flex-wrap justify-between gap-2 font-mono text-xs text-muted-foreground">
          <span>
            {formatHbar(remaining)} remaining of {formatHbar(mandate.spendCapTinybar)}
          </span>
          <span>{formatHbar(mandate.spentTinybar)} spent</span>
        </div>
      </div>

      <p className={`mt-2 font-mono text-xs ${dead ? "text-error" : "text-warning"}`}>
        {mandate.revokedAt
          ? "revoked — no further spend"
          : formatCountdown(new Date(mandate.expiresAt).getTime() - nowMs)}
      </p>

      <div className="mt-3">
        <EvidenceRow label="Networks">{mandate.networkAllowlist.join(", ") || "none"}</EvidenceRow>
        <EvidenceRow label="Recipients">
          {mandate.allowlistAddresses.length > 0 ? mandate.allowlistAddresses.join(", ") : "any (unrestricted)"}
        </EvidenceRow>
        <EvidenceRow label="HTS token">
          <span className="font-mono">{mandate.hederaTokenId ?? "—"}</span>
          <SimulatedTag />
        </EvidenceRow>
        <EvidenceRow label="Replay nonce">
          <span className="font-mono break-all">{mandate.replayNonce ?? "—"}</span>
        </EvidenceRow>
      </div>
    </div>
  );
};
