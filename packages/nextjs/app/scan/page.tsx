"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type DiscoveryRow, DiscoveryTable } from "./_components/DiscoveryTable";
import { SweepConsole } from "./_components/SweepConsole";
import { SweepEvidence } from "./_components/SweepEvidence";
import { SweepNote } from "./_components/SweepNote";
import {
  SWEEP_FIXTURES,
  SWEEP_LOG_STEPS,
  SWEEP_STEP_MS,
  SWEEP_SUMMARY,
  type SweepFixture,
} from "./_components/sweepFixture";
import type { NextPage } from "next";
import { SignalIcon, WifiIcon } from "@heroicons/react/24/outline";
import { SimulatedTag } from "~~/components/ognef/EvidenceRow";
import { PageHeader } from "~~/components/ognef/PageHeader";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import type { Entity } from "~~/types/ognef";
import { notification } from "~~/utils/scaffold-eth";

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const Scan: NextPage = () => {
  const [mounted, setMounted] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [foundIds, setFoundIds] = useState<string[]>([]);
  const abandoned = useRef(false);

  const entities = useOgnefStore(s => s.entities);
  const lastScan = useOgnefStore(s => s.scans[0]);
  const seed = useOgnefStore(s => s.seed);
  const createEntity = useOgnefStore(s => s.createEntity);
  const linkEntities = useOgnefStore(s => s.linkEntities);
  const setEntityTrust = useOgnefStore(s => s.setEntityTrust);
  const addScan = useOgnefStore(s => s.addScan);

  useEffect(() => {
    abandoned.current = false;
    setMounted(true);
    seed();
    return () => {
      abandoned.current = true;
    };
  }, [seed]);

  const network = useMemo(() => entities.find(entity => entity.kind === "network") ?? null, [entities]);

  const rows = useMemo(
    () =>
      foundIds.flatMap<DiscoveryRow>(id => {
        const entity = entities.find(candidate => candidate.id === id);
        const fixture = SWEEP_FIXTURES.find(candidate => candidate.name === entity?.name);
        return entity && fixture ? [{ entity, fixture }] : [];
      }),
    [foundIds, entities],
  );

  // Read the entity list off the store rather than the render closure: findings
  // are admitted in a loop and each one must see the previous one.
  const admit = useCallback(
    (fixture: SweepFixture) => {
      const existing = useOgnefStore.getState().entities.find(entity => entity.name === fixture.name);
      if (existing) return existing.id;

      const entity = createEntity({
        kind: fixture.kind,
        name: fixture.name,
        description: `Observed by a simulated sweep at ${fixture.address}. Owner unknown until challenged.`,
        tags: fixture.tags,
        trust: "observed",
        parentId: network?.id ?? null,
        metadata: { address: fixture.address, vendor: fixture.vendor ?? null, detail: fixture.detail, simulated: true },
      });

      if (network) {
        linkEntities({ srcId: entity.id, dstId: network.id, kind: "communicates", label: "observed on", weight: 0.4 });
      }
      return entity.id;
    },
    [createEntity, linkEntities, network],
  );

  const runSweep = useCallback(async () => {
    setScanning(true);
    setLog([]);
    setFoundIds([]);

    for (const step of SWEEP_LOG_STEPS) {
      if (abandoned.current) return;
      setLog(lines => [...lines, step]);
      await sleep(SWEEP_STEP_MS);
    }
    if (abandoned.current) return;

    const ids = SWEEP_FIXTURES.map(admit);
    setFoundIds(ids);
    setLog(lines => [...lines, `${ids.length} endpoints observed · 0 passports matched · 0 permissions granted`]);
    addScan({
      networkEntityId: network?.id ?? null,
      ssid: network?.name ?? null,
      discovered: SWEEP_FIXTURES,
      summary: { ...SWEEP_SUMMARY, admitted: ids.length },
    });
    setScanning(false);
    notification.info(`${ids.length} endpoints admitted as observed. None of them can act.`);
  }, [admit, addScan, network]);

  const claim = useCallback(
    (entity: Entity) => {
      setEntityTrust(entity.id, "verified");
      notification.success(`${entity.name} is now verified. Identity challenged — still no mandate.`);
    },
    [setEntityTrust],
  );

  if (!mounted) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 p-6">
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-40 w-full" />
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="grid-bg min-h-screen">
      <div className="mx-auto w-full max-w-5xl space-y-6 p-6">
        <PageHeader
          eyebrow="Discovery"
          title="Network Scan"
          description="Surface the devices and agents sharing your segment. Anything without a passport lands as observed and stays powerless until you challenge it."
          actions={
            <button className="btn btn-primary btn-sm gap-1.5" onClick={runSweep} disabled={scanning}>
              {scanning ? <span className="loading loading-spinner loading-xs" /> : <SignalIcon className="h-4 w-4" />}
              {scanning ? "Sweeping…" : "Run simulated sweep"}
            </button>
          }
        />

        <SweepNote />

        <div className="panel glow-cyan rounded-xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <WifiIcon className="h-4 w-4 text-primary" />
              <span className="font-mono text-xs">{network ? network.name : "no network entity in atlas"}</span>
              <span className="font-mono text-xs text-muted-foreground">· {SWEEP_SUMMARY.segment}</span>
            </div>
            <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              worker: not connected
            </span>
          </div>
          <SweepConsole lines={log} scanning={scanning} />
        </div>

        {rows.length > 0 && (
          <div className="panel rounded-xl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-semibold">
                Discovered
                <SimulatedTag />
              </h2>
              <span className="font-mono text-xs text-muted-foreground">{rows.length} endpoints in the atlas</span>
            </div>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Every endpoint below was admitted as <span className="text-trust-observed">observed</span>: visible on the
              network, <span className="text-foreground">no permissions</span>. Being seen is not being trusted.
              Challenging ownership moves a node to verified — that proves who it is, and still grants it nothing until
              a mandate is issued.
            </p>
            <div className="mt-4">
              <DiscoveryTable rows={rows} onClaim={claim} />
            </div>
          </div>
        )}

        <SweepEvidence scan={lastScan} networkName={network?.name ?? null} />
      </div>
    </div>
  );
};

export default Scan;
