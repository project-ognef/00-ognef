import { getHederaClient } from "./client";
import { hederaConfig } from "./config";
import { hashscanTransactionUrl } from "./hashscan";
import { AccountId, Hbar, HbarUnit, TransferTransaction } from "@hiero-ledger/sdk";

/**
 * Real HBAR settlement on Hedera testnet.
 *
 * This is the judged action for agentic payments, and it is deliberately the narrowest
 * surface in the codebase: it moves value and nothing else. Every authority decision has
 * already been made by the caller before this runs — see app/payments/_lib/authorizePayment.
 */

const ACCOUNT_ID_PATTERN = /^\d+\.\d+\.\d+$/;

export type TransferInput = {
  toAccount: string;
  amountTinybar: number;
  memo?: string;
};

export const sendHbar = async ({ toAccount, amountTinybar, memo = "" }: TransferInput) => {
  if (!ACCOUNT_ID_PATTERN.test(toAccount)) {
    throw new Error(`Recipient "${toAccount}" is not a Hedera account id in 0.0.x form`);
  }
  if (!Number.isInteger(amountTinybar) || amountTinybar <= 0) {
    throw new Error("amountTinybar must be a positive integer");
  }
  // Hedera caps the memo at 100 bytes; a longer one fails at the network rather than here.
  if (Buffer.byteLength(memo, "utf8") > 100) {
    throw new Error("memo exceeds the 100 byte Hedera limit");
  }

  const client = getHederaClient();
  const from = AccountId.fromString(hederaConfig.operatorId as string);
  const to = AccountId.fromString(toAccount);
  const amount = Hbar.from(amountTinybar, HbarUnit.Tinybar);

  const response = await new TransferTransaction()
    .addHbarTransfer(from, amount.negated())
    .addHbarTransfer(to, amount)
    .setTransactionMemo(memo)
    .execute(client);

  const receipt = await response.getReceipt(client);
  const transactionId = response.transactionId.toString();

  return {
    transactionId,
    hashscanUrl: hashscanTransactionUrl(transactionId),
    status: receipt.status.toString(),
    fromAccount: from.toString(),
    toAccount,
    amountTinybar,
    memo,
  };
};
