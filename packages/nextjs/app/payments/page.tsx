"use client";

import { useEffect, useState } from "react";
import { IssueMandateForm } from "./_components/IssueMandateForm";
import { MandateList } from "./_components/MandateList";
import { PaymentHistory } from "./_components/PaymentHistory";
import { SettlePaymentForm } from "./_components/SettlePaymentForm";
import { useNowMs } from "./_lib/useNowMs";
import type { NextPage } from "next";
import { PageHeader } from "~~/components/ognef/PageHeader";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import { formatHbar } from "~~/types/ognef";

const Skeleton = () => (
  <div className="mx-auto w-full max-w-6xl space-y-4 p-6">
    <div className="skeleton h-24 w-full" />
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="skeleton h-96 w-full" />
      <div className="skeleton h-96 w-full" />
    </div>
    <div className="skeleton h-40 w-full" />
  </div>
);

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="panel px-4 py-3">
    <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
    <div className="mt-1 font-display text-xl font-semibold">{value}</div>
  </div>
);

const Payments: NextPage = () => {
  const entities = useOgnefStore(state => state.entities);
  const capabilityTokens = useOgnefStore(state => state.capabilityTokens);
  const payments = useOgnefStore(state => state.payments);
  const seed = useOgnefStore(state => state.seed);
  const nowMs = useNowMs();
  const [mounted, setMounted] = useState(false);

  // The projection is persisted, so nothing real may render until the client
  // has rehydrated. Seeding is idempotent and keeps this surface demoable alone.
  useEffect(() => {
    seed();
    setMounted(true);
  }, [seed]);

  if (!mounted || nowMs === 0) return <Skeleton />;

  const live = capabilityTokens.filter(token => !token.revokedAt && new Date(token.expiresAt).getTime() >= nowMs);
  const remaining = live.reduce((total, token) => total + Math.max(0, token.spendCapTinybar - token.spentTinybar), 0);
  const settled = payments.reduce((total, payment) => total + payment.amountTinybar, 0);

  return (
    <div className="grid-bg min-h-screen">
      <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
        <PageHeader
          eyebrow="Hedera · x402"
          title="Agentic Payments"
          description="An agent spends only inside a mandate: scoped, expiring, capped and allowlisted. The six rules below are checked deterministically before any transfer is recorded — no model sits between the request and the money."
        />

        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Live mandates" value={String(live.length)} />
          <Stat label="Budget remaining" value={formatHbar(remaining)} />
          <Stat label="Settled" value={`${formatHbar(settled)} · ${payments.length} tx`} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <IssueMandateForm entities={entities} />
          <SettlePaymentForm mandates={capabilityTokens} />
        </div>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold">Mandates</h2>
          <MandateList mandates={capabilityTokens} entities={entities} nowMs={nowMs} />
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold">Payment history</h2>
          <PaymentHistory payments={payments} mandates={capabilityTokens} />
        </section>
      </div>
    </div>
  );
};

export default Payments;
