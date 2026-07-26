/**
 * Replay defence.
 *
 * A World ID nullifier is scoped to (identity, action), so the same person verifying the
 * same action twice returns the same hash. Accepting it twice would let one human mint two
 * mandates — the exact sybil hole World ID exists to close. A cryptographically valid proof
 * is therefore still rejected when its nullifier has been seen for that action before.
 *
 * The store is an in-memory Map, which is honest about its limits: a serverless cold start
 * or a second instance forgets everything. In production this set is rebuilt by replaying
 * the `identity.verified` events off the HCS topic (services/hedera/hcs.readEvents), which
 * is the canonical log — the Map is a cache of that replay, never the source of truth.
 */

export type NullifierRecord = {
  action: string;
  nullifierHash: string;
  entityId?: string;
  firstSeenAt: string;
};

const seen = new Map<string, NullifierRecord>();

const keyFor = (action: string, nullifierHash: string) => `${action}::${nullifierHash.toLowerCase()}`;

export const findNullifier = (action: string, nullifierHash: string): NullifierRecord | null =>
  seen.get(keyFor(action, nullifierHash)) ?? null;

export type NullifierClaim =
  | { fresh: true; record: NullifierRecord }
  | { fresh: false; record: NullifierRecord; duplicateOf: string };

/**
 * Records a nullifier for an action. `fresh: false` means this proof is a replay and the
 * caller must refuse it, regardless of how well it verified.
 */
export const claimNullifier = (input: { action: string; nullifierHash: string; entityId?: string }): NullifierClaim => {
  const existing = findNullifier(input.action, input.nullifierHash);
  if (existing) return { fresh: false, record: existing, duplicateOf: existing.firstSeenAt };

  const record: NullifierRecord = {
    action: input.action,
    nullifierHash: input.nullifierHash,
    entityId: input.entityId,
    firstSeenAt: new Date().toISOString(),
  };
  seen.set(keyFor(input.action, input.nullifierHash), record);
  return { fresh: true, record };
};

/** Seeds the cache from a replay of the event log, so a restart does not reopen the hole. */
export const rememberNullifiers = (records: NullifierRecord[]) => {
  for (const record of records) {
    const key = keyFor(record.action, record.nullifierHash);
    if (!seen.has(key)) seen.set(key, record);
  }
};

export const nullifierStats = () => ({
  tracked: seen.size,
  actions: [...new Set([...seen.values()].map(record => record.action))],
});
