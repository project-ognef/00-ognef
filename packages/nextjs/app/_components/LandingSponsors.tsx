import Link from "next/link";
import { BanknotesIcon, CpuChipIcon, GlobeAltIcon } from "@heroicons/react/24/outline";

const PILLARS = [
  {
    sponsor: "World",
    role: "Human root of trust",
    body: "Every agent, robot and mandate resolves to a person verified with World ID. Selfie Check adds fresh presence before any physical action, so authority can never float free of a human.",
    Icon: GlobeAltIcon,
    accent: "text-secondary",
    href: "/verify",
    cta: "Verify a human",
  },
  {
    sponsor: "0G",
    role: "Private inference and storage",
    body: "Sensitive decisions run on 0G Compute instead of a black box. The model hash and the artifact hash are shown on screen and pinned to 0G Storage — evaluation without exposure.",
    Icon: CpuChipIcon,
    accent: "text-primary",
    href: "/sessions",
    cta: "Open a session",
  },
  {
    sponsor: "Hedera",
    role: "Mandates, payments, audit log",
    body: "Capability tokens are minted as HTS credits with a spend cap and an expiry, settled in HBAR, and every state change is written to an HCS topic as an append-only audit trail.",
    Icon: BanknotesIcon,
    accent: "text-node-device",
    href: "/payments",
    cta: "See the ledger",
  },
];

export const LandingSponsors = () => (
  <section className="mt-24">
    <div className="mb-8 text-center">
      <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Three chains, one story</div>
      <h2 className="mt-2 font-display text-3xl font-semibold">Who proves what</h2>
    </div>
    <div className="grid gap-4 md:grid-cols-3">
      {PILLARS.map(({ sponsor, role, body, Icon, accent, href, cta }) => (
        <div key={sponsor} className="panel flex flex-col p-6 transition hover:glow-primary">
          <div className="flex items-center gap-3">
            <Icon className={`h-6 w-6 ${accent}`} />
            <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{sponsor}</span>
          </div>
          <h3 className="mt-4 font-display text-lg font-semibold">{role}</h3>
          <p className="mt-2 grow text-sm leading-relaxed text-muted-foreground">{body}</p>
          <Link href={href} className="btn btn-ghost btn-sm mt-4 self-start px-0 text-primary hover:bg-transparent">
            {cta} →
          </Link>
        </div>
      ))}
    </div>
  </section>
);
