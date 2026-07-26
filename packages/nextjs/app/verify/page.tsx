"use client";

import { useEffect, useState } from "react";
import { SubjectPicker } from "./_components/SubjectPicker";
import { VerificationHistory } from "./_components/VerificationHistory";
import { VerifyFlows } from "./_components/VerifyFlows";
import type { VerificationDraft } from "./_components/worldClient";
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
  const setEntityTrust = useOgnefStore(state => state.setEntityTrust);
  const seed = useOgnefStore(state => state.seed);

  // The store is persisted, so the first server-rendered pass has no rows.
  useEffect(() => setMounted(true), []);

  const subject = entities.find(entity => entity.id === subjectId);

  const handleComplete = (draft: VerificationDraft) => {
    if (!subject) return;
    addVerification({ ...draft, entityId: subject.id });
    // Evidence elevates an observed node; it never overrides an existing
    // mandate, and it never resurrects a revoked one.
    if (subject.trust === "observed") setEntityTrust(subject.id, "verified");
    notification.success(`Recorded. Disclosed: ${draft.minimizedDisclosure.join(", ")} — nothing else.`);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <PageHeader
        eyebrow="World identity"
        title="Verify"
        description="Three sibling primitives that move a node from observed to verified without oversharing. Every check states what it asks for, what it never asks for, and why."
      />

      {!mounted ? (
        <div className="space-y-4">
          <div className="skeleton h-28 w-full" />
          <div className="skeleton h-80 w-full" />
        </div>
      ) : (
        <>
          <SubjectPicker entities={entities} value={subjectId} onChange={setSubjectId} onSeed={seed} />
          <VerifyFlows disabled={!subject} onComplete={handleComplete} />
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
