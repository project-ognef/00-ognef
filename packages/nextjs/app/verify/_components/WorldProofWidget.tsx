"use client";

import dynamic from "next/dynamic";
import type { WorldProofSpec } from "./WorldIdKitDialog";
import type { WorldRpContext } from "~~/services/world/rpContext";

/**
 * SSR boundary for IDKit. The widget owns a WASM bridge and a QR transport, neither of
 * which exists on the server, so it is loaded lazily and only in the browser.
 */
const WorldIdKitDialog = dynamic(() => import("./WorldIdKitDialog"), { ssr: false });

export type { WorldProofSpec };

export const WorldProofWidget = ({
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
  rpContext: WorldRpContext | null;
  spec: WorldProofSpec;
  requireUserPresence?: boolean;
  onProof: (result: unknown) => void;
  onFailed: (code: string) => void;
  onClose: () => void;
}) => {
  if (!appId || !rpContext) return null;

  return (
    <WorldIdKitDialog
      appId={appId}
      action={action}
      rpContext={rpContext}
      spec={spec}
      requireUserPresence={requireUserPresence}
      onProof={onProof}
      onFailed={onFailed}
      onClose={onClose}
    />
  );
};
