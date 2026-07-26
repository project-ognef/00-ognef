"use client";

import { useState } from "react";
import { OG_MODEL_REF, delay, runSimulatedInference } from "./inference";
import { SparklesIcon } from "@heroicons/react/24/outline";
import { KindBadge } from "~~/components/ognef/KindBadge";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import type { Entity } from "~~/types/ognef";
import { notification } from "~~/utils/scaffold-eth";

const DEFAULT_PROMPT = "Draft a one-sentence rationale for authorizing my Roomba to leave the apartment tonight.";

export const InferenceForm = ({ agents }: { agents: Entity[] }) => {
  const addSession = useOgnefStore(s => s.addSession);
  const updateSession = useOgnefStore(s => s.updateSession);
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [agentId, setAgentId] = useState("");
  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      notification.error("Enter a prompt before running.");
      return;
    }

    setRunning(true);
    const startedAt = Date.now();
    const session = addSession({
      agentEntityId: agentId || null,
      prompt: trimmed,
      state: "pending",
      modelRef: OG_MODEL_REF,
      simulated: true,
    });

    try {
      await delay(300);
      updateSession(session.id, { state: "running" });
      const result = await runSimulatedInference(trimmed);
      await delay(500);
      updateSession(session.id, {
        state: "completed",
        response: result.response,
        modelHash: result.modelHash,
        artifactHash: result.artifactHash,
        attestation: result.attestation,
        durationMs: Date.now() - startedAt,
        completedAt: new Date().toISOString(),
      });
      notification.success("Session recorded — model and artifact hashes computed.");
    } catch (error) {
      updateSession(session.id, {
        state: "failed",
        response: error instanceof Error ? error.message : String(error),
        durationMs: Date.now() - startedAt,
      });
      notification.error("Inference failed. The session is kept with state failed.");
    } finally {
      setRunning(false);
    }
  };

  const selectedAgent = agents.find(agent => agent.id === agentId);

  return (
    <section className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="session-agent" className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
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

      <label
        htmlFor="session-prompt"
        className="mt-5 block font-mono text-xs uppercase tracking-widest text-muted-foreground"
      >
        Prompt
      </label>
      <textarea
        id="session-prompt"
        value={prompt}
        onChange={event => setPrompt(event.target.value)}
        rows={3}
        maxLength={4000}
        className="textarea textarea-bordered mt-2 w-full bg-background font-sans text-sm"
      />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={running} onClick={handleRun} className="btn btn-primary btn-sm glow-primary">
          {running ? (
            <span className="loading loading-spinner loading-xs" />
          ) : (
            <SparklesIcon className="h-4 w-4" aria-hidden />
          )}
          {running ? "Running…" : "Run inference"}
        </button>
        <span className="font-mono text-xs text-muted-foreground">model {OG_MODEL_REF}</span>
      </div>
    </section>
  );
};
