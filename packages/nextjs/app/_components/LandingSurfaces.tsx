import Link from "next/link";
import {
  BanknotesIcon,
  BookOpenIcon,
  BugAntIcon,
  CpuChipIcon,
  IdentificationIcon,
  ShareIcon,
  ShieldCheckIcon,
  WifiIcon,
} from "@heroicons/react/24/outline";

const SURFACES = [
  { href: "/atlas", label: "Atlas", body: "The force graph of everything you own and trust.", Icon: ShareIcon },
  { href: "/scan", label: "Scan", body: "Discover devices, agents and sensors on your network.", Icon: WifiIcon },
  { href: "/verify", label: "Verify", body: "World ID, Selfie Check and ownership claims.", Icon: ShieldCheckIcon },
  {
    href: "/passports",
    label: "Passports",
    body: "Portable identities for robots and hardware.",
    Icon: IdentificationIcon,
  },
  { href: "/sessions", label: "Sessions", body: "Private inference runs on 0G, hash by hash.", Icon: CpuChipIcon },
  { href: "/payments", label: "Payments", body: "Capability tokens, HBAR settlement, HCS log.", Icon: BanknotesIcon },
  { href: "/docs", label: "Docs", body: "The trust model, the data shapes, the demo script.", Icon: BookOpenIcon },
];

export const LandingSurfaces = () => (
  <section className="mt-28">
    <div className="mb-8 text-center">
      <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Start anywhere</div>
      <h2 className="mt-2 font-display text-3xl font-semibold">Seven surfaces, one projection</h2>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {SURFACES.map(({ href, label, body, Icon }) => (
        <Link key={href} href={href} className="panel p-5 transition hover:glow-cyan">
          <Icon className="h-5 w-5 text-secondary" />
          <div className="mt-3 font-display text-base font-semibold">{label}</div>
          <div className="mt-1 text-xs text-muted-foreground">{body}</div>
        </Link>
      ))}
      <Link
        href="/atlas"
        className="panel glow-primary flex flex-col items-start justify-center p-5 transition hover:opacity-90"
      >
        <div className="font-display text-base font-semibold text-primary">Enter the Atlas →</div>
        <div className="mt-1 text-xs text-muted-foreground">Seed the demo graph and watch trust propagate.</div>
      </Link>
    </div>

    <div className="mt-8 flex flex-col items-center gap-2 text-center">
      <Link href="/debug" className="btn btn-ghost btn-sm gap-2 text-muted-foreground">
        <BugAntIcon className="h-4 w-4" />
        Debug contracts
      </Link>
      <p className="m-0 font-mono text-xs text-muted-foreground">
        Ognef · Trust Atlas · Built for ETHGlobal Lisbon 2026 · World · 0G · Hedera
      </p>
    </div>
  </section>
);
