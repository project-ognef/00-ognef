"use client";

import { useEffect, useState } from "react";
import { ModelAttestationBadge } from "./AttestationBadge";
import { CreditsBanner } from "./CreditsBanner";
import { fetchModelCatalogue } from "./ogClient";
import { useInferenceRunner } from "./useInferenceRunner";
import { SparklesIcon } from "@heroicons/react/24/outline";
import { KindBadge } from "~~/components/ognef/KindBadge";
import type { OgModel } from "~~/services/og/apiTypes";
import { OG_DEFAULT_MODEL_REF } from "~~/services/og/constants";
import type { Entity } from "~~/types/ognef";
import { notification } from "~~/utils/scaffold-eth";

const DEFAULT_PROMPT = "Draft a one-sentence rationale for authorizing my Roomba to leave the apartment tonight.";

const LABEL = "font-mono text-xs uppercase tracking-widest text-muted-foreground";

export const InferenceForm = ({ agents }: { agents: Entity[] }) => {
  const { run, running, lastResult } = useInferenceRunner();
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [agentId, setAgentId] = useState("");
  const [models, setModels] = useState<OgModel[]>([]);
  const [modelRef, setModelRef] = useState(OG_DEFAULT_MODEL_REF);

  // Only attested models are offered. The same gateway fronts models whose verifiability
  // is null; letting one of those be picked would make every badge on this page a lie.
  useEffect(() => {
    void fetchModelCatalogue().then(catalogue => {
      if (!catalogue) return;
      const attested = catalogue.models.filter(model => model.teeAttested && model.verifiability);
      setModels(attested);
      setModelRef(current => (attested.some(model => model.id === current) ? current : catalogue.defaultModelRef));
    });
  }, []);

  const selectedAgent = agents.find(agent => agent.id === agentId);
  const selectedModel = models.find(model => model.id === modelRef) ?? null;
  const outOfCredits = lastResult && !lastResult.ok && lastResult.error.code === "insufficient_balance";

  const handleRun = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      notification.error("Enter a prompt before running.");
      return;
    }

    const result = await run({ prompt: trimmed, modelRef, agentEntityId: agentId || null });
    if (result.ok) notification.success("Attested run on 0G recorded — hashes computed.");
    else if (result.error.code === "insufficient_balance") {
      notification.warning("0G declined: the account has no credits. Nothing was inferred.");
    } else notification.error(result.error.message);
  };

  return (
    <div className="space-y-4">
      <section className="panel p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="session-agent" className={LABEL}>
                Agent
              </label>
              {selectedAgent && <KindBadge kind={selectedAgent.kind} />}
            </div>
            <select
              id="session-agent"
              value={agentId}
              onChange={event => setAgentId(event.target.value)}
              className="select select-bordered mt-2 w-full bg-background font-sans text-sm"
            >
              <option value="">— unattributed —</option>
              {agents.map(agent => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="session-model" className={LABEL}>
                Attested model
              </label>
              <ModelAttestationBadge model={selectedModel} />
            </div>
            <select
              id="session-model"
              value={modelRef}
              onChange={event => setModelRef(event.target.value)}
              className="select select-bordered mt-2 w-full bg-background font-mono text-sm"
            >
              {models.length === 0 && <option value={modelRef}>{modelRef}</option>}
              {models.map(model => (
                <option key={model.id} value={model.id}>
                  {model.id}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label htmlFor="session-prompt" className={`mt-5 block ${LABEL}`}>
          Prompt
        </label>
        <textarea
          id="session-prompt"
          value={prompt}
          onChange={event => setPrompt(event.target.value)}
          rows={3}
          maxLength={8000}
          className="textarea textarea-bordered mt-2 w-full bg-background font-sans text-sm"
        />

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" disabled={running} onClick={handleRun} className="btn btn-primary btn-sm glow-primary">
            {running ? (
              <span className="loading loading-spinner loading-xs" />
            ) : (
              <SparklesIcon className="h-4 w-4" aria-hidden />
            )}
            {running ? "Running on 0G…" : "Run attested inference"}
          </button>
          <span className="font-mono text-xs text-muted-foreground">
            0G Private Computer · trust-mode private · fallbacks off
          </span>
        </div>
      </section>

      {outOfCredits && !lastResult.ok && (
        <CreditsBanner message={lastResult.error.message} topUpUrl={lastResult.topUpUrl} />
      )}
    </div>
  );
};
