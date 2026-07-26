import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { SimulatedTag } from "~~/components/ognef/EvidenceRow";

/**
 * The honest disclaimer. A page in a browser sandbox cannot enumerate a LAN, so
 * saying "scanning your network" here would be a lie the rest of the product
 * would have to keep telling.
 */
export const SweepNote = () => (
  <div className="alert items-start gap-3 border border-warning/40 bg-warning/10 text-sm">
    <ExclamationTriangleIcon className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
    <div className="space-y-1">
      <div className="font-medium">
        This sweep is simulated
        <SimulatedTag />
      </div>
      <p className="text-muted-foreground">
        A browser tab has no access to mDNS, SSDP or the ARP table, so it cannot see anything on your LAN. Real
        discovery runs in the local Ognef Discovery Worker on an operator host you own, over a network segment you are
        authorized to sweep; this page replays a fixture of what that worker would report.
      </p>
    </div>
  </div>
);
