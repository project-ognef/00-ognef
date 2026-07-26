import type { ReactNode } from "react";
import { ArrowRightIcon, CpuChipIcon, KeyIcon, UserIcon } from "@heroicons/react/24/outline";

/**
 * The causal chain, rendered because it is the claim.
 *
 * An agent has no standing of its own here. A human proves personhood against the
 * `authorize-agent` action, and that proof is what mints the agent's mandate — remove the
 * proof and the mandate has no root, which is precisely what a generic login cannot say.
 */

export type ChainStage = "idle" | "proving" | "minted" | "simulated";

const stageIndex: Record<ChainStage, number> = { idle: 0, proving: 1, minted: 3, simulated: 1 };

const Step = ({ icon, title, detail, active }: { icon: ReactNode; title: string; detail: string; active: boolean }) => (
  <div
    className={`flex-1 rounded-xl border p-3 transition-colors ${
      active ? "border-primary bg-primary/10 glow-primary" : "border-border bg-surface-2/40"
    }`}
  >
    <div className="flex items-center gap-2 text-sm font-medium">
      <span className={active ? "text-primary" : "text-muted-foreground"}>{icon}</span>
      {title}
    </div>
    <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
  </div>
);

export const AgentChain = ({
  stage,
  humanName,
  agentName,
}: {
  stage: ChainStage;
  humanName: string;
  agentName: string;
}) => {
  const reached = stageIndex[stage];

  return (
    <div className="mt-4 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
      <Step
        icon={<UserIcon className="h-4 w-4" aria-hidden="true" />}
        title={humanName}
        detail="A live human, proving personhood for this delegation only."
        active={reached >= 1}
      />
      <ArrowRightIcon className="mx-auto h-4 w-4 shrink-0 rotate-90 text-muted-foreground sm:rotate-0" />
      <Step
        icon={<KeyIcon className="h-4 w-4" aria-hidden="true" />}
        title="Mandate"
        detail="Minted by the proof. Scope, expiry and a replay nonce taken from the nullifier."
        active={reached >= 3}
      />
      <ArrowRightIcon className="mx-auto h-4 w-4 shrink-0 rotate-90 text-muted-foreground sm:rotate-0" />
      <Step
        icon={<CpuChipIcon className="h-4 w-4" aria-hidden="true" />}
        title={agentName}
        detail="Authorized only for as long as the mandate holds. Revoke the mandate, revoke the agent."
        active={reached >= 3}
      />
    </div>
  );
};
