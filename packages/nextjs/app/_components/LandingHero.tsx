"use client";

import Link from "next/link";
import { BuildingOffice2Icon, UserIcon } from "@heroicons/react/24/outline";
import type { PersonaMode } from "~~/types/ognef";

const ONELINER: Record<PersonaMode, string> = {
  b2c: "Your trust graph for humans, agents, robots and every device on your network.",
  b2b: "The authority and provenance control plane for agentic organizations.",
};

const PERSONA_TABS = [
  { mode: "b2c", label: "Personal", Icon: UserIcon },
  { mode: "b2b", label: "Company", Icon: BuildingOffice2Icon },
] as const;

const SPONSORS = ["World", "0G", "Hedera", "x402", "Ethereum"];

const PersonaToggle = ({
  persona,
  onPersonaChange,
}: {
  persona: PersonaMode;
  onPersonaChange: (mode: PersonaMode) => void;
}) => (
  <div className="mt-6 inline-flex items-center gap-1 rounded-full border border-border bg-surface p-1">
    {PERSONA_TABS.map(({ mode, label, Icon }) => (
      <button
        key={mode}
        type="button"
        onClick={() => onPersonaChange(mode)}
        aria-pressed={persona === mode}
        className={`btn btn-sm gap-1.5 rounded-full border-0 ${
          persona === mode ? "btn-primary" : "btn-ghost text-muted-foreground"
        }`}
      >
        <Icon className="h-3.5 w-3.5" />
        {label}
      </button>
    ))}
  </div>
);

const SponsorStrip = () => (
  <div className="mt-10 flex flex-wrap items-center justify-center gap-6 opacity-80">
    {SPONSORS.map(sponsor => (
      <span key={sponsor} className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
        {sponsor}
      </span>
    ))}
  </div>
);

export const LandingHero = ({
  persona,
  onPersonaChange,
}: {
  persona: PersonaMode;
  onPersonaChange: (mode: PersonaMode) => void;
}) => (
  <section className="grid-bg border-b border-border/60">
    <div className="mx-auto max-w-6xl px-6 pb-20 pt-16 text-center">
      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-muted-foreground backdrop-blur">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-secondary shadow-[0_0_8px] shadow-secondary" />
        Ognef · Authority &amp; Provenance Graph · ETHGlobal Lisbon
      </div>

      <h1 className="mx-auto mt-6 max-w-3xl font-display text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl md:text-7xl">
        The <span className="text-primary">trust graph</span>
        <br />
        for the agentic era.
      </h1>
      <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">{ONELINER[persona]}</p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/atlas" className="btn btn-primary glow-primary">
          Enter the Atlas
        </Link>
        <Link href="/verify" className="btn btn-outline">
          Verify a human
        </Link>
      </div>

      <PersonaToggle persona={persona} onPersonaChange={onPersonaChange} />
      <SponsorStrip />
    </div>
  </section>
);
