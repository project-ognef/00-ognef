"use client";

import { useState } from "react";
import { DisclosureNotice } from "./DisclosureNotice";
import { FlowShell, RunButton } from "./FlowShell";
import { type VerificationDraft, WORLD_ID_DISCLOSURE, type WorldVerificationLevel, callWorld } from "./worldClient";
import { ShieldCheckIcon } from "@heroicons/react/24/outline";

const LEVELS: { value: WorldVerificationLevel; label: string; hint: string }[] = [
  { value: "device", label: "Device", hint: "World App on a held device. Cheap, weaker uniqueness." },
  { value: "orb", label: "Orb", hint: "Orb-verified uniqueness. Strongest sybil resistance." },
];

export const WorldIdFlow = ({
  disabled,
  onComplete,
}: {
  disabled: boolean;
  onComplete: (draft: VerificationDraft) => void;
}) => {
  const [level, setLevel] = useState<WorldVerificationLevel>("device");
  const [pending, setPending] = useState(false);

  const run = async () => {
    setPending(true);
    try {
      onComplete(await callWorld({ route: "verify", action: "ognef-root-attest", verificationLevel: level }));
    } finally {
      setPending(false);
    }
  };

  return (
    <FlowShell
      icon={<ShieldCheckIcon className="h-5 w-5" aria-hidden="true" />}
      title="World ID proof"
      badge="Sybil-resistant"
      description="Proof of personhood, bound to this action by a nullifier hash. Verification is not authority — it moves the node to verified, nothing more."
    >
      <fieldset className="mt-4">
        <legend className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Verification level
        </legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {LEVELS.map(option => (
            <label
              key={option.value}
              className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${
                level === option.value ? "border-primary bg-primary/5" : "border-border bg-background"
              }`}
            >
              <input
                type="radio"
                name="world-id-level"
                className="radio radio-primary radio-sm mt-0.5"
                checked={level === option.value}
                onChange={() => setLevel(option.value)}
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{option.label}</span>
                <span className="block text-xs text-muted-foreground">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <DisclosureNotice {...WORLD_ID_DISCLOSURE} />
      <RunButton pending={pending} disabled={disabled} label="Request proof" onClick={run} />
    </FlowShell>
  );
};
