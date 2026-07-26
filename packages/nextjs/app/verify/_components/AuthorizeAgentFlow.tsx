"use client";

import { useState } from "react";
import { AgentChain, type ChainStage } from "./AgentChain";
import { DisclosureNotice } from "./DisclosureNotice";
import { FlowOutcome, FlowShell, RunButton } from "./FlowShell";
import { WorldProofWidget } from "./WorldProofWidget";
import { useWorldFlow } from "./useWorldFlow";
import { AGENT_DISCLOSURE, type VerificationDraft, type WorldCheckPayload } from "./worldClient";
import { BoltIcon } from "@heroicons/react/24/outline";
import { WORLD_ACTIONS } from "~~/services/world/config";
import type { Entity } from "~~/types/ognef";

/**
 * The AgentKit primitive: an agent's authority is derived from a live human proof.
 *
 * The human proves personhood against `authorize-agent`, and only a proof that World
 * actually checked mints the mandate. A simulated run records evidence and stops there —
 * no mandate, no trust change — because a mandate with no verified root is the failure
 * mode this whole product exists to prevent.
 */
export const AuthorizeAgentFlow = ({
  disabled,
  humanId,
  humanName,
  agents,
  onAuthorized,
}: {
  disabled: boolean;
  humanId?: string;
  humanName: string;
  agents: Entity[];
  onAuthorized: (input: { draft: VerificationDraft; payload: WorldCheckPayload; agentId: string }) => void;
}) => {
  const [agentId, setAgentId] = useState("");
  const [stage, setStage] = useState<ChainStage>("idle");

  const agent = agents.find(entry => entry.id === agentId);

  const flow = useWorldFlow({
    action: WORLD_ACTIONS.authorizeAgent,
    route: "verify",
    onComplete: (draft, payload) => {
      setStage(payload.verified ? "minted" : "simulated");
      if (agentId) onAuthorized({ draft, payload, agentId });
    },
  });

  const run = () => {
    setStage("proving");
    return flow.start({
      spec: { credential: "proof_of_human", signal: agentId },
      body: { entityId: humanId, agentEntityId: agentId, signal: agentId },
    });
  };

  return (
    <FlowShell
      icon={<BoltIcon className="h-5 w-5" aria-hidden="true" />}
      title="Authorize an agent"
      badge={`action · ${WORLD_ACTIONS.authorizeAgent}`}
      simulated={flow.last?.simulated}
      description="The agent does not log in. A human proves personhood, and that proof is what mints the agent's mandate — so the agent's authority has a root you can point at and revoke."
    >
      <label className="mt-4 block">
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Agent to authorize</span>
        <select
          className="select select-bordered mt-2 w-full bg-background text-sm"
          value={agentId}
          onChange={event => setAgentId(event.target.value)}
        >
          <option value="">Select an agent from your Atlas…</option>
          {agents.map(entry => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
      </label>
      {agents.length === 0 && (
        <p className="mt-1 text-xs text-error">No agent nodes in the Atlas yet. Seed the demo graph first.</p>
      )}

      <AgentChain stage={stage} humanName={humanName} agentName={agent?.name ?? "Agent"} />

      <p className="mt-3 text-sm text-muted-foreground">
        The agent&rsquo;s signal is its node id, so the nullifier is scoped to{" "}
        <span className="font-mono text-xs">{WORLD_ACTIONS.authorizeAgent}</span> and this delegation. Authorizing a
        second agent needs a second proof; replaying this one is refused.
      </p>

      <DisclosureNotice {...AGENT_DISCLOSURE} />
      <RunButton
        pending={flow.busy}
        disabled={disabled || !agentId}
        label="Prove personhood, mint the mandate"
        onClick={run}
      />
      <FlowOutcome error={flow.error} payload={flow.last} />
      <WorldProofWidget {...flow.widget} />
    </FlowShell>
  );
};
