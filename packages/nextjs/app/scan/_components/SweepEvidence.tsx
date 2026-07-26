import { SWEEP_SUMMARY } from "./sweepFixture";
import { EvidenceRow, SimulatedTag } from "~~/components/ognef/EvidenceRow";
import type { NetworkScan } from "~~/types/ognef";

/** Provenance of the last recorded sweep, as stored in the projection. */
export const SweepEvidence = ({ scan, networkName }: { scan?: NetworkScan; networkName: string | null }) => (
  <div className="panel rounded-xl p-5">
    <h2 className="font-display text-lg font-semibold">Sweep evidence</h2>
    <p className="mt-1 text-sm text-muted-foreground">
      What was swept, by what, and when. Recorded in the projection so the atlas can explain where a node came from.
    </p>
    <div className="mt-4">
      <EvidenceRow label="Segment">
        <span className="font-mono">{SWEEP_SUMMARY.segment}</span>
      </EvidenceRow>
      <EvidenceRow label="Network">
        <span className="font-mono">{networkName ?? "none — seed the atlas first"}</span>
      </EvidenceRow>
      <EvidenceRow label="Method">
        {SWEEP_SUMMARY.method}
        <SimulatedTag />
      </EvidenceRow>
      <EvidenceRow label="Collector">Ognef Discovery Worker — not connected</EvidenceRow>
      <EvidenceRow label="Passports matched">
        <span className="font-mono">{scan ? String(scan.summary.passportsMatched ?? 0) : "—"}</span>
      </EvidenceRow>
      <EvidenceRow label="Last recorded sweep">
        {scan ? <span className="font-mono">{new Date(scan.scannedAt).toLocaleString()}</span> : "No sweep recorded."}
      </EvidenceRow>
    </div>
  </div>
);
