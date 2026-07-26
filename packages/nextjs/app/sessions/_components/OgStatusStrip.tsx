"use client";

import { useEffect, useState } from "react";
import { ModelAttestationBadge } from "./AttestationBadge";
import type { OgHealthResponse } from "~~/services/og/apiTypes";

/**
 * What this deployment is actually pointed at. It reads /api/og/health, which deliberately
 * spends nothing: a readiness probe that burns credits is a probe nobody runs, so the
 * balance state is reported by the first real inference instead of guessed at here.
 */
export const OgStatusStrip = () => {
  const [health, setHealth] = useState<OgHealthResponse | null>(null);

  useEffect(() => {
    void fetch("/api/og/health")
      .then(response => (response.ok ? (response.json() as Promise<OgHealthResponse>) : null))
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  if (!health) return null;

  return (
    <section className="panel flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 font-mono text-xs">
      <span className={health.configured ? "text-trust-verified" : "text-trust-revoked"}>
        {health.configured ? "key configured" : "OG_PC_API_KEY unset"}
      </span>
      <span className="text-muted-foreground">{health.baseUrl}</span>
      <ModelAttestationBadge model={health.model} />
      <a
        href={`${health.chain.explorerUrl}/address/${health.chain.wallet ?? health.agenticIdContract}`}
        target="_blank"
        rel="noreferrer"
        className="link text-muted-foreground"
        title={`0G Chain Galileo · chainId ${health.chain.chainId}`}
      >
        galileo {health.chain.chainId} ↗
      </a>
      <span className="text-muted-foreground" title="ERC-7857 Agentic ID on 0G Galileo">
        erc-7857 {health.agenticIdContract.slice(0, 10)}…
      </span>
      {health.catalogueError && <span className="text-trust-revoked">{health.catalogueError}</span>}
    </section>
  );
};
