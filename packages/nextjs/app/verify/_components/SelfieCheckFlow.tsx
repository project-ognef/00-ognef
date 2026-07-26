"use client";

import { useState } from "react";
import { DisclosureNotice } from "./DisclosureNotice";
import { FlowShell, RunButton } from "./FlowShell";
import { SELFIE_DISCLOSURE, type VerificationDraft, callWorld } from "./worldClient";
import { CameraIcon, ClockIcon } from "@heroicons/react/24/outline";

const DEFAULT_PURPOSE = "Authorize a physical action by a robot";

export const SelfieCheckFlow = ({
  disabled,
  onComplete,
}: {
  disabled: boolean;
  onComplete: (draft: VerificationDraft) => void;
}) => {
  const [purpose, setPurpose] = useState(DEFAULT_PURPOSE);
  const [pending, setPending] = useState(false);

  const purposeGiven = purpose.trim().length > 0;

  const run = async () => {
    setPending(true);
    try {
      onComplete(await callWorld({ route: "selfie-check", purpose: purpose.trim() }));
    } finally {
      setPending(false);
    }
  };

  return (
    <FlowShell
      icon={<CameraIcon className="h-5 w-5" aria-hidden="true" />}
      title="Selfie Check (Beta)"
      badge="World ID 3.0 Face"
      description="Fresh presence, captured at the moment of the decision. Used to gate a physical action, never to build a face record."
    >
      <label className="mt-4 block">
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Purpose of the check</span>
        <input
          className="input input-bordered mt-2 w-full bg-background text-sm"
          value={purpose}
          maxLength={200}
          onChange={event => setPurpose(event.target.value)}
          placeholder={DEFAULT_PURPOSE}
        />
      </label>
      {!purposeGiven && <p className="mt-1 text-xs text-error">State what this presence check is gating.</p>}

      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <ClockIcon className="h-4 w-4" aria-hidden="true" />
        The resulting presence signal expires in 10 minutes.
      </div>

      <DisclosureNotice {...SELFIE_DISCLOSURE} />
      <RunButton pending={pending} disabled={disabled || !purposeGiven} label="Check presence" onClick={run} />
    </FlowShell>
  );
};
