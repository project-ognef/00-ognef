"use client";

import { useState } from "react";
import { DisclosureNotice } from "./DisclosureNotice";
import { FlowShell, RunButton } from "./FlowShell";
import {
  ATTRIBUTE_META,
  MINIMIZED_ATTRIBUTES,
  type MinimizedAttribute,
  type VerificationDraft,
  callWorld,
} from "./worldClient";
import { IdentificationIcon } from "@heroicons/react/24/outline";

const MIN_REASON = 10;

export const IdentityCheckFlow = ({
  disabled,
  onComplete,
}: {
  disabled: boolean;
  onComplete: (draft: VerificationDraft) => void;
}) => {
  const [attribute, setAttribute] = useState<MinimizedAttribute>("age_over_18");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);

  const trimmedReason = reason.trim();
  const reasonValid = trimmedReason.length >= MIN_REASON;
  const meta = ATTRIBUTE_META[attribute];

  const run = async () => {
    setPending(true);
    try {
      onComplete(await callWorld({ route: "identity-check", attribute, reason: trimmedReason }));
      setReason("");
    } finally {
      setPending(false);
    }
  };

  return (
    <FlowShell
      icon={<IdentificationIcon className="h-5 w-5" aria-hidden="true" />}
      title="Identity Check (Beta)"
      badge="One attribute only"
      description="Exactly one predicate is requested, and only with a written justification. The document behind it is never read, copied, or stored."
    >
      <fieldset className="mt-4">
        <legend className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Requested attribute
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

      <label className="mt-4 block">
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Why this attribute is necessary
        </span>
        <textarea
          className="textarea textarea-bordered mt-2 h-24 w-full bg-background text-sm"
          value={reason}
          maxLength={280}
          onChange={event => setReason(event.target.value)}
          placeholder="e.g. Jurisdictional gating for a restricted delivery; the courier robot only needs the threshold, not a date of birth."
        />
      </label>
      <div className="flex justify-between text-xs">
        <span className={reasonValid ? "text-muted-foreground" : "text-error"}>
          {reasonValid ? "Recorded alongside the disclosure." : `At least ${MIN_REASON} characters required.`}
        </span>
        <span className="font-mono text-muted-foreground">{trimmedReason.length}/280</span>
      </div>

      <DisclosureNotice
        discloses={meta.discloses}
        withholds={meta.withholds}
        reason={reasonValid ? trimmedReason : "Write the justification above — it is stored with the evidence."}
      />
      <RunButton pending={pending} disabled={disabled || !reasonValid} label="Request attribute" onClick={run} />
    </FlowShell>
  );
};
