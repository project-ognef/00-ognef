"use client";

import { isoDate, truncateMiddle } from "./passportIssue";
import { GlobeAltIcon, IdentificationIcon, UserCircleIcon } from "@heroicons/react/24/outline";
import { EvidenceRow, SimulatedTag } from "~~/components/ognef/EvidenceRow";
import { KindBadge } from "~~/components/ognef/KindBadge";
import { TrustBadge } from "~~/components/ognef/TrustBadge";
import type { Entity, Passport } from "~~/types/ognef";

/** Machine-readable zone filler, so an unnamed or oddly named entity still lays out. */
const mrzChunk = (value: string, length: number) =>
  value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "<")
    .slice(0, length)
    .padEnd(length, "<");

const statusClass = (status: string) =>
  status === "active" ? "badge-success" : status === "revoked" || status === "expired" ? "badge-error" : "badge-ghost";

const Chips = ({ values, tone }: { values: string[]; tone: string }) => (
  <div className="flex flex-wrap gap-1.5">
    {values.length === 0 && <span className="text-xs text-muted-foreground">none</span>}
    {values.map(value => (
      <span key={value} className={`badge badge-sm badge-outline font-mono text-xs ${tone}`}>
        {value}
      </span>
    ))}
  </div>
);

export const PassportCard = ({
  passport,
  subject,
  owner,
}: {
  passport: Passport;
  subject?: Entity;
  owner?: Entity;
}) => {
  const subjectName = subject?.name ?? "Unknown subject";
  const ownerName = owner?.name ?? "Unassigned owner";

  return (
    <article className="panel glow-primary relative overflow-hidden">
      <div className="grid-bg absolute inset-0 opacity-40" aria-hidden />
      <div className="relative space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-3">
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">{passport.issuer}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tracking-widest text-primary">
              {passport.passportNumber}
            </div>
          </div>
          <span className={`badge badge-sm font-mono text-xs uppercase ${statusClass(passport.status)}`}>
            {passport.status}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-muted-foreground">
              <IdentificationIcon className="h-3.5 w-3.5" /> Subject
            </div>
            <div className="text-sm font-semibold">{subjectName}</div>
            <div className="flex flex-wrap items-center gap-2">
              {subject && <KindBadge kind={subject.kind} />}
              {subject && <TrustBadge trust={subject.trust} />}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-muted-foreground">
              <UserCircleIcon className="h-3.5 w-3.5" /> Accountable owner
            </div>
            <div className="text-sm font-semibold">{ownerName}</div>
            <div className="flex flex-wrap items-center gap-2">
              {owner && <KindBadge kind={owner.kind} />}
              {owner && <TrustBadge trust={owner.trust} />}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-muted-foreground">
            <GlobeAltIcon className="h-3.5 w-3.5" /> Jurisdictions
          </div>
          <Chips values={passport.jurisdictions} tone="text-secondary" />
          <div className="pt-1 font-mono text-xs uppercase tracking-widest text-muted-foreground">Travel scopes</div>
          <Chips values={passport.travelScopes} tone="text-accent" />
        </div>

        <div>
          <EvidenceRow label="Issued">
            <span className="font-mono">{isoDate(passport.issuedAt)}</span>
          </EvidenceRow>
          <EvidenceRow label="Expires">
            <span className="font-mono">{isoDate(passport.expiresAt)}</span>
          </EvidenceRow>
          {passport.hederaTokenId && (
            <EvidenceRow label="Hedera token">
              <span className="font-mono">{passport.hederaTokenId}</span>
              <SimulatedTag />
            </EvidenceRow>
          )}
          {passport.worldIdNullifier && (
            <EvidenceRow label="World ID nullifier">
              <span className="font-mono">{truncateMiddle(passport.worldIdNullifier, 14, 8)}</span>
            </EvidenceRow>
          )}
        </div>

        <div className="overflow-x-auto rounded-md border border-border/60 bg-background/70 px-3 py-2 font-mono text-xs leading-5 tracking-widest text-muted-foreground">
          <div>P&lt;OGN{mrzChunk(subjectName, 26)}</div>
          <div>
            {mrzChunk(passport.passportNumber, 12)}
            {mrzChunk(isoDate(passport.expiresAt), 10)}
            {mrzChunk(ownerName, 18)}
          </div>
        </div>
      </div>
    </article>
  );
};
