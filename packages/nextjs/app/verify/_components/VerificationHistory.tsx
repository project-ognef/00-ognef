"use client";

import { SimulatedTag } from "~~/components/ognef/EvidenceRow";
import type { Entity, Verification, VerificationKind } from "~~/types/ognef";

const KIND_LABEL: Record<VerificationKind, string> = {
  world_id_orb: "World ID · Orb",
  world_id_device: "World ID · Device",
  selfie_check: "Selfie Check",
  identity_check: "Identity Check",
  custom: "Custom",
};

export const VerificationHistory = ({
  verifications,
  entities,
}: {
  verifications: Verification[];
  entities: Entity[];
}) => {
  const nameOf = (id: string) => entities.find(entity => entity.id === id)?.name ?? "Unknown node";

  return (
    <section className="panel overflow-hidden rounded-2xl border border-border">
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              <th>Kind</th>
              <th>Subject</th>
              <th>Disclosed</th>
              <th>Nullifier</th>
              <th>When</th>
            </tr>
          </thead>
          <tbody>
            {verifications.map(verification => (
              <tr key={verification.id} className="align-top">
                <td className="whitespace-nowrap text-sm">
                  {KIND_LABEL[verification.kind]}
                  {verification.simulated && <SimulatedTag />}
                </td>
                <td className="text-sm">{nameOf(verification.entityId)}</td>
                <td className="max-w-xs">
                  <div className="font-mono text-xs">{verification.minimizedDisclosure.join(", ") || "—"}</div>
                  {verification.disclosureReason && (
                    <div className="mt-1 break-words text-xs text-muted-foreground">
                      {verification.disclosureReason}
                    </div>
                  )}
                </td>
                <td className="font-mono text-xs text-muted-foreground">
                  {verification.nullifierHash ? `${verification.nullifierHash.slice(0, 16)}…` : "—"}
                </td>
                <td className="whitespace-nowrap text-xs text-muted-foreground">
                  {new Date(verification.verifiedAt).toLocaleString()}
                </td>
              </tr>
            ))}
            {verifications.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                  No verifications yet. Every node starts observed.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
