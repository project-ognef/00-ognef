"use client";

import { useState } from "react";
import { ChipMultiSelect } from "./ChipMultiSelect";
import { EntitySelect } from "./EntitySelect";
import {
  JURISDICTION_PRESETS,
  PASSPORT_ISSUER,
  PASSPORT_VALIDITY_MS,
  SCOPE_PRESETS,
  generatePassportNumber,
  simulatedHederaTokenId,
  truncateMiddle,
} from "./passportIssue";
import { PaperAirplaneIcon } from "@heroicons/react/24/outline";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import type { Entity, Verification } from "~~/types/ognef";
import { notification } from "~~/utils/scaffold-eth";

export const IssuePassportForm = ({
  subjects,
  owners,
  worldIdVerifications,
}: {
  subjects: Entity[];
  owners: Entity[];
  worldIdVerifications: Verification[];
}) => {
  const addPassport = useOgnefStore(state => state.addPassport);

  const [subjectId, setSubjectId] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [jurisdictions, setJurisdictions] = useState(["EU-PT", "EU-DE"]);
  const [scopes, setScopes] = useState(["logistics.short-haul", "inspection.readonly"]);
  const [nullifier, setNullifier] = useState("");

  const subject = subjects.find(entity => entity.id === subjectId);
  const owner = owners.find(entity => entity.id === ownerId);
  const ready = Boolean(subject && owner) && jurisdictions.length > 0 && scopes.length > 0;

  const issue = () => {
    if (!subject || !owner || !ready) return;
    const issuedAt = new Date();
    const passport = addPassport({
      entityId: subject.id,
      passportNumber: generatePassportNumber(),
      issuer: PASSPORT_ISSUER,
      humanOwnerId: owner.id,
      jurisdictions,
      travelScopes: scopes,
      worldIdNullifier: nullifier || null,
      hederaTokenId: simulatedHederaTokenId(),
      status: "active",
      issuedAt: issuedAt.toISOString(),
      expiresAt: new Date(issuedAt.getTime() + PASSPORT_VALIDITY_MS).toISOString(),
      metadata: { simulated: true },
    });
    notification.success(`Passport ${passport.passportNumber} issued — ${owner.name} is accountable.`);
    setSubjectId("");
  };

  return (
    <section className="panel space-y-4 p-5">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
        <PaperAirplaneIcon className="h-4 w-4 text-primary" /> Issue passport
      </h2>

      <EntitySelect
        label="Subject machine"
        hint="Only robots and agents travel under a passport."
        entities={subjects}
        value={subjectId}
        placeholder="Select robot / agent…"
        onChange={setSubjectId}
      />

      <EntitySelect
        label="Accountable owner"
        hint="A human or organization answers for this machine at every border."
        entities={owners}
        value={ownerId}
        placeholder="Select human / organization…"
        onChange={setOwnerId}
      />

      <ChipMultiSelect
        label="Jurisdictions"
        hint="Where the machine may operate. Add your own with Enter."
        options={JURISDICTION_PRESETS}
        selected={jurisdictions}
        placeholder="Add jurisdiction code…"
        onChange={setJurisdictions}
      />

      <ChipMultiSelect
        label="Travel scopes"
        hint="What the machine may do while travelling. Add your own with Enter."
        options={SCOPE_PRESETS}
        selected={scopes}
        placeholder="Add scope…"
        onChange={setScopes}
      />

      <label className="block space-y-1">
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          World ID nullifier (optional)
        </span>
        <select
          className="select select-bordered w-full bg-background font-mono text-sm"
          value={nullifier}
          onChange={event => setNullifier(event.target.value)}
          disabled={worldIdVerifications.length === 0}
        >
          <option value="">{worldIdVerifications.length === 0 ? "No World ID proof on file" : "Do not link"}</option>
          {worldIdVerifications.map(verification => (
            <option key={verification.id} value={verification.nullifierHash ?? ""}>
              {verification.kind} · {truncateMiddle(verification.nullifierHash ?? "")}
            </option>
          ))}
        </select>
        <span className="block text-xs text-muted-foreground">
          Links the passport to a proof of personhood without disclosing who the owner is.
        </span>
      </label>

      <button type="button" disabled={!ready} onClick={issue} className="btn btn-primary btn-sm w-full">
        Issue passport
      </button>
      <p className="text-xs text-muted-foreground">
        Issuing writes to the local Trust Atlas projection. No HTS token is minted yet.
      </p>
    </section>
  );
};
