import { getHederaClient, getOperator } from "./client";
import { hederaConfig, mirrorBaseUrl } from "./config";
import { hashscanTopicUrl, hashscanTransactionUrl } from "./hashscan";
import { TopicCreateTransaction, TopicMessageSubmitTransaction } from "@hiero-ledger/sdk";

/**
 * Hedera Consensus Service as the append-only event log.
 *
 * This is the canonical record: the Trust Atlas projection is derived from these events
 * and can be rebuilt from them, so losing the projection loses a view rather than an
 * authorization.
 *
 * The SDK splits a message larger than CHUNK_SIZE into multiple chunked transactions and
 * caps it at 20 chunks. We reject an oversized envelope up front instead of letting
 * `freezeWith` throw deep inside the SDK, because the caller can act on a clear error.
 */

const CHUNK_SIZE = 1024;
const MAX_CHUNKS = 20;
const MAX_MESSAGE_BYTES = CHUNK_SIZE * MAX_CHUNKS;

export type OgnefEvent = {
  eventId: string;
  eventType: string;
  occurredAt: string;
  actorId?: string;
  subjectId?: string;
  mandateId?: string;
  result?: string;
  evidenceRefs?: string[];
};

export class MessageTooLargeError extends Error {
  readonly code = "message_too_large";

  constructor(bytes: number) {
    super(`Event envelope is ${bytes} bytes; the HCS ceiling is ${MAX_MESSAGE_BYTES} (${MAX_CHUNKS} x ${CHUNK_SIZE}).`);
    this.name = "MessageTooLargeError";
  }
}

/**
 * Creates the event-log topic when HEDERA_HCS_TOPIC_ID is unset. The returned id must be
 * persisted to the environment, otherwise every cold start creates a fresh, empty log.
 */
export const ensureTopic = async () => {
  if (hederaConfig.topicId) {
    return { topicId: hederaConfig.topicId, created: false, hashscanUrl: hashscanTopicUrl(hederaConfig.topicId) };
  }

  const client = getHederaClient();
  const { privateKey } = getOperator();

  const response = await new TopicCreateTransaction()
    .setTopicMemo("Ognef — Authority & Provenance event log")
    // An admin key keeps the topic updatable; a submit key keeps writes to this operator.
    .setAdminKey(privateKey.publicKey)
    .setSubmitKey(privateKey.publicKey)
    .execute(client);

  const receipt = await response.getReceipt(client);
  const topicId = receipt.topicId?.toString();
  if (!topicId) throw new Error("Topic creation returned no topic id");

  return {
    topicId,
    created: true,
    hashscanUrl: hashscanTopicUrl(topicId),
    transactionId: response.transactionId.toString(),
  };
};

export const appendEvent = async (event: OgnefEvent, topicIdOverride?: string) => {
  const topicId = topicIdOverride ?? hederaConfig.topicId;
  if (!topicId) throw new Error("No HCS topic configured. Call ensureTopic() first.");

  const payload = JSON.stringify(event);
  const bytes = Buffer.byteLength(payload, "utf8");
  if (bytes > MAX_MESSAGE_BYTES) throw new MessageTooLargeError(bytes);

  const client = getHederaClient();
  const response = await new TopicMessageSubmitTransaction().setTopicId(topicId).setMessage(payload).execute(client);

  const receipt = await response.getReceipt(client);
  const transactionId = response.transactionId.toString();

  return {
    topicId,
    // Long | null from the SDK; normalise to a plain number for JSON transport.
    sequenceNumber: receipt.topicSequenceNumber ? Number(receipt.topicSequenceNumber.toString()) : null,
    runningHash: receipt.topicRunningHash ? Buffer.from(receipt.topicRunningHash).toString("hex") : null,
    transactionId,
    hashscanUrl: hashscanTransactionUrl(transactionId),
    chunks: Math.ceil(bytes / CHUNK_SIZE),
  };
};

type MirrorMessage = {
  message: string;
  sequence_number: number;
  consensus_timestamp: string;
  running_hash: string;
  payer_account_id: string;
};

/**
 * Reads the log back through Mirror Node. The receipt carries no consensus timestamp, so
 * this is also how an event gets its authoritative ordering. Allow a few seconds for
 * mirror propagation after a write.
 */
export const readEvents = async (limit = 25, topicIdOverride?: string) => {
  const topicId = topicIdOverride ?? hederaConfig.topicId;
  if (!topicId) return { topicId: null, events: [] };

  const url = `${mirrorBaseUrl()}/topics/${topicId}/messages?limit=${limit}&order=desc`;
  const response = await fetch(url, { headers: { accept: "application/json" }, cache: "no-store" });
  if (!response.ok) throw new Error(`Mirror Node returned ${response.status} for topic ${topicId}`);

  const body = (await response.json()) as { messages?: MirrorMessage[] };

  const events = (body.messages ?? []).map(message => {
    const decoded = Buffer.from(message.message, "base64").toString("utf8");
    let parsed: OgnefEvent | { raw: string };
    try {
      parsed = JSON.parse(decoded) as OgnefEvent;
    } catch {
      // A foreign writer could put anything on a topic without a submit key. Keep it as
      // data rather than dropping it, so coverage gaps stay visible.
      parsed = { raw: decoded };
    }
    return {
      sequenceNumber: message.sequence_number,
      consensusTimestamp: message.consensus_timestamp,
      runningHash: message.running_hash,
      payerAccountId: message.payer_account_id,
      event: parsed,
    };
  });

  return { topicId, hashscanUrl: hashscanTopicUrl(topicId), events };
};
