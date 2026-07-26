"use client";

import { useEffect, useState } from "react";
import { InferenceForm } from "./_components/InferenceForm";
import { OgStatusStrip } from "./_components/OgStatusStrip";
import { SessionCard } from "./_components/SessionCard";
import type { NextPage } from "next";
import { PageHeader } from "~~/components/ognef/PageHeader";
import { useOgnefStore } from "~~/services/ognef/projectionStore";

const SessionsSkeleton = () => (
  <div className="space-y-4">
    <div className="skeleton h-44 w-full" />
    <div className="skeleton h-32 w-full" />
    <div className="skeleton h-32 w-full" />
  </div>
);

const Sessions: NextPage = () => {
  const entities = useOgnefStore(s => s.entities);
  const sessions = useOgnefStore(s => s.sessions);
  const seed = useOgnefStore(s => s.seed);
  const [mounted, setMounted] = useState(false);

  // The projection is persisted, so the first client render must not read it.
  useEffect(() => {
    seed();
    setMounted(true);
  }, [seed]);

  const agents = entities.filter(entity => entity.kind === "agent");
  const nameById = new Map(entities.map(entity => [entity.id, entity.name]));

  return (
    <div className="grid-bg min-h-screen">
      <div className="mx-auto max-w-5xl space-y-6 p-6">
        <PageHeader
          eyebrow="0G Private Computer"
          title="Inference Sessions"
          description="Runs go to a TEE-attested model on 0G with fallbacks disabled, and every run is content-addressed: a model hash over the model reference and an artifact hash over model, prompt and output. Those digests are what a later dispute is argued from — the output itself is never authority."
        />

        {!mounted ? (
          <SessionsSkeleton />
        ) : (
          <>
            <OgStatusStrip />
            <InferenceForm agents={agents} />
            <div className="space-y-4">
              {sessions.map(session => (
                <SessionCard
                  key={session.id}
                  session={session}
                  agentName={session.agentEntityId ? nameById.get(session.agentEntityId) : undefined}
                />
              ))}
              {sessions.length === 0 && (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No sessions yet. Run one to produce its hashes.
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Sessions;
