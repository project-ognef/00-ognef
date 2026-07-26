"use client";

import { useState } from "react";
import { DisclosureNotice } from "./DisclosureNotice";
import { FlowOutcome, FlowShell, RunButton } from "./FlowShell";
import { WorldProofWidget } from "./WorldProofWidget";
import { useWorldFlow } from "./useWorldFlow";
import type { FlowProps } from "./worldClient";
import { IdentificationIcon } from "@heroicons/react/24/outline";
import {
  ATTRIBUTE_META,
  MINIMIZED_ATTRIBUTES,
  MIN_REASON_LENGTH,
  type MinimizedAttribute,
  disclosureSentence,
  toWorldIdentityAttribute,
} from "~~/services/world/attributes";
import { WORLD_ACTIONS } from "~~/services/world/config";

/**
 * Exactly one attribute, with a written reason.
 *
 * Everything asked for is a predicate — "over 18", "national of PRT" — answered yes or no
 * by the World App. The document behind it is never read by us, and the sentence rendered
 * below the form is the same sentence persisted with the evidence, so the subject and the
 * audit log see identical claims.
 */
export const IdentityCheckFlow = ({ disabled, entityId, onComplete }: FlowProps) => {
  const [attribute, setAttribute] = useState<MinimizedAttribute>("age_over_18");
  const [country, setCountry] = useState("PRT");
  const [reason, setReason] = useState("");
  const flow = useWorldFlow({ action: WORLD_ACTIONS.identityAttribute, route: "identity-check", onComplete });

  const meta = ATTRIBUTE_META[attribute];
  const trimmedReason = reason.trim();
  const filter = toWorldIdentityAttribute(attribute, country);
  const ready = trimmedReason.length >= MIN_REASON_LENGTH && Boolean(filter);

  const run = () =>
    flow.start({
      spec: { credential: "identity", attributes: filter ? [filter] : [], signal: entityId },
      body: { entityId, attribute, reason: trimmedReason, country: meta.needsCountry ? country : undefined },
    });

  return (
    <FlowShell
      icon={<IdentificationIcon className="h-5 w-5" aria-hidden="true" />}
      title="Identity Check"
      badge={`action · ${WORLD_ACTIONS.identityAttribute}`}
      simulated={flow.last?.simulated}
      description="One predicate is requested, and only with a written justification. The document behind it is never read, copied or stored by us."
    >
      <fieldset className="mt-4">
        <legend className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Requested attribute — choose exactly one
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {MINIMIZED_ATTRIBUTES.map(option => (
            <button
              key={option}
              type="button"
              aria-pressed={attribute === option}
              onClick={() => setAttribute(option)}
              className={`btn btn-sm ${attribute === option ? "btn-primary" : "btn-outline"}`}
            >
              {ATTRIBUTE_META[option].label}
            </button>
          ))}
        </div>
      </fieldset>

      {meta.needsCountry && (
        <label className="mt-3 block">
          <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Country to test against (ISO 3166-1 alpha-3)
          </span>
          <input
            className="input input-bordered mt-2 w-32 bg-background font-mono text-sm uppercase"
            value={country}
            maxLength={3}
            onChange={event => setCountry(event.target.value.toUpperCase())}
            placeholder="PRT"
          />
          <span className="ml-2 text-xs text-muted-foreground">
            We learn only whether the answer is yes — never which country it is otherwise.
          </span>
        </label>
      )}

      <label className="mt-4 block">
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Why this attribute is necessary
        </span>
        <textarea
          className="textarea textarea-bordered mt-2 h-24 w-full bg-background text-sm"
          value={reason}
          maxLength={280}
          onChange={event => setReason(event.target.value)}
          placeholder="e.g. jurisdictional gating for a restricted delivery; the courier robot only needs the threshold, not a date of birth."
        />
      </label>
      <div className="flex justify-between text-xs">
        <span className={trimmedReason.length >= MIN_REASON_LENGTH ? "text-muted-foreground" : "text-error"}>
          {trimmedReason.length >= MIN_REASON_LENGTH
            ? "Stored alongside the disclosure, and shown in the evidence log."
            : `At least ${MIN_REASON_LENGTH} characters required.`}
        </span>
        <span className="font-mono text-muted-foreground">{trimmedReason.length}/280</span>
      </div>

      <p className="mt-4 rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm">
        {disclosureSentence(attribute, trimmedReason || "…", country)}
      </p>

      <DisclosureNotice
        discloses={meta.discloses}
        withholds={meta.withholds}
        reason={trimmedReason || "Write the justification above — it is stored with the evidence."}
      />
      <RunButton pending={flow.busy} disabled={disabled || !ready} label="Request the attribute" onClick={run} />
      <FlowOutcome error={flow.error} payload={flow.last} />
      <WorldProofWidget {...flow.widget} />
    </FlowShell>
  );
};
