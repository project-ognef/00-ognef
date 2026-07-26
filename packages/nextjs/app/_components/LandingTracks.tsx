const TRACKS = [
  { sponsor: "World", track: "AgentKit New Use Cases", pool: "$8,000" },
  { sponsor: "World", track: "Selfie Check Beta", pool: "$1,750" },
  { sponsor: "World", track: "Identity Check Beta", pool: "$1,750" },
  { sponsor: "0G", track: "Best AI Product on 0G", pool: "$6,000" },
  { sponsor: "0G", track: "Best Infrastructure & Tooling", pool: "$4,500" },
  { sponsor: "Hedera", track: "AI & Agentic Payments", pool: "$6,000" },
  { sponsor: "Hedera", track: "Tokenization", pool: "$3,000" },
  { sponsor: "Hedera", track: "No Solidity Allowed", pool: "$3,000" },
  { sponsor: "Hedera", track: "Cross-Chain Automation Hub", pool: "$2,000" },
];

export const LandingTracks = () => (
  <section className="mt-28">
    <div className="mb-8 text-center">
      <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Nine cards. One product.</div>
      <h2 className="mt-2 font-display text-3xl font-semibold">$36,000 addressable · one demo</h2>
    </div>
    <div className="grid gap-3 md:grid-cols-3">
      {TRACKS.map(({ sponsor, track, pool }) => (
        <div key={sponsor + track} className="panel flex items-center justify-between gap-3 p-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{sponsor}</div>
            <div className="mt-0.5 text-sm font-medium">{track}</div>
          </div>
          <div className="font-mono text-sm text-secondary">{pool}</div>
        </div>
      ))}
    </div>
  </section>
);
