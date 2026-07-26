"use client";

import { useEffect, useState } from "react";
import { type WorldHealth, fetchWorldHealth } from "./worldClient";
import { CheckBadgeIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";

/**
 * States plainly whether this deployment can check a proof at all.
 *
 * Registration is read back from World's own RP status endpoint rather than inferred from
 * the presence of env vars, so "we have keys" and "the chain agrees we are a relying
 * party" stay separable — they fail in different ways and need different fixes.
 */
export const WorldHealthBanner = () => {
  const [health, setHealth] = useState<WorldHealth | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchWorldHealth().then(result => {
      if (cancelled) return;
      setHealth(result);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <div className="skeleton h-14 w-full" />;

  const live = Boolean(health?.configured && health.registration?.reachable);

  return (
    <div className="panel flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-border p-4 text-sm">
      <span className={live ? "text-success" : "text-warning"}>
        {live ? (
          <CheckBadgeIcon className="h-5 w-5" aria-hidden="true" />
        ) : (
          <ExclamationTriangleIcon className="h-5 w-5" aria-hidden="true" />
        )}
      </span>
      <span className="font-medium">
        {live ? "World relying party live" : "World relying party unavailable — checks will record as simulated"}
      </span>
      {health?.rpId && <span className="font-mono text-xs text-muted-foreground">rp {health.rpId}</span>}
      {health?.appId && <span className="font-mono text-xs text-muted-foreground">app {health.appId}</span>}
      {health?.registration && (
        <span className="font-mono text-xs text-muted-foreground">
          production {health.registration.production ?? "—"} · staging {health.registration.staging ?? "—"}
        </span>
      )}
      {health?.replayGuard && (
        <span className="font-mono text-xs text-muted-foreground">nullifiers tracked {health.replayGuard.tracked}</span>
      )}
    </div>
  );
};
