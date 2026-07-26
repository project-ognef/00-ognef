"use client";

import { QuestionMarkCircleIcon, ShieldCheckIcon, ShieldExclamationIcon } from "@heroicons/react/24/outline";
import type { OgModel } from "~~/services/og/apiTypes";

export type Verifiability = {
  verifiability: string | null;
  teeType: string | null;
  teeVerifier: string | null;
};

/**
 * A model's attestation as 0G's own catalogue reports it, never as we assert it.
 *
 * `verifiability: null` is shown as loudly as a positive result: the same gateway fronts
 * unattested models, and a badge that only ever appears when things are good teaches a
 * reader nothing.
 */
export const VerifiabilityChip = ({ value, subject }: { value: Verifiability; subject: string }) => {
  const attested = Boolean(value.verifiability);
  const detail = [value.verifiability, value.teeType, value.teeVerifier].filter(Boolean).join(" · ");

  return (
    <span
      className={`badge badge-sm gap-1.5 font-mono text-xs badge-outline ${attested ? "badge-success" : "badge-warning"}`}
      title={attested ? `0G reports ${detail} for ${subject}` : `${subject} carries no 0G TEE attestation`}
    >
      {attested ? (
        <ShieldCheckIcon className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <ShieldExclamationIcon className="h-3.5 w-3.5" aria-hidden />
      )}
      {attested ? detail : "not attested"}
    </span>
  );
};

export const ModelAttestationBadge = ({ model }: { model: OgModel | null }) => {
  if (!model) {
    return (
      <span className="badge badge-sm badge-ghost gap-1.5 font-mono text-xs">
        <QuestionMarkCircleIcon className="h-3.5 w-3.5" aria-hidden />
        model not in catalogue
      </span>
    );
  }

  return (
    <VerifiabilityChip
      value={{
        verifiability: model.teeAttested ? model.verifiability : null,
        teeType: model.teeType,
        teeVerifier: model.teeVerifier,
      }}
      subject={model.id}
    />
  );
};

/**
 * Whether the gateway confirmed TEE verification for this specific run. Distinct from the
 * chip above: a model can be attested while a given response carries no proof, and the two
 * must never be collapsed. "absent" is a real, displayed state — not a silent pass.
 */
export const TeeVerifiedBadge = ({ value, path }: { value: boolean | "unknown"; path?: string | null }) => {
  const label = value === true ? "tee_verified true" : value === false ? "tee_verified false" : "tee_verified absent";
  const tone = value === true ? "badge-success" : value === false ? "badge-error" : "badge-ghost";
  const title = path ? `Found at ${path} in the gateway response` : "The gateway response carried no tee_verified key";

  return (
    <span className={`badge badge-sm gap-1.5 font-mono text-xs badge-outline ${tone}`} title={title}>
      {label}
    </span>
  );
};
