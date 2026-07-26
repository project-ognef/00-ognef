import type { SweepFixture } from "./sweepFixture";
import { CheckBadgeIcon, FingerPrintIcon } from "@heroicons/react/24/outline";
import { KindBadge } from "~~/components/ognef/KindBadge";
import { TrustBadge } from "~~/components/ognef/TrustBadge";
import type { Entity } from "~~/types/ognef";

export type DiscoveryRow = { fixture: SweepFixture; entity: Entity };

const ClaimButton = ({ entity, onClaim }: { entity: Entity; onClaim: (entity: Entity) => void }) =>
  entity.trust === "observed" ? (
    <button className="btn btn-outline btn-xs gap-1.5" onClick={() => onClaim(entity)}>
      <FingerPrintIcon className="h-3.5 w-3.5" />
      Claim / challenge
    </button>
  ) : (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
      <CheckBadgeIcon className="h-3.5 w-3.5 text-success" />
      ownership challenged
    </span>
  );

const DiscoveryTableRow = ({ row, onClaim }: { row: DiscoveryRow; onClaim: (entity: Entity) => void }) => (
  <tr className="hover:bg-surface-2/40">
    <td>
      <div className="text-sm font-medium">{row.entity.name}</div>
      <div className="font-mono text-xs text-muted-foreground">{row.fixture.tags.join(" · ")}</div>
    </td>
    <td>
      <KindBadge kind={row.entity.kind} />
    </td>
    <td className="font-mono text-xs">
      <div>{row.fixture.address}</div>
      <div className="text-muted-foreground">{row.fixture.vendor ?? "unknown vendor"}</div>
    </td>
    <td className="max-w-56 text-xs text-muted-foreground">{row.fixture.detail}</td>
    <td>
      <TrustBadge trust={row.entity.trust} withPermits />
    </td>
    <td className="text-right">
      <ClaimButton entity={row.entity} onClaim={onClaim} />
    </td>
  </tr>
);

/** Results of the sweep, joined against the live atlas entity each row created. */
export const DiscoveryTable = ({ rows, onClaim }: { rows: DiscoveryRow[]; onClaim: (entity: Entity) => void }) => (
  <div className="overflow-x-auto">
    <table className="table table-sm">
      <thead>
        <tr className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
          <th>Endpoint</th>
          <th>Kind</th>
          <th>Address</th>
          <th>Signal</th>
          <th>Trust</th>
          <th className="text-right">Action</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <DiscoveryTableRow key={row.entity.id} row={row} onClaim={onClaim} />
        ))}
      </tbody>
    </table>
  </div>
);
