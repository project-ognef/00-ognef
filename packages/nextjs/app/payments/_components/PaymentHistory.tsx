import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import { SimulatedTag } from "~~/components/ognef/EvidenceRow";
import { formatHbar } from "~~/types/ognef";
import type { CapabilityToken, PaymentEvent } from "~~/types/ognef";

const HashScanCell = ({ url }: { url?: string | null }) => (
  <span className="flex items-center gap-1 whitespace-nowrap">
    {url ? (
      <a className="link link-primary inline-flex items-center gap-1" href={url} target="_blank" rel="noreferrer">
        HashScan
        <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" />
      </a>
    ) : (
      <span className="text-muted-foreground">—</span>
    )}
    <SimulatedTag />
  </span>
);

export const PaymentHistory = ({ payments, mandates }: { payments: PaymentEvent[]; mandates: CapabilityToken[] }) => {
  if (payments.length === 0) {
    return (
      <div className="panel p-8 text-center text-sm text-muted-foreground">
        No payments recorded. Every settlement here had to clear the mandate ladder first.
      </div>
    );
  }

  return (
    <div className="panel overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
            <th>Amount</th>
            <th>Recipient</th>
            <th>Memo</th>
            <th>Status</th>
            <th>Mandate</th>
            <th>Receipt</th>
          </tr>
        </thead>
        <tbody>
          {payments.map(payment => (
            <tr key={payment.id}>
              <td className="font-mono whitespace-nowrap">{formatHbar(payment.amountTinybar)}</td>
              <td className="font-mono">{payment.toAccount ?? "—"}</td>
              <td className="max-w-[16rem] truncate">{payment.memo || "—"}</td>
              <td>
                <span className="badge badge-sm badge-success badge-outline font-mono text-xs">{payment.status}</span>
              </td>
              <td className="font-mono text-xs">
                {mandates.find(mandate => mandate.id === payment.capabilityTokenId)?.scope ?? "—"}
              </td>
              <td>
                <HashScanCell url={payment.hashscanUrl} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
