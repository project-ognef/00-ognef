import {
  BanknotesIcon,
  CpuChipIcon,
  FingerPrintIcon,
  ShareIcon,
  ShieldCheckIcon,
  ViewfinderCircleIcon,
} from "@heroicons/react/24/outline";
import type { PersonaMode } from "~~/types/ognef";

const STATIC_FEATURES = [
  {
    Icon: FingerPrintIcon,
    title: "Human-backed authority",
    body: "Every agent, robot and mandate ultimately traces to a human verified with World ID. Selfie Check adds fresh presence before physical actions.",
    accent: "text-secondary",
  },
  {
    Icon: CpuChipIcon,
    title: "Robot passports",
    body: "Physical AI needs travel documents. Issue portable IDs for your robots, hardware and agents — with human owner, jurisdiction and revocable scopes.",
    accent: "text-primary",
  },
  {
    Icon: ViewfinderCircleIcon,
    title: "Network trust scanner",
    body: "Scan your Wi-Fi and see every device, agent and sensor. Everything is untrusted until an owner is proven — protecting you from lateral attacks.",
    accent: "text-accent",
  },
  {
    Icon: BanknotesIcon,
    title: "Capability tokens",
    body: "Prepaid HTS credits that cap what an agent can spend, where, and until when. Deterministic authority sits outside the model.",
    accent: "text-node-device",
  },
  {
    Icon: ShieldCheckIcon,
    title: "Private, verifiable inference",
    body: "Sensitive decisions run on 0G Compute. Model hash and artifact hash go on screen and to HCS — evaluation without exposure.",
    accent: "text-node-sensor",
  },
];

const GRAPH_FEATURE: Record<PersonaMode, { title: string; body: string }> = {
  b2c: {
    title: "Your whole network, one graph",
    body: "See everything you own and everyone you trust — friends, family, agents — in one Obsidian-style force graph.",
  },
  b2b: {
    title: "Enterprise topology, audited",
    body: "Model departments, service accounts and agent fleets. Every change is attributable to a human, an agent, and a mandate.",
  },
};

export const LandingFeatures = ({ persona }: { persona: PersonaMode }) => {
  const features = [...STATIC_FEATURES, { Icon: ShareIcon, accent: "text-node-network", ...GRAPH_FEATURE[persona] }];

  return (
    <div className="mt-24 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {features.map(({ Icon, title, body, accent }) => (
        <div key={title} className="panel p-6 transition hover:glow-primary">
          <Icon className={`h-6 w-6 ${accent}`} />
          <h3 className="mt-4 font-display text-lg font-semibold">{title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
        </div>
      ))}
    </div>
  );
};
