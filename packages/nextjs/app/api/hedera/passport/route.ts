import { fail, failFromError, ok, readJson } from "~~/app/api/_lib/respond";
import { hederaConfigured } from "~~/services/hedera/config";
import { issuePassportToken } from "~~/services/hedera/hts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { passportNumber?: string; entityId?: string; humanOwnerId?: string; jurisdictions?: string[] };

export async function POST(request: Request) {
  const body = await readJson<Body>(request);
  if (!body?.passportNumber || !body.entityId) return fail("invalid_body", "passportNumber and entityId are required");

  if (!hederaConfigured()) {
    return ok({ configured: false, simulated: true, message: "Hedera is not configured; no passport NFT was minted." });
  }

  try {
    const token = await issuePassportToken({
      passportNumber: body.passportNumber,
      entityId: body.entityId,
      humanOwnerId: body.humanOwnerId,
      jurisdictions: body.jurisdictions ?? [],
    });
    return ok({ configured: true, simulated: false, ...token });
  } catch (error) {
    return failFromError(error, "passport_mint_failed", 502);
  }
}
