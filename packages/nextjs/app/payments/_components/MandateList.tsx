"use client";

import { MandateCard } from "./MandateCard";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import type { CapabilityToken, Entity } from "~~/types/ognef";
import { notification } from "~~/utils/scaffold-eth";

export const MandateList = ({
  mandates,
  entities,
  nowMs,
}: {
  mandates: CapabilityToken[];
  entities: Entity[];
  nowMs: number;
}) => {
  const revokeCapabilityToken = useOgnefStore(state => state.revokeCapabilityToken);
  const setEntityTrust = useOgnefStore(state => state.setEntityTrust);
  const verifications = useOgnefStore(state => state.verifications);

  const revoke = (id: string) => {
    const mandate = mandates.find(candidate => candidate.id === id);
    revokeCapabilityToken(id);
    if (!mandate) return;
    const stillMandated = mandates.some(
      other =>
        other.id !== id &&
        other.agentEntityId === mandate.agentEntityId &&
        !other.revokedAt &&
        new Date(other.expiresAt).getTime() >= Date.now(),
    );
    // Authority is withdrawn, evidence is not: an agent that was verified stays
    // verified, one that never was falls back to merely observed.
    if (!stillMandated) {
      const hasEvidence = verifications.some(evidence => evidence.entityId === mandate.agentEntityId);
      setEntityTrust(mandate.agentEntityId, hasEvidence ? "verified" : "observed");
    }
    notification.warning("Mandate revoked. The agent may still be verified, but it may no longer spend.");
  };

  if (mandates.length === 0) {
    return (
      <div className="panel p-8 text-center text-sm text-muted-foreground">
        No mandates issued. An agent with no capability token cannot move value, whatever it says.
      </div>
    );
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {mandates.map(mandate => (
        <MandateCard
          key={mandate.id}
          mandate={mandate}
          agent={entities.find(entity => entity.id === mandate.agentEntityId)}
          nowMs={nowMs}
          onRevoke={revoke}
        />
      ))}
    </div>
  );
};
