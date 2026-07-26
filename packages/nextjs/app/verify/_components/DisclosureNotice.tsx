import type { ReactNode } from "react";
import { CheckCircleIcon, EyeSlashIcon, QuestionMarkCircleIcon } from "@heroicons/react/24/outline";

/**
 * The contract shown to the subject before anything is asked: what leaves,
 * what stays, and why. Rendered on every flow because minimisation is only
 * credible if it is legible at the moment of the request.
 */
export const DisclosureNotice = ({
  discloses,
  withholds,
  reason,
}: {
  discloses: string;
  withholds: string;
  reason: string;
}) => (
  <div className="mt-4 rounded-xl border border-border bg-surface-2/60 p-4">
    <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Data minimisation</div>
    <dl className="mt-3 space-y-2.5 text-sm">
      <Line icon={<CheckCircleIcon className="h-4 w-4 text-success" />} term="Disclosed" detail={discloses} />
      <Line icon={<EyeSlashIcon className="h-4 w-4 text-muted-foreground" />} term="Never sent" detail={withholds} />
      <Line icon={<QuestionMarkCircleIcon className="h-4 w-4 text-secondary" />} term="Why" detail={reason} />
    </dl>
  </div>
);

const Line = ({ icon, term, detail }: { icon: ReactNode; term: string; detail: string }) => (
  <div className="flex gap-2.5">
    <span className="mt-0.5 shrink-0" aria-hidden="true">
      {icon}
    </span>
    <div className="min-w-0">
      <dt className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{term}</dt>
      <dd className="break-words text-foreground">{detail}</dd>
    </div>
  </div>
);
