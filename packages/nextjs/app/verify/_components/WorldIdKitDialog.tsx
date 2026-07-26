"use client";

import {
  type ConstraintNode,
  CredentialRequest,
  IDKitRequestWidget,
  type Preset,
  identityCheck,
  proofOfHuman,
} from "@worldcoin/idkit";
import type { WorldIdentityAttribute } from "~~/services/world/attributes";
import type { WorldRpContext } from "~~/services/world/rpContext";

/**
 * The real IDKit 4.x widget.
 *
 * Loaded only through a client-side dynamic import (see WorldProofWidget) because IDKit
 * initialises a WASM bridge in the browser and has nothing to do on the server.
 *
 * `rp_context` is not optional in 4.0: the World App refuses to build a proof that is not
 * bound to a nonce signed by a registered relying party, which is why this component is
 * always handed a context minted server-side rather than assembling one itself.
 */

export type WorldProofSpec =
  | { credential: "proof_of_human"; signal?: string }
  | { credential: "selfie"; signal?: string }
  | { credential: "identity"; attributes: WorldIdentityAttribute[]; signal?: string };

type PresetProps = { preset: Preset; constraints?: never } | { constraints: ConstraintNode; preset?: never };

const presetPropsFor = (spec: WorldProofSpec): PresetProps => {
  switch (spec.credential) {
    case "identity":
      return { preset: identityCheck({ attributes: spec.attributes, legacy_signal: spec.signal }) };
    case "selfie":
      // No v4 "selfie" preset exists; the constraint tree is the documented way to ask for
      // the fresh-face credential directly.
      return { constraints: CredentialRequest("selfie", { signal: spec.signal }) };
    case "proof_of_human":
      return { preset: proofOfHuman({ signal: spec.signal }) };
  }
};

const environment = process.env.NEXT_PUBLIC_WORLD_ENVIRONMENT as "production" | "staging" | "sandbox" | undefined;

const WorldIdKitDialog = ({
  appId,
  action,
  rpContext,
  spec,
  requireUserPresence,
  onProof,
  onFailed,
  onClose,
}: {
  appId: string;
  action: string;
  rpContext: WorldRpContext;
  spec: WorldProofSpec;
  requireUserPresence?: boolean;
  onProof: (result: unknown) => void;
  onFailed: (code: string) => void;
  onClose: () => void;
}) => (
  <IDKitRequestWidget
    open
    onOpenChange={next => {
      if (!next) onClose();
    }}
    app_id={appId as `app_${string}`}
    action={action}
    rp_context={rpContext}
    // Legacy Orb proofs are still real personhood proofs, so we accept them for
    // proof-of-human. Selfie and Identity Check are 4.0-only by construction.
    allow_legacy_proofs={spec.credential === "proof_of_human"}
    require_user_presence={requireUserPresence}
    environment={environment}
    {...presetPropsFor(spec)}
    onSuccess={result => onProof(result)}
    onError={code => onFailed(String(code))}
  />
);

export default WorldIdKitDialog;
