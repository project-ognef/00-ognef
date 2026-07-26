/**
 * Hedera artefacts for the prototype.
 *
 * No operator key ships with the client, so every id below is well-formed but
 * simulated — the HashScan links are real URL shapes pointing at transactions
 * that were never submitted. Each one is rendered next to <SimulatedTag /> so
 * a demo can never be mistaken for settlement.
 */

const SIM_OPERATOR = "0.0.SIM";
const HASHSCAN = "https://hashscan.io/testnet";

export const SIM_OPERATOR_ACCOUNT = SIM_OPERATOR;

export const simulatedTxId = () => {
  const at = Date.now();
  return `${SIM_OPERATOR}@${Math.floor(at / 1000)}.${(at % 1000) * 1_000_000}`;
};

export const simulatedTokenId = () => `0.0.${Math.floor(4_000_000 + Math.random() * 900_000)}`;

export const hashscanTxUrl = (txId: string) => `${HASHSCAN}/transaction/${encodeURIComponent(txId)}`;

/** Countdown copy — the expiry has to be legible as text, not just as a color. */
export const formatCountdown = (msRemaining: number) => {
  const total = Math.floor(Math.abs(msRemaining) / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock =
    hours > 0 ? `${hours}h ${String(minutes).padStart(2, "0")}m` : `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  return msRemaining >= 0 ? `expires in ${clock}` : `expired ${clock} ago`;
};

export const parseCommaList = (value: string) =>
  value
    .split(",")
    .map(item => item.trim())
    .filter(Boolean);
