"use client";

import { useState } from "react";
import { DisclosureNotice } from "./DisclosureNotice";
import { FlowOutcome, FlowShell, RunButton } from "./FlowShell";
import { WorldProofWidget } from "./WorldProofWidget";
import { useWorldFlow } from "./useWorldFlow";
import { type FlowProps, SELFIE_DISCLOSURE } from "./worldClient";
import { CameraIcon, ClockIcon } from "@heroicons/react/24/outline";
import { WORLD_ACTIONS } from "~~/services/world/config";

const DEFAULT_PURPOSE = "Unlock the courier robot's cargo hatch at the doorstep";

/**
 * Fresh presence, taken immediately before a physical action.
 *
 * The distinction this flow exists to make: a World ID face credential is valid for ninety
 * days, and a robot about to move in the physical world cannot act on a fact that old. We
 * ask for presence now, and the evidence we write lapses in ten minutes so that a later
 * decision has to ask again rather than lean on this one.
 */
export const SelfieCheckFlow = ({ disabled, entityId, onComplete }: FlowProps) => {
  const [purpose, setPurpose] = useState(DEFAULT_PURPOSE);
  const flow = useWorldFlow({
    action: WORLD_ACTIONS.freshPresence,
    route: "selfie-check",
    // Presence is the whole point, so we ask World App to run its user-presence check.
    requireUserPresence: true,
    onComplete,
  });

  const trimmed = purpose.trim();
  const run = () =>
    flow.start({ spec: { credential: "selfie", signal: entityId }, body: { entityId, purpose: trimmed } });

  return (
    <FlowShell
      icon={<CameraIcon className="h-5 w-5" aria-hidden="true" />}
      title="Selfie Check"
      badge={`action · ${WORLD_ACTIONS.freshPresence}`}
      simulated={flow.last?.simulated}
      description="Presence captured at the moment of the decision, used to gate one physical action. It is never used to build a face record."
    >
      <label className="mt-4 block">
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Physical action being gated
        </span>
        <input
          className="input input-bordered mt-2 w-full bg-background text-sm"
          value={purpose}
          maxLength={200}
          onChange={event => setPurpose(event.target.value)}
          placeholder={DEFAULT_PURPOSE}
        />
      </label>
      {!trimmed && <p className="mt-1 text-xs text-error">State what this presence check is gating.</p>}

      <div className="mt-4 rounded-xl border border-warning/40 bg-warning/5 p-4 text-sm">
        <div className="flex items-center gap-2 font-medium">
          <ClockIcon className="h-4 w-4" aria-hidden="true" />
          Why a face credential is not enough here
        </div>
        <p className="mt-2 text-muted-foreground">
          A World ID face credential says a human enrolled their face, and stays valid for up to ninety days. It answers
          &ldquo;has this person ever been verified&rdquo;. A robot about to move in the physical world needs the other
          question — <span className="text-foreground">is that person standing here right now</span> — because the risk
          being managed is coercion, absence and hand-off, none of which a 90-day-old credential can rule out.
        </p>
        <p className="mt-2 text-muted-foreground">
          So this evidence expires in <span className="font-mono text-foreground">10 minutes</span>. Any decision after
          that window has to ask again; it cannot reuse this one.
        </p>
      </div>

      <DisclosureNotice {...SELFIE_DISCLOSURE} />
      <RunButton pending={flow.busy} disabled={disabled || !trimmed} label="Check presence now" onClick={run} />
      <FlowOutcome error={flow.error} payload={flow.last} />
      {flow.last?.expiresAt && (
        <p className="mt-2 font-mono text-xs text-muted-foreground">
          presence valid until {new Date(flow.last.expiresAt).toLocaleTimeString()}
        </p>
      )}
      <WorldProofWidget {...flow.widget} />
    </FlowShell>
  );
};
