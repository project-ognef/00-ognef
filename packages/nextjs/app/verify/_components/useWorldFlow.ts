"use client";

import { useState } from "react";
import type { WorldProofSpec } from "./WorldIdKitDialog";
import {
  type VerificationDraft,
  type WorldCheckPayload,
  type WorldRoute,
  fetchRpContext,
  isCredentialUnavailable,
  postWorldCheck,
  toEnvelope,
} from "./worldClient";
import { worldPublicConfig } from "~~/services/world/config";
import type { WorldRpContext } from "~~/services/world/rpContext";
import { notification } from "~~/utils/scaffold-eth";

/**
 * One verification attempt, end to end: sign a request, open the World App, hand the proof
 * to our server, and only then produce evidence.
 *
 * The fallback path matters as much as the happy path. If the credential is not available
 * to this relying party — Selfie Check and Identity Check are betas — we do not pretend it
 * worked and we do not silently swallow it: we post the same request with no proof, and
 * the server answers `simulated: true` with the request shape it would have sent.
 */

export type WorldFlowPhase = "idle" | "preparing" | "awaiting" | "submitting";

type StartInput = { spec: WorldProofSpec; body: Record<string, unknown> };

const IDKIT_MESSAGES: Record<string, string> = {
  user_rejected: "You declined the request in World App. Nothing was recorded.",
  verification_rejected: "World App rejected the verification.",
  connection_failed: "The connection to World App dropped before a proof arrived.",
  timeout: "The request expired before World App answered.",
  cancelled: "The request was cancelled.",
  invalid_rp_signature: "Our signed request was refused. The relying-party key may be out of date.",
  nullifier_replayed: "World App has already answered this action for this identity.",
  user_presence_failed: "The presence check did not complete, so there is no evidence of a live human.",
};

export const useWorldFlow = (config: {
  action: string;
  route: WorldRoute;
  requireUserPresence?: boolean;
  onComplete: (draft: VerificationDraft, payload: WorldCheckPayload) => void;
}) => {
  const [phase, setPhase] = useState<WorldFlowPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [rpContext, setRpContext] = useState<WorldRpContext | null>(null);
  const [pending, setPending] = useState<StartInput | null>(null);
  const [last, setLast] = useState<WorldCheckPayload | null>(null);

  const appId = worldPublicConfig.appId;

  const reset = () => {
    setRpContext(null);
    setPending(null);
    setPhase("idle");
  };

  const submit = async (body: Record<string, unknown>, envelope: unknown) => {
    setPhase("submitting");
    const result = await postWorldCheck(config.route, { ...body, action: config.action, envelope });
    reset();
    if (!result.ok) {
      setError(result.message);
      notification.error(result.message);
      return;
    }
    setLast(result.data);
    config.onComplete(result.data.verification, result.data);
  };

  const start = async (input: StartInput) => {
    setError(null);
    setLast(null);
    if (!appId) {
      await submit(input.body, null);
      return;
    }

    setPhase("preparing");
    const context = await fetchRpContext(config.action);
    if (!context) {
      setError("No signed proof request could be minted, so no proof was requested.");
      await submit(input.body, null);
      return;
    }
    setRpContext(context);
    setPending(input);
    setPhase("awaiting");
  };

  const onProof = async (result: unknown) => {
    const body = pending?.body ?? {};
    const envelope = toEnvelope(result);
    if (!envelope) {
      setError("World App returned a proof with no action scope, which cannot be used for uniqueness.");
      reset();
      return;
    }
    await submit(body, envelope);
  };

  const onFailed = async (code: string) => {
    const body = pending?.body ?? {};
    if (isCredentialUnavailable(code)) {
      setError(`World App could not supply this credential (${code}). Recording the request shape only.`);
      await submit(body, null);
      return;
    }
    setError(IDKIT_MESSAGES[code] ?? `World App returned "${code}".`);
    reset();
  };

  return {
    appId,
    phase,
    error,
    last,
    busy: phase !== "idle",
    start,
    widget: {
      appId,
      action: config.action,
      rpContext,
      spec: pending?.spec ?? ({ credential: "proof_of_human" } as WorldProofSpec),
      requireUserPresence: config.requireUserPresence,
      onProof,
      onFailed,
      onClose: reset,
    },
  };
};
