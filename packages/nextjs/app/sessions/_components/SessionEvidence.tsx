"use client";

import { TeeVerifiedBadge, VerifiabilityChip } from "./AttestationBadge";
import type { SessionAttestation } from "./ogClient";
import { EvidenceRow, SimulatedTag } from "~~/components/ognef/EvidenceRow";
import type { Session } from "~~/types/ognef";

/** Digests are long and load-bearing: show the head and tail, keep the full value in `title`. */
export const HashValue = ({ value }: { value?: string | null }) =>
  value ? (
    <span className="font-mono text-xs break-all text-foreground/90" title={value}>
      {value.length > 26 ? `${value.slice(0, 26)}…${value.slice(-6)}` : value}
    </span>
  ) : (
    <span className="font-mono text-xs text-muted-foreground">not computed</span>
  );

const Quota = ({ attestation }: { attestation: SessionAttestation | null }) => {
  const rate = attestation?.rateLimit;
  if (!rate) return <span className="text-xs text-muted-foreground">no rate-limit headers on this response</span>;

  const parts = [
    rate.remainingRequests !== null ? `${rate.remainingRequests}/${rate.limitRequests ?? "?"} this minute` : null,
    rate.remainingDay !== null ? `${rate.remainingDay}/${rate.limitDay ?? "?"} today` : null,
  ].filter(Boolean);

  if (parts.length === 0) return <span className="text-xs text-muted-foreground">quota headers absent</span>;
  return (
    <span className="font-mono text-xs" title={rate.resetRequests ? `resets ${rate.resetRequests}` : undefined}>
      {parts.join(" · ")}
    </span>
  );
};

const HederaAnchor = ({ session, anchorError }: { session: Session; anchorError: string | null }) =>
  session.hashscanUrl && session.hcsTopicId ? (
    <a href={session.hashscanUrl} target="_blank" rel="noreferrer" className="link text-primary">
      <span className="font-mono text-xs">
        topic {session.hcsTopicId}
        {session.hcsSeqNo !== null && session.hcsSeqNo !== undefined ? ` · seq ${session.hcsSeqNo}` : ""}
      </span>{" "}
      ↗
    </a>
  ) : (
    <span className="text-xs text-muted-foreground">
      {anchorError ?? "artifact hash not submitted to an HCS topic"}
      <SimulatedTag />
    </span>
  );

/**
 * The evidence block. Every row is either a value that came back from a real call or an
 * explicit statement that it did not — there is no row that reads as proof by omission.
 */
export const SessionEvidence = ({
  session,
  attestation,
}: {
  session: Session;
  attestation: SessionAttestation | null;
}) => (
  <div className="mt-3">
    <EvidenceRow label="Model">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs">{attestation?.servedModel ?? session.modelRef ?? "unknown"}</span>
        <VerifiabilityChip
          value={{
            verifiability: attestation?.verifiability ?? null,
            teeType: attestation?.teeType ?? null,
            teeVerifier: attestation?.teeVerifier ?? null,
          }}
          subject={session.modelRef ?? "the model"}
        />
      </div>
    </EvidenceRow>

    <EvidenceRow label="TEE verification">
      {session.state === "completed" ? (
        <TeeVerifiedBadge value={attestation?.teeVerified ?? "unknown"} path={attestation?.teeVerifiedPath} />
      ) : (
        <span className="text-xs text-muted-foreground">no response to verify</span>
      )}
    </EvidenceRow>

    <EvidenceRow label="0G request id">
      {attestation?.requestId ? (
        <span className="font-mono text-xs break-all">{attestation.requestId}</span>
      ) : (
        <span className="text-xs text-muted-foreground">none returned</span>
      )}
    </EvidenceRow>

    <EvidenceRow label="Model hash">
      <HashValue value={session.modelHash} />
    </EvidenceRow>
    <EvidenceRow label="Artifact hash">
      <div className="flex flex-wrap items-center gap-2">
        <HashValue value={session.artifactHash} />
        {session.state === "failed" && session.artifactHash && (
          <span className="font-mono text-xs text-muted-foreground">over a null output</span>
        )}
      </div>
    </EvidenceRow>

    <EvidenceRow label="Duration">
      <span className="font-mono text-xs">{session.durationMs != null ? `${session.durationMs} ms` : "—"}</span>
    </EvidenceRow>

    <EvidenceRow label="Remaining quota">
      <Quota attestation={attestation} />
    </EvidenceRow>

    <EvidenceRow label="0G storage root">
      {session.storageRoot ? (
        <HashValue value={session.storageRoot} />
      ) : (
        <span className="text-xs text-muted-foreground">
          transcript not written to 0G Storage
          <SimulatedTag />
        </span>
      )}
    </EvidenceRow>

    <EvidenceRow label="Hedera anchor">
      <HederaAnchor session={session} anchorError={attestation?.anchorError ?? null} />
    </EvidenceRow>
  </div>
);
