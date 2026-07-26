"use client";

import { DisclosureNotice } from "./DisclosureNotice";
import { FlowOutcome, FlowShell, RunButton } from "./FlowShell";
import { WorldProofWidget } from "./WorldProofWidget";
import { useWorldFlow } from "./useWorldFlow";
import { type FlowProps, WORLD_ID_DISCLOSURE } from "./worldClient";
import { ShieldCheckIcon } from "@heroicons/react/24/outline";
import { WORLD_ACTIONS } from "~~/services/world/config";

/**
 * Proof of personhood for one node.
 *
 * World ID 4.0 asks for a credential, not a "level": `proof_of_human` resolves to an Orb
 * credential where one exists and falls back to a legacy Orb proof otherwise, so the app
 * no longer picks the strength — it reads back which credential actually answered.
 */
export const WorldIdFlow = ({ disabled, entityId, onComplete }: FlowProps) => {
  const flow = useWorldFlow({ action: WORLD_ACTIONS.verifyHuman, route: "verify", onComplete });

  const run = () =>
    flow.start({
      spec: { credential: "proof_of_human", signal: entityId },
      body: { entityId, signal: entityId },
    });

  return (
    <FlowShell
      icon={<ShieldCheckIcon className="h-5 w-5" aria-hidden="true" />}
      title="World ID proof"
      badge={`action · ${WORLD_ACTIONS.verifyHuman}`}
      simulated={flow.last?.simulated}
      description="Proof of personhood, bound to this one action by a nullifier hash. Verification is not authority — it moves the node to verified, and nothing more."
    >
      <ul className="mt-4 space-y-1.5 text-sm text-muted-foreground">
        <li>
          The proof is scoped to <span className="font-mono text-xs">{WORLD_ACTIONS.verifyHuman}</span>, so its
          nullifier cannot be replayed against another action or another relying party.
        </li>
        <li>
          The subject id travels as the signal, binding this proof to this node — the same person verifying a different
          node produces a different signal hash.
        </li>
        <li>A second attempt by the same person for this action is refused with HTTP 409, not quietly accepted.</li>
      </ul>

      <DisclosureNotice {...WORLD_ID_DISCLOSURE} />
      <RunButton pending={flow.busy} disabled={disabled} label="Request proof in World App" onClick={run} />
      <FlowOutcome error={flow.error} payload={flow.last} />
      <WorldProofWidget {...flow.widget} />
    </FlowShell>
  );
};
