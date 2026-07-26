"use client";

import { useCallback, useState } from "react";
import {
  type OgInferResponse,
  type SessionAttestation,
  attestationToRecord,
  emptyAttestation,
  postInference,
} from "./ogClient";
import type { OgModel } from "~~/services/og/apiTypes";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import type { Session } from "~~/types/ognef";

/**
 * Owns the pending -> running -> completed|failed transition and the store writes.
 *
 * A failed run is kept, not discarded: it still carries the model hash and the artifact
 * hash over a null output, which is what makes "we asked this model this, and it refused"
 * a checkable statement rather than a missing row. `simulated` stays true for anything
 * that did not come back from the gateway.
 */

const successPatch = (result: Extract<OgInferResponse, { ok: true }>, startedAt: number): Partial<Session> => {
  const model = result.evidence.model;
  const attestation: SessionAttestation = {
    ...emptyAttestation(),
    servedModel: result.servedModel,
    teeVerified: result.teeVerified,
    teeVerifiedPath: result.teeVerifiedPath,
    verifiability: model?.verifiability ?? null,
    teeType: model?.teeType ?? null,
    teeVerifier: model?.teeVerifier ?? null,
    requestId: result.evidence.requestId,
    rateLimit: result.evidence.rateLimit,
    usage: result.usage,
    anchorError: result.anchorError,
  };

  return {
    state: "completed",
    response: result.text,
    modelRef: result.evidence.modelRef,
    modelHash: result.evidence.modelHash,
    artifactHash: result.evidence.artifactHash,
    attestation: attestationToRecord(attestation),
    hcsTopicId: result.anchor?.topicId ?? null,
    hcsSeqNo: result.anchor?.sequenceNumber ?? null,
    hcsTxId: result.anchor?.transactionId ?? null,
    hashscanUrl: result.anchor?.hashscanUrl ?? null,
    durationMs: result.evidence.durationMs || Date.now() - startedAt,
    completedAt: new Date().toISOString(),
    simulated: false,
  };
};

const failurePatch = (result: Extract<OgInferResponse, { ok: false }>, startedAt: number): Partial<Session> => {
  const model = result.evidence?.model;
  const attestation: SessionAttestation = {
    ...emptyAttestation(),
    verifiability: model?.verifiability ?? null,
    teeType: model?.teeType ?? null,
    teeVerifier: model?.teeVerifier ?? null,
    requestId: result.evidence?.requestId ?? null,
    rateLimit: result.evidence?.rateLimit ?? null,
    failureCode: result.error.code,
    failureMessage: result.error.message,
    topUpUrl: result.topUpUrl ?? null,
  };

  return {
    state: "failed",
    response: null,
    modelHash: result.evidence?.modelHash ?? null,
    artifactHash: result.evidence?.artifactHash ?? null,
    attestation: attestationToRecord(attestation),
    durationMs: result.evidence?.durationMs ?? Date.now() - startedAt,
    completedAt: new Date().toISOString(),
    simulated: true,
  };
};

export type RunInput = { prompt: string; modelRef: string; agentEntityId: string | null; model?: OgModel | null };

export const useInferenceRunner = () => {
  const addSession = useOgnefStore(s => s.addSession);
  const updateSession = useOgnefStore(s => s.updateSession);
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState<OgInferResponse | null>(null);

  const run = useCallback(
    async (input: RunInput) => {
      setRunning(true);
      const startedAt = Date.now();
      const session = addSession({
        agentEntityId: input.agentEntityId,
        prompt: input.prompt,
        state: "pending",
        modelRef: input.modelRef,
        simulated: true,
      });

      updateSession(session.id, { state: "running" });
      const result = await postInference({
        prompt: input.prompt,
        model: input.modelRef,
        agentEntityId: input.agentEntityId,
      });

      updateSession(session.id, result.ok ? successPatch(result, startedAt) : failurePatch(result, startedAt));
      setLastResult(result);
      setRunning(false);
      return result;
    },
    [addSession, updateSession],
  );

  return { run, running, lastResult };
};
