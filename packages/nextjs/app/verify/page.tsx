"use client";

import { useEffect, useState } from "react";
import { SubjectPicker } from "./_components/SubjectPicker";
import { VerificationHistory } from "./_components/VerificationHistory";
import { VerifyFlows } from "./_components/VerifyFlows";
import { WorldHealthBanner } from "./_components/WorldHealthBanner";
import type { VerificationDraft, WorldCheckPayload } from "./_components/worldClient";
import { buildAgentMandate } from "./_lib/mintMandate";
import type { NextPage } from "next";
import { PageHeader } from "~~/components/ognef/PageHeader";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import { notification } from "~~/utils/scaffold-eth";

const Verify: NextPage = () => {
  const [mounted, setMounted] = useState(false);
  const [subjectId, setSubjectId] = useState("");

  const entities = useOgnefStore(state => state.entities);
  const verifications = useOgnefStore(state => state.verifications);
  const addVerification = useOgnefStore(state => state.addVerification);
  const addCapabilityToken = useOgnefStore(state => state.addCapabilityToken);
  const linkEntities = useOgnefStore(state => state.linkEntities);
  const setEntityTrust = useOgnefStore(state => state.setEntityTrust);
  const seed = useOgnefStore(state => state.seed);

  // The store is persisted, so the first server-rendered pass has no rows.
  useEffect(() => setMounted(true), []);

  const subject = entities.find(entity => entity.id === subjectId);
  const agents = entities.filter(entity => entity.kind === "agent" || entity.kind === "robot");

  const record = (draft: VerificationDraft, payload: WorldCheckPayload) => {
    if (!subject) return;
    addVerification({ ...draft, entityId: subject.id });
    // Evidence elevates an observed node; it never overrides an existing mandate, and it
    // never resurrects a revoked one. A simulated run elevates nothing.
    if (payload.verified && subject.trust === "observed") setEntityTrust(subject.id, "verified");
  };

  const handleComplete = (draft: VerificationDraft, payload: WorldCheckPayload) => {
    record(draft, payload);
    if (payload.verified) {
      notification.success(`Verified. Disclosed: ${draft.minimizedDisclosure.join(", ")} — nothing else.`);
    } else {
      notification.warning("Recorded as simulated. No proof was checked, so the node did not move.");
    }
  };

  const handleAuthorized = (input: { draft: VerificationDraft; payload: WorldCheckPayload; agentId: string }) => {
    record(input.draft, input.payload);
    if (!subject || !input.payload.verified) {
      notification.warning("No mandate minted: an agent's authority may only derive from a checked human proof.");
      return;
    }

    linkEntities({ srcId: subject.id, dstId: input.agentId, kind: "delegates", label: "authorizes · World ID" });
    addCapabilityToken(
      buildAgentMandate({
        agentEntityId: input.agentId,
        humanEntityId: subject.id,
        nullifierHash: input.payload.nullifierHash,
      }),
    );
    setEntityTrust(input.agentId, "authorized");
    notification.success("Mandate minted. The agent is authorized for one hour, rooted in that human proof.");
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <PageHeader
        eyebrow="World identity"
        title="Verify"
        description="Four primitives over one World ID relying party. Each states what it asks for, what it never asks for, and why — and only a proof World actually checked is allowed to change anything."
      />

      {!mounted ? (
        <div className="space-y-4">
          <div className="skeleton h-28 w-full" />
          <div className="skeleton h-80 w-full" />
        </div>
      ) : (
        <>
          <WorldHealthBanner />
          <SubjectPicker entities={entities} value={subjectId} onChange={setSubjectId} onSeed={seed} />
          <VerifyFlows
            disabled={!subject}
            entityId={subject?.id}
            subjectName={subject?.name ?? "Human"}
            agents={agents}
            onComplete={handleComplete}
            onAuthorized={handleAuthorized}
          />
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold">Evidence log</h2>
            <VerificationHistory verifications={verifications} entities={entities} />
          </section>
        </>
      )}
    </div>
  );
};

export default Verify;
