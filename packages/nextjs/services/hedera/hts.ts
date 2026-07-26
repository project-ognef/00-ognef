import { getHederaClient, getOperator } from "./client";
import { hashscanNftUrl, hashscanTokenUrl, hashscanTransactionUrl } from "./hashscan";
import { TokenCreateTransaction, TokenMintTransaction, TokenSupplyType, TokenType } from "@hiero-ledger/sdk";

/**
 * Hedera Token Service — mandates and passports as real tokens.
 *
 * A mandate is a fungible token whose supply *is* the spend cap in tinybar, so the budget
 * is a ledger fact rather than a row in our database. A passport is a one-of-one NFT
 * bound to a machine, because a travel document is by definition non-fungible.
 *
 * Note `supplyKey` is required to ever mint, and cannot be added later without an
 * `adminKey` — both are set at creation for that reason.
 */

const MAX_SYMBOL_LENGTH = 32;
const MAX_MEMO_BYTES = 100;

const symbolFrom = (scope: string) =>
  scope
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, MAX_SYMBOL_LENGTH) || "OGNEF";

const clampMemo = (memo: string) => {
  const buffer = Buffer.from(memo, "utf8");
  return buffer.length <= MAX_MEMO_BYTES ? memo : buffer.subarray(0, MAX_MEMO_BYTES).toString("utf8");
};

export type MandateTokenInput = {
  scope: string;
  spendCapTinybar: number;
  agentEntityId: string;
};

/** Mints spend-cap-many units of a fungible token representing one mandate's budget. */
export const issueMandateToken = async ({ scope, spendCapTinybar, agentEntityId }: MandateTokenInput) => {
  const client = getHederaClient();
  const { accountId, privateKey } = getOperator();

  const response = await new TokenCreateTransaction()
    .setTokenName(`Ognef Mandate — ${scope}`.slice(0, 100))
    .setTokenSymbol(symbolFrom(scope))
    .setTokenType(TokenType.FungibleCommon)
    .setSupplyType(TokenSupplyType.Finite)
    .setDecimals(0)
    .setInitialSupply(spendCapTinybar)
    .setMaxSupply(spendCapTinybar)
    .setTreasuryAccountId(accountId)
    .setAdminKey(privateKey.publicKey)
    .setSupplyKey(privateKey.publicKey)
    .setTokenMemo(clampMemo(`ognef:mandate agent=${agentEntityId} scope=${scope}`))
    .execute(client);

  const receipt = await response.getReceipt(client);
  const tokenId = receipt.tokenId?.toString();
  if (!tokenId) throw new Error("Mandate token creation returned no token id");

  const transactionId = response.transactionId.toString();
  return {
    tokenId,
    transactionId,
    hashscanUrl: hashscanTransactionUrl(transactionId),
    tokenUrl: hashscanTokenUrl(tokenId),
    spendCapTinybar,
  };
};

export type PassportTokenInput = {
  passportNumber: string;
  entityId: string;
  humanOwnerId?: string;
  jurisdictions: string[];
};

/**
 * A robot passport as a one-of-one NFT. NFTs must be NonFungibleUnique with decimals 0
 * and initialSupply 0; the serial is created by the subsequent mint.
 */
export const issuePassportToken = async ({
  passportNumber,
  entityId,
  humanOwnerId,
  jurisdictions,
}: PassportTokenInput) => {
  const client = getHederaClient();
  const { accountId, privateKey } = getOperator();

  const createResponse = await new TokenCreateTransaction()
    .setTokenName(`Ognef Passport ${passportNumber}`.slice(0, 100))
    .setTokenSymbol("OGPASS")
    .setTokenType(TokenType.NonFungibleUnique)
    .setSupplyType(TokenSupplyType.Finite)
    .setDecimals(0)
    .setInitialSupply(0)
    .setMaxSupply(1)
    .setTreasuryAccountId(accountId)
    .setAdminKey(privateKey.publicKey)
    .setSupplyKey(privateKey.publicKey)
    .setTokenMemo(clampMemo(`ognef:passport subject=${entityId} owner=${humanOwnerId ?? "unassigned"}`))
    .execute(client);

  const tokenId = (await createResponse.getReceipt(client)).tokenId?.toString();
  if (!tokenId) throw new Error("Passport token creation returned no token id");

  // Metadata is capped at 100 bytes per serial, so it carries pointers, never documents.
  const metadata = Buffer.from(
    clampMemo(JSON.stringify({ p: passportNumber, e: entityId, j: jurisdictions.slice(0, 3) })),
    "utf8",
  );

  const mintResponse = await new TokenMintTransaction().setTokenId(tokenId).addMetadata(metadata).execute(client);

  const mintReceipt = await mintResponse.getReceipt(client);
  const serial = mintReceipt.serials?.[0] ? Number(mintReceipt.serials[0].toString()) : null;
  const transactionId = mintResponse.transactionId.toString();

  return {
    tokenId,
    serial,
    transactionId,
    hashscanUrl: hashscanTransactionUrl(transactionId),
    tokenUrl: serial === null ? hashscanTokenUrl(tokenId) : hashscanNftUrl(tokenId, serial),
  };
};
