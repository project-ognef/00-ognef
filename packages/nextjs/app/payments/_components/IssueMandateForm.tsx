"use client";

import { useState } from "react";
import { hashscanTxUrl, parseCommaList, simulatedTokenId, simulatedTxId } from "../_lib/hedera";
import { CONTROL, Field, SELECT } from "./Field";
import { KeyIcon } from "@heroicons/react/24/outline";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import { TINYBAR_PER_HBAR } from "~~/types/ognef";
import type { Entity } from "~~/types/ognef";
import { notification } from "~~/utils/scaffold-eth";

export const IssueMandateForm = ({ entities }: { entities: Entity[] }) => {
  const addCapabilityToken = useOgnefStore(state => state.addCapabilityToken);
  const setEntityTrust = useOgnefStore(state => state.setEntityTrust);

  const agents = entities.filter(entity => entity.kind === "agent");
  const humans = entities.filter(entity => entity.kind === "human");

  const [agentId, setAgentId] = useState("");
  const [humanId, setHumanId] = useState("");
  const [scope, setScope] = useState("compute.inference");
  const [capHbar, setCapHbar] = useState("1");
  const [expiresMinutes, setExpiresMinutes] = useState("60");
  const [networks, setNetworks] = useState("hedera-testnet");
  const [recipients, setRecipients] = useState("");
  const [error, setError] = useState<string | null>(null);

  const issue = () => {
    const spendCapTinybar = Math.round(Number(capHbar) * TINYBAR_PER_HBAR);
    const minutes = Math.floor(Number(expiresMinutes));
    const invalid = validate({ agentId, scope, spendCapTinybar, minutes });
    setError(invalid);
    if (invalid) return;

    const txId = simulatedTxId();
    const token = addCapabilityToken({
      agentEntityId: agentId,
      humanEntityId: humanId || null,
      hederaTokenId: simulatedTokenId(),
      hederaTxId: txId,
      hashscanUrl: hashscanTxUrl(txId),
      scope: scope.trim(),
      spendCapTinybar,
      spentTinybar: 0,
      allowlistAddresses: parseCommaList(recipients),
      networkAllowlist: parseCommaList(networks),
      expiresAt: new Date(Date.now() + minutes * 60_000).toISOString(),
      replayNonce: crypto.randomUUID(),
      revokedAt: null,
    });

    // Authority is the mandate, not the identity: the agent is elevated only
    // for as long as this token stands, and Revoke puts it back.
    setEntityTrust(agentId, "authorized");
    notification.success(`Mandate ${token.scope} issued — agent elevated to authorized`);
  };

  return (
    <section className="panel glow-primary p-5">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
        <KeyIcon className="h-5 w-5 text-primary" /> Issue mandate
      </h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        A scoped, expiring, spend-capped capability token. Everything an agent may do with money is written here first.
      </p>

      <div className="grid gap-3">
        <Field label="Agent">
          <select className={SELECT} value={agentId} onChange={event => setAgentId(event.target.value)}>
            <option value="">Select agent…</option>
            {agents.map(agent => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Accountable human" hint="The principal the mandate is delegated from.">
          <select className={SELECT} value={humanId} onChange={event => setHumanId(event.target.value)}>
            <option value="">None</option>
            {humans.map(human => (
              <option key={human.id} value={human.id}>
                {human.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Scope">
          <input className={CONTROL} value={scope} onChange={event => setScope(event.target.value)} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Spend cap (ℏ)">
            <input
              className={CONTROL}
              type="number"
              min="0"
              step="0.0001"
              value={capHbar}
              onChange={event => setCapHbar(event.target.value)}
            />
          </Field>
          <Field label="Expires (min)">
            <input
              className={CONTROL}
              type="number"
              min="1"
              value={expiresMinutes}
              onChange={event => setExpiresMinutes(event.target.value)}
            />
          </Field>
        </div>

        <Field label="Network allowlist" hint="Comma separated. hedera-testnet is required to settle.">
          <input className={CONTROL} value={networks} onChange={event => setNetworks(event.target.value)} />
        </Field>

        <Field label="Recipient allowlist" hint="Comma separated 0.0.x ids. Empty means any recipient.">
          <input
            className={CONTROL}
            placeholder="0.0.4567890, 0.0.1234567"
            value={recipients}
            onChange={event => setRecipients(event.target.value)}
          />
        </Field>
      </div>

      {error && (
        <div className="alert alert-error mt-4 py-2 text-sm">
          <span>{error}</span>
        </div>
      )}

      <button className="btn btn-primary btn-sm mt-4 w-full" disabled={!agentId} onClick={issue}>
        Issue capability token
      </button>
    </section>
  );
};

const validate = ({
  agentId,
  scope,
  spendCapTinybar,
  minutes,
}: {
  agentId: string;
  scope: string;
  spendCapTinybar: number;
  minutes: number;
}) => {
  if (!agentId) return "Select the agent this mandate delegates to.";
  if (scope.trim().length < 3) return "Scope must be at least 3 characters.";
  if (!Number.isFinite(spendCapTinybar) || spendCapTinybar < 1) return "Spend cap must be at least 1 tinybar.";
  if (!Number.isFinite(minutes) || minutes < 1) return "Expiry must be at least 1 minute.";
  return null;
};
