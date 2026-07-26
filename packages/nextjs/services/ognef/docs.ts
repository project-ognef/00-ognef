export type Doc = {
  slug: string;
  title: string;
  summary: string;
  body: string;
};

export const DOCS: readonly Doc[] = [
  {
    slug: "strategy",
    title: "Ognef Strategy Overview",
    summary: "Maslow, one-liner, and the nine tracks.",
    body: `# Ognef — the Trust Atlas & Authority Control Plane

**One-liner.** *Ognef gives every human, agent, robot, and device on your network a passport, a scope, and a receipt — so nothing acts on your behalf without your permission, and nothing acts without leaving evidence.*

## The Maslow of the agent era
- **Physiological.** Power, connectivity, compute.
- **Safety.** *Ognef lives here.* Know who is on your network. Know who spoke to your bank on your behalf. Know which robot is authorized to leave the apartment tonight.
- **Belonging.** A shared registry of *my* agents, *my* devices, *my* robots.
- **Esteem.** Provable authority. My agent didn't do that — here is the receipt.
- **Self-actualization.** Delegate real work to real agents without giving up control.

## Why now
- Personhood is finally cheap (**World ID v4 / IDKit 4.x**).
- Private inference is finally auditable (**0G Compute, direct broker path**).
- Native settlement rails are finally live (**Hedera HTS + x402**).
- Physical AI is finally leaving the lab (**robot passports**).

## The nine tracks, one product
| Sponsor | Track | Ognef primitive |
|---|---|---|
| World | Personhood & Sybil | Root World ID → **Trust Atlas** seed |
| World | Selfie Check Beta | Fresh-liveness gate before **physical action** |
| World | Identity Check Beta | Minimum-disclosure attributes on **Passports** |
| World | AgentKit / Mini Apps | Agent traffic pre-verified via **AgentBook** |
| 0G | Compute | Every session gets \`providerAddress + composeVerification + artifactHash\` |
| 0G | Storage / DA | Content-addressed **evidence** for later disputes |
| Hedera | HTS | **Capability tokens** = scoped, expiring mandates |
| Hedera | HCS | Hash-anchored **audit stream** |
| Hedera | x402 | Agent settles \`402 Payment Required\` in **HBAR** |

## What is uniquely ours
- We do not verify agents. We verify **the human standing behind an agent**, then hand the agent a **narrow, revocable, spend-capped** capability. That is the only trust model that survives contact with LLMs.
- Every action leaves a **content-addressed receipt**. Not a log. A hash you can defend in court.
- The **passport** metaphor is honest: it is a travel document, not a driver's license. It says *this robot is allowed to be here right now*.

## Honesty ledger — what is real vs. what is scaffolded
Verified sponsor SDKs used or gated behind live secrets:

- **World ID (IDKit v4)** — real endpoint \`POST https://developer.world.org/api/v4/verify/{rp_id}\`. Simulated until \`WORLDCOIN_RP_ID\` + \`RP_SIGNING_KEY\` are added.
- **0G Compute** — real package \`@0gfoundation/0g-compute-ts-sdk\`. Simulated until \`OG_PRIVATE_KEY\` + \`OG_RPC_URL\` are added; falls back to a deterministic artifact hash.
- **Hedera** — Mirror Node REST reads are real and live now. Writes route through a **Node signer** (see the Hedera·x402 doc); \`@hashgraph/sdk\` does not run inside edge runtimes.
`,
  },
  {
    slug: "world-personhood",
    title: "World · Personhood & Sybil Resistance",
    summary: "Why World ID Verify is the seed of the whole Atlas.",
    body: `# World · Personhood & Sybil Resistance

## The bet
Sybil resistance is the seed of every other Ognef primitive. Without a real human at the root, capability tokens are meaningless.

## What we ship (verified against docs.world.org, IDKit 4.2.x)
- Frontend: \`IDKitRequestWidget\` from \`@worldcoin/idkit\` with the **\`proofOfHuman\`** preset (accepts orb fallback via \`allow_legacy_proofs: true\`). Uses \`app_id\` + \`rp_id\` + a backend-signed \`rp_context\`.
- Backend RP signature: \`POST /api/public/world/rp-signature\` calls \`signRequest\` from \`@worldcoin/idkit-core/signing\` using \`RP_SIGNING_KEY\`.
- Backend verify: forwards the widget payload to \`POST https://developer.world.org/api/v4/verify/{rp_id}\`.
- Nullifier is stored per \`(nullifier, action)\` for replay protection.
- Elevates the entity from **observed → verified**.

## Env vars
| Var | Where | Purpose |
|---|---|---|
| \`RP_SIGNING_KEY\` | server | Signs \`rp_context\` |
| \`WORLDCOIN_APP_ID\` | client | Public app id |
| \`WORLDCOIN_RP_ID\` | client | Public relying-party id |
| \`WORLDCOIN_ACTION\` | client | Action string |

## Win condition
- One human, one root node, forever — replay-resistant per action.
- **No PII stored** on our servers. Just the nullifier.
`,
  },
  {
    slug: "world-selfie-check",
    title: "World · Selfie Check Beta",
    summary: "Fresh-presence before physical action.",
    body: `# World · Selfie Check Beta

## Reality
Selfie Check is **partner-gated beta** (docs.world.org). Access via \`developers@toolsforhumanity.com\`. Ognef ships the flow behind a fallback so the demo runs; enabling real Selfie Check just requires the same World credentials plus the invite.

## Implementation
- Uses the same IDKit widget with preset \`selfieCheckLegacy({ signal })\` (World ID 3.0 Face; native 4.0 rolling out).
- We add \`require_user_presence: true\` on the request so a *fresh* liveness is forced even if the user already has an issued credential — this is the "physical-action gate" Ognef exposes.
- Verified via the same \`POST https://developer.world.org/api/v4/verify/{rp_id}\` endpoint.
- Ognef stores only \`fresh-presence: true\` + timestamp. No image. No frame.

## Win condition
- Sub-10s liveness in front of the judge, ending in a live HBAR transfer.
- Zero image bytes on the server — we show the network trace.
`,
  },
  {
    slug: "world-identity-check",
    title: "World · Identity Check Beta",
    summary: "Minimum disclosure attributes.",
    body: `# World · Identity Check Beta

## Reality
Identity Check is **preview** (docs.world.org). Same "contact TFH for access" gate as Selfie Check.

## Implementation
- Preset: \`identityCheck({ attributes: [{ type: "minimum_age", value: 18 }] })\`.
- Supported attribute types: \`document_type\` (\`"passport" | "eid" | "mnc"\`), \`document_number\`, \`issuing_country\`, \`full_name\`, \`minimum_age\`, \`nationality\` — Ognef exposes only the minimum needed for each capability.
- \`allow_legacy_proofs: false\` — Identity Check is World ID 4.0-only.
- The verification row stores \`minimized_disclosure: ["age_over_18"]\` and a **written reason** the judge can read.
- Passport creation uses these attributes to derive \`jurisdictions\` and \`travel_scopes\`.

## Win condition
- Show the raw request payload on stage. There is no DOB in it.
`,
  },
  {
    slug: "world-mini-apps",
    title: "World · Mini Apps",
    summary: "Ognef Passport as a World Mini App.",
    body: `# World · AgentKit + Mini Apps

## AgentKit (Beta) — what actually ships
- Package \`@worldcoin/agentkit\`. Server-to-server only; no browser component.
- The primitive is **AgentBook**: register your agent wallet once (\`npx @worldcoin/agentkit-cli register <addr>\`), then Ognef's server can resolve any agent wallet → "backed by a verified human" via \`createAgentBookVerifier().lookupHuman(address)\`.
- Ognef exposes this as the \`agent.human_backing\` attribute on every agent entity — a green badge only appears if AgentBook confirms.
- The x402-integrated \`free\` / \`free-trial\` / \`discount\` modes ship too — Ognef's paid endpoints (\`/api/agent/*\`) use them.

## Not shipped by AgentKit (contrary to some blog posts)
- USD-denominated per-agent spend caps.
- Self-serve mandate issuance / revocation APIs.

Ognef fills that gap in **its own capability tokens on HTS** (see Hedera · HTS doc).

## Mini App
- Ognef Passport ships as a **World Mini App** in a follow-on release: same routes, wrapped with MiniKit navigation and share intents.
- Deep links: \`world://mini/ognef/passport/{passport_number}\`, \`world://mini/ognef/authorize/{capability_token_id}\`.
- The web app remains the B2B control plane. The Mini App is where an individual carries their agents around.
`,
  },
  {
    slug: "og-compute",
    title: "0G · Compute",
    summary: "Private inference with attested hashes.",
    body: `# 0G · Compute (verified)

## Packages (both renamed 2025 → 2026)
- \`@0gfoundation/0g-compute-ts-sdk\` (was \`@0glabs/0g-serving-broker\`, now deprecated).
- \`@0gfoundation/0g-storage-ts-sdk\` (was \`@0glabs/0g-ts-sdk\`).
- Node 22+. Requires \`ethers\`.

## Two paths, we chose Direct
| Path | Auth | Gives us provider address & TEE signature? |
|---|---|---|
| Router (\`pc.0g.ai\`) | API key \`sk-...\` | No — hidden |
| **Direct broker (Ognef)** | wallet-signed | **Yes** |

Direct is the only path that lets us cite the on-chain provider identity and TEE-attested response.

## What we actually verify
There is **no single \`modelHash\` field** in 0G. The verifiable primitives are:

- \`providerAddress\` + \`service.model\` from \`broker.inference.listService()\` — the on-chain "which model, whose service" record.
- \`composeVerification\` from \`broker.inference.verifyService(provider, './reports')\` — cryptographic hash of the TEE-deployed Docker image.
- \`processResponse(providerAddress, chatID)\` — verifies the TEE signature on the returned response.

Ognef combines them into a derived model reference:

\`\`\`
model_hash = keccak256(providerAddress + service.model + composeHash)
artifact_hash = sha256(json({providerAddress, model, messages, answer, chatID}))
\`\`\`

Both are stored on every \`sessions\` row.

## Env vars
- \`OG_PRIVATE_KEY\` — Ognef's ledger wallet.
- \`OG_RPC_URL\` — 0G RPC.
- Optional \`OG_PROVIDER_ADDRESS\` — pin a preferred provider.

## Fallback
Without OG creds, the same route marks \`simulated: true\`. Deterministic hashes are still computed so the receipt shape is preserved end-to-end. The demo never lies about which path ran.
`,
  },
  {
    slug: "og-storage",
    title: "0G · Storage & DA",
    summary: "Content-addressed evidence for later disputes.",
    body: `# 0G · Storage & DA

## The bet
Receipts have to outlive the app. The passport, the capability token, and the inference artifact all belong on **0G Storage**, addressed by hash.

## Implementation
- Package: \`@0gfoundation/0g-storage-ts-sdk\`.
- Passport JSON, capability-token metadata, and inference artifacts are uploaded to **0G Storage** with the artifact hash as the storage key.
- Ognef stores only the **root hash + gateway URL**. If Ognef disappears, the receipts don't.

## Win condition
- Judge deletes the row. Judge fetches the hash from 0G. Same bytes. Same signature.
`,
  },
  {
    slug: "hedera-hts",
    title: "Hedera · HTS Capability Tokens",
    summary: "Scoped, expiring, spend-capped mandates.",
    body: `# Hedera · HTS Capability Tokens

## The bet
"Give the agent your API key" is the wrong shape. The right shape is a **capability token**: scoped, expiring, spend-capped, network-allowlisted, replay-protected.

## Implementation
- Every mandate is minted as an **HTS fungible token** (\`hedera_token_id\`) via a small **Node signer service** — \`@hashgraph/sdk\` cannot run inside edge runtimes, so writes go through Node.
- Fields enforced **deterministically outside the model**:
  - \`scope\` — string prefix match
  - \`spend_cap_tinybar\` — hard ceiling
  - \`expires_at\` — hard deadline
  - \`allowlist_addresses\` — recipient allowlist
  - \`network_allowlist\` — chain allowlist (\`hedera-testnet\` only for now)
  - \`replay_nonce\` — one-shot
- Reads (balances, HCS messages, token state) run directly against \`https://testnet.mirrornode.hedera.com/api/v1/*\`.
- A user can **revoke** a capability from the Payments page.

## Env vars
- \`HEDERA_OPERATOR_ID\` (\`0.0.xxxxxx\`)
- \`HEDERA_OPERATOR_KEY\` (DER-encoded ED25519)
- \`HEDERA_NETWORK=testnet\`

## Win condition
- The judge tries to spend past the cap on stage. It fails **before** the LLM is even consulted.
`,
  },
  {
    slug: "hedera-x402",
    title: "Hedera · x402 & Agentic Commerce",
    summary: "402 Payment Required, settled on HBAR.",
    body: `# Hedera · x402 & Agentic Commerce

## What ships
- \`executeAgentPayment\` loads the capability token, enforces every guard (cap, expiry, allowlist, nonce), and records \`hedera_tx_id\` + a **HashScan URL** for one-click auditability.
- x402 challenge shape (matches \`coinbase/x402\` v1 spec):

\`\`\`json
{
  "x402Version": 1,
  "accepts": [{
    "scheme": "exact",
    "network": "hedera-testnet",
    "maxAmountRequired": "100000000",
    "payTo": "0.0.OPERATOR",
    "resource": "/api/agent/paid",
    "description": "Agent API call fee"
  }]
}
\`\`\`

Settlement proof: client submits \`X-PAYMENT: base64(json({transactionId}))\`; Ognef verifies against **Mirror Node** (\`GET /api/v1/transactions/{id}\`) before releasing the resource.

## Honest caveats
- \`hedera-testnet\` is **not** a natively listed x402 network in the current spec — Ognef presents this as "x402 pattern applied to Hedera via Mirror Node settlement verification", not spec compliance.
- The actual \`TransferTransaction\` runs inside the Node signer service (\`@hashgraph/sdk\` is Node-only). The browser never holds the operator key.

## Win condition
- Live HBAR tx during the demo. HashScan opens. Judge sees the memo.
- Judge tries to reuse the same \`replay_nonce\` → server returns \`402 Payment Required\` again.
`,
  },
];

export const DOC_SLUGS = DOCS.map(d => d.slug);

export const listDocs = (): readonly Doc[] => DOCS;

export const getDoc = (slug: string): Doc | undefined => DOCS.find(d => d.slug === slug);
