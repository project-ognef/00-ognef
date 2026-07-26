"use client";

import { useEffect, useMemo, useState } from "react";
import { IssuePassportForm } from "./IssuePassportForm";
import { PassportCard } from "./PassportCard";
import { UserGroupIcon } from "@heroicons/react/24/outline";
import { PageHeader } from "~~/components/ognef/PageHeader";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import type { Entity, Passport } from "~~/types/ognef";

const PassportList = ({ passports, byId }: { passports: Passport[]; byId: Map<string, Entity> }) => {
  if (passports.length === 0) {
    return (
      <p className="panel p-10 text-center text-sm text-muted-foreground">
        No passports issued yet. Pick a machine and the owner who answers for it.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {passports.map(passport => (
        <PassportCard
          key={passport.id}
          passport={passport}
          subject={byId.get(passport.entityId)}
          owner={passport.humanOwnerId ? byId.get(passport.humanOwnerId) : undefined}
        />
      ))}
    </div>
  );
};

export const PassportsView = () => {
  const [mounted, setMounted] = useState(false);
  const entities = useOgnefStore(state => state.entities);
  const passports = useOgnefStore(state => state.passports);
  const verifications = useOgnefStore(state => state.verifications);

  useEffect(() => setMounted(true), []);

  const subjects = useMemo(() => entities.filter(e => e.kind === "robot" || e.kind === "agent"), [entities]);
  const owners = useMemo(() => entities.filter(e => e.kind === "human" || e.kind === "org"), [entities]);
  const byId = useMemo(() => new Map(entities.map(e => [e.id, e])), [entities]);
  const worldIdVerifications = useMemo(
    () => verifications.filter(v => Boolean(v.nullifierHash) && v.kind.startsWith("world_id")),
    [verifications],
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
      <PageHeader
        eyebrow="Passports"
        title="Robot & agent passports"
        description="A passport binds a machine to an accountable human or organization owner, the jurisdictions it may enter, and the scopes it may work under while it is there."
      />

      <div className="panel flex items-start gap-3 p-4 text-sm">
        <UserGroupIcon className="h-5 w-5 shrink-0 text-primary" />
        <p className="text-muted-foreground">
          <span className="font-semibold text-foreground">Human in the loop.</span> No machine crosses a border on its
          own authority. The named owner is the party accountable for what this machine does while travelling — the
          passport is only as good as that link, and it carries no mandate by itself.
        </p>
      </div>

      {mounted ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
          <IssuePassportForm subjects={subjects} owners={owners} worldIdVerifications={worldIdVerifications} />
          <PassportList passports={passports} byId={byId} />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          <div className="skeleton h-[32rem] w-full" />
          <div className="skeleton h-[32rem] w-full" />
        </div>
      )}
    </div>
  );
};
