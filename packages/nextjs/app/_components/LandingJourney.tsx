const STEPS = [
  { n: "01", title: "Observe", body: "Every entity enters the graph as observed — untrusted." },
  { n: "02", title: "Verify", body: "Humans verify with World ID. Devices and agents get ownership claims." },
  { n: "03", title: "Authorize", body: "A capability token issues on Hedera with a spend cap and expiry." },
  { n: "04", title: "Act", body: "The agent runs inference on 0G, settles payment on Hedera, logs to HCS." },
  { n: "05", title: "Audit", body: "Every action is traceable to a human, a mandate, and an on-chain record." },
];

export const LandingJourney = () => (
  <section className="mt-28">
    <div className="mb-8 text-center">
      <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">The 12-step control loop</div>
      <h2 className="mt-2 font-display text-3xl font-semibold">Observed → Verified → Authorized</h2>
    </div>
    <div className="grid gap-3 md:grid-cols-5">
      {STEPS.map(({ n, title, body }) => (
        <div key={n} className="panel p-5">
          <div className="font-mono text-xs text-primary">{n}</div>
          <div className="mt-2 font-display text-lg font-semibold">{title}</div>
          <div className="mt-1 text-xs text-muted-foreground">{body}</div>
        </div>
      ))}
    </div>
  </section>
);
