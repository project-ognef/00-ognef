# Ognef — the Trust Atlas and Authority Control Plane

**Ognef gives every human, agent, robot and device on your network a passport, a scope and a receipt — so nothing
acts on your behalf without your permission, and nothing acts without leaving evidence.**

---

## The problem, in one scene

It is 21:40. A delivery robot is at the lobby door of your building and it wants out. Something calls your bank's
agent API with your name attached. A voice on the intercom sounds like your building manager. A new device just
appeared on your Wi-Fi advertising `mcp/1.0` on port 8931.

Four events. For each one you have exactly one question — *is this allowed?* — and today you have no way to answer
it. You can see that the device is there. You cannot tell whether anyone verified it, and you certainly cannot tell
whether anyone authorized it. The three questions get collapsed into one, and the collapse is where the loss
happens: a thing that is *visible* gets treated as *known*, and a thing that is *known* gets treated as
*permitted*.

## What Ognef is

A control room for the authority graph of everything acting around you. Ognef holds one model — the Authority and
Provenance Graph, shown to users as the **Trust Atlas** — where every node is a human, agent, robot, device, sensor,
organization, network or service, and every edge is a relationship someone can be held to.

Three surfaces make it concrete: a network sweep that turns what is *visible* into named nodes, verification flows
that turn a node into a *verified* one without oversharing, and a mandate ledger that turns a verified node into an
*authorized* one for a narrow scope, a hard budget and a fixed deadline.

## observed -> verified -> authorized

These are three separate axes, not a ladder that advances on its own.

| State | What it means | What it permits |
| --- | --- | --- |
| `observed` | Something is on the network and has a name we made up for it | Nothing. Visibility is not knowledge. |
| `verified` | Identity was challenged and evidence was recorded | Nothing. Verification is not authority. |
| `authorized` | Acting inside a current, unrevoked mandate | Exactly the mandate's scope, cap and deadline. |
| `revoked` | Authority withdrawn | Nothing, regardless of prior position. |

Why the separation matters, concretely:

- A verified human with no mandate cannot spend. Passing an Orb check does not move money.
- An authorized agent whose mandate expired cannot spend, even though its identity is unchanged and still valid.
- A revoked node stays verified. Revocation removes capability, not history — the evidence of who it was survives,
  which is exactly what an investigation needs afterwards.

The invariant every surface preserves, stated once and enforced everywhere:

> No voice utterance, model output, network message, credential, or payment request is authority by itself.

Authority is only ever a mandate: scoped, capped, allowlisted, expiring, revocable, and checked by deterministic
code that no model can reach into. See [`docs/architecture.md`](docs/architecture.md).

## Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser — Next.js 16 / React 19 control room"]
        SCAN["/scan<br/>discovery sweep"]
        VERIFY["/verify<br/>World identity flows"]
        PASS["/passports<br/>robot travel documents"]
        SESS["/sessions<br/>attested inference"]
        PAY["/payments<br/>mandates and settlement"]
        ATLAS["/atlas<br/>Trust Atlas graph"]
        PROJ[["projectionStore<br/>rebuildable read model"]]
    end

    subgraph Server["Route handlers — runtime = nodejs"]
        RTOPIC["/api/hedera/topic"]
        REVENT["/api/hedera/event<br/>/api/hedera/events"]
        RMAND["/api/hedera/mandate"]
        RPASS["/api/hedera/passport"]
        RPAY["/api/hedera/pay"]
        RHEALTH["/api/hedera/health"]
        RWORLD["/api/world/rp-context<br/>/api/world/verify<br/>/api/world/selfie-check<br/>/api/world/identity-check"]
        ROG["/api/og/infer<br/>/api/og/models<br/>/api/og/health"]
        LADDER{{"authorizePayment<br/>six ordered rules"}}
    end

    subgraph Services["Server-only services"]
        HCS["services/hedera/hcs"]
        HTS["services/hedera/hts"]
        XFER["services/hedera/transfer"]
        MIRROR["services/hedera/mirror"]
        CLIENT["services/hedera/client<br/>ECDSA operator guard"]
        WFLOW["services/world/flow<br/>verify, replay guard, anchor"]
        OGINF["services/og/inference<br/>attestation gate, evidence"]
    end

    subgraph Chains["Networks"]
        TOPIC[("HCS topic 0.0.9766564<br/>append-only event log")]
        TOKENS[("HTS — mandate 0.0.9766582<br/>plus passport NFTs")]
        HBAR[("HBAR settlement<br/>Hedera testnet")]
        MN[("Mirror Node REST")]
    end

    WORLD["World — human root of trust<br/>RP rp_3073fba6fe45ad5e"]
    OG["0G Private Computer<br/>TeeML / Intel TDX"]
    AX["packages/foundry<br/>OgnefMandateCron (HSS 0x16b)<br/>OgnefMandateReceiver (Axelar GMP)"]

    SCAN --> PROJ
    VERIFY --> PROJ
    PASS --> PROJ
    SESS --> PROJ
    PAY --> PROJ
    PROJ --> ATLAS

    PAY --> RPAY
    PASS --> RPASS
    VERIFY --> RWORLD
    SESS --> ROG

    RPAY --> LADDER
    LADDER --> XFER
    RPAY --> MIRROR
    RMAND --> HTS
    RPASS --> HTS
    REVENT --> HCS
    RTOPIC --> HCS
    RHEALTH --> CLIENT
    RWORLD --> WFLOW
    ROG --> OGINF

    HCS --> TOPIC
    HTS --> TOKENS
    XFER --> HBAR
    MIRROR --> MN
    TOPIC -.replay rebuilds.-> PROJ

    WFLOW --> WORLD
    WFLOW -->|identity.verified| HCS
    OGINF --> OG
    OGINF -->|session.completed| HCS
    TOPIC -.not deployed.-> AX
```

Solid arrows are code paths that exist in this repository and have been executed against a real network. The dotted
arrow to the Foundry contracts is the one boundary that has **not been broadcast**: `OgnefMandateCron` and
`OgnefMandateReceiver` are implemented and covered by 33 `forge test` cases against mocked HSS and Axelar gateways,
but nothing has been deployed to Hedera testnet or Base Sepolia, so there is no contract address and no Axelarscan
GMP evidence to cite. See [`docs/tracks.md`](docs/tracks.md), which states real versus not-yet-wired line by line
for every integration in this diagram.

The load-bearing shape: **HCS is the log, the graph is a projection.** Events are appended to the Hedera Consensus
Service topic; the Trust Atlas is derived from them and can be rebuilt from them. Losing the projection loses a
view, never an authorization.

## Verified on-chain artifacts

Everything in this table was executed against Hedera testnet and is publicly inspectable.

| Artifact | Identifier | Link |
| --- | --- | --- |
| Operator account (ECDSA secp256k1) | `0.0.9723898` | https://hashscan.io/testnet/account/0.0.9723898 |
| Event log topic (HCS) | `0.0.9766564` | https://hashscan.io/testnet/topic/0.0.9766564 |
| Mandate token (HTS, finite supply 100,000,000 = 1 HBAR cap) | `0.0.9766582` | https://hashscan.io/testnet/token/0.0.9766582 |
| Real HBAR settlement, `CRYPTOTRANSFER` / `SUCCESS` | `0.0.9723898@1785062364.453775537` | https://hashscan.io/testnet/transaction/0.0.9723898-1785062364-453775537 |

The topic contains three real messages: `#1 entity.verified`, `#2 mandate.issued`, `#3 payment.settled`. The
settlement moved 1,000,000 tinybar to `0.0.98` for a fee of 142,795 tinybar, and was confirmed through Mirror Node,
not only through a client-side receipt.

0G Chain Galileo (chainId 16602) wallet `0xf61585d10622b799fd05f8a9bab50211b563cea6` holds 0.6 0G, funded by faucet
tx `0x91fc9d52f3d4f01b67953aa73fa28cdfa7299962d79ee0ea998d65433a7ce9d8`.

World app `app_3a24eced9e26156f375e12c2b9b2a7a5` with World ID 4.0 managed relying party `rp_3073fba6fe45ad5e`;
production and staging both report `registered` on-chain against signer `0xE45624803294dD58cD2E062d7D73B7224c905D96`.

## Quickstart

Requires Node >= 20.18.3 (the container image uses Node 22 LTS) and Yarn 4.

```bash
yarn install
# create packages/nextjs/.env.local and fill in the variables from the table below
yarn start                                   # http://localhost:3000
```

The app runs with an empty `.env.local`. Every Hedera route handler checks `hederaConfigured()` first and returns
`{ configured: false, simulated: true }` with a plain-language message rather than crashing or pretending. Nothing
in the UI shows an unmarked simulated result.

Verify the chain wiring without opening a page:

```bash
curl -s localhost:3000/api/hedera/health | jq   # operator id, balance, topic, HashScan URLs
curl -s localhost:3000/api/hedera/events | jq   # the real HCS log, read back through Mirror Node
curl -s localhost:3000/api/world/health  | jq   # RP registration read from World, not asserted from config
curl -s localhost:3000/api/og/health     | jq   # attested-model readiness; spends no inference credits
```

Other useful commands:

```bash
yarn next:lint          # eslint (clean at --max-warnings=0; the script itself fails only on errors)
yarn next:check-types   # tsc --noEmit
yarn next:build         # production build, emits .next/standalone
yarn foundry:test       # forge test — the cross-chain cron and receiver suites
```

Deployment is Azure Container Apps via Terraform in the sibling `00-ognef-iac` repository (ACR with the admin
account disabled, Key Vault with RBAC, a user-assigned managed identity, Log Analytics). The container image is
built from `Dockerfile` at this repository root — the build context must be the repository root, because Yarn 4
needs the workspace manifests to resolve.

## Environment variables

All secrets live in `packages/nextjs/.env.local`, which is gitignored, or in Azure Key Vault. None are committed,
and none are passed as Docker build arguments — build args are readable from image history.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `HEDERA_NETWORK` | server | `testnet` (default), `mainnet` or `previewnet`. Selects the Mirror Node and HashScan bases. |
| `HEDERA_OPERATOR_ID` | server | Operator account in `0.0.x` form. Payer for every write. |
| `HEDERA_OPERATOR_KEY` | server | **Secret.** ECDSA secp256k1 private key. Parsed only with `fromStringECDSA`. |
| `HEDERA_OPERATOR_KEY_TYPE` | server | Records the key type so a mis-set key is diagnosable. |
| `HEDERA_OPERATOR_EVM_ADDRESS` | server | The operator's EVM alias, for the Axelar and HSS path. |
| `HEDERA_HCS_TOPIC_ID` | server | The event log topic. If unset, `ensureTopic()` creates a new one — persist it, or every cold start writes to a fresh, empty log. |
| `WORLD_APP_ID`, `NEXT_PUBLIC_WORLD_APP_ID` | server, client | World app identifier. |
| `WORLD_RP_ID` | server | Managed relying-party id for World ID 4.0. |
| `WORLD_RP_SIGNING_KEY` | server | **Secret.** Signs the `rp_context` handed to the widget. |
| `WORLD_RP_SIGNER_ADDRESS` | server | The on-chain signer registered for the RP; used to read registration status. |
| `WORLD_API_KEY` | server | **Secret.** Developer-portal API key for the beta surfaces. |
| `WORLD_TEAM_ID` | server | Team scope for portal calls. |
| `WORLD_RP_VERIFY_ENDPOINT`, `WORLD_RP_STATUS_ENDPOINT` | server | Proof verification and RP status endpoints. |
| `NEXT_PUBLIC_WORLD_ACTION_VERIFY_HUMAN` | client | Action string for proof of personhood. |
| `NEXT_PUBLIC_WORLD_ACTION_AUTHORIZE_AGENT` | client | Action string bound to mandate issuance. |
| `NEXT_PUBLIC_WORLD_ACTION_FRESH_PRESENCE` | client | Action string for the Selfie Check presence gate. |
| `NEXT_PUBLIC_WORLD_ACTION_IDENTITY_ATTRIBUTE` | client | Action string for a single Identity Check attribute. |
| `WORLD_SIMULATOR_URL` | server | https://simulator.orb.engineer/ — user testing without an Orb. |
| `WORLD_IDENTITY_ATTESTATION_TEST_SITE` | server | The beta test site used for the Identity Check walkthrough. |
| `OG_PC_BASE_URL` | server | 0G Private Computer gateway, `https://router-api.0g.ai/v1`. |
| `OG_PC_API_KEY` | server | **Secret.** Gateway key. The account currently holds no inference credits. |
| `OG_MODEL_REF` | server | Attested model reference, `0gm-1.0-35b-a3b`. |
| `OG_RPC_URL`, `OG_CHAIN_ID` | server | 0G Chain Galileo RPC and chainId `16602`. |
| `OG_INDEXER_URL` | server | 0G indexer endpoint. |
| `OG_PRIVATE_KEY` | server | **Secret.** 0G Chain wallet key. |
| `OG_WALLET_ADDRESS` | server | Public address of that wallet. |
| `NEXT_PUBLIC_ALCHEMY_API_KEY` | client | Scaffold-ETH default; public by construction. |
| `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` | client | Scaffold-ETH default; public by construction. |

## Where each sponsor SDK is used

Exact paths, so the integration is one click away.

| Sponsor | What it does here | File |
| --- | --- | --- |
| Hedera (`@hiero-ledger/sdk`) | Operator client, plus the ECDSA guard that catches a key silently parsed as ED25519 | `packages/nextjs/services/hedera/client.ts` |
| Hedera HCS | `ensureTopic`, `appendEvent`, `readEvents` — the append-only event log and its Mirror Node read-back | `packages/nextjs/services/hedera/hcs.ts` |
| Hedera HTS | `issueMandateToken` (fungible, supply *is* the spend cap), `issuePassportToken` (1-of-1 NFT) | `packages/nextjs/services/hedera/hts.ts` |
| Hedera transfer | `sendHbar` — the only code in the repository that moves value | `packages/nextjs/services/hedera/transfer.ts` |
| Hedera Mirror Node | `fetchToken`, `fetchAccountBalanceTinybar` — ledger state used to overrule client claims | `packages/nextjs/services/hedera/mirror.ts` |
| Hedera explorer | SDK `@`-form to HashScan `-`-form transaction id conversion | `packages/nextjs/services/hedera/hashscan.ts` |
| Hedera settlement route | Ladder, on-chain supply cross-check, transfer, HCS anchor | `packages/nextjs/app/api/hedera/pay/route.ts` |
| Hedera mandate route | Mint the mandate token, anchor `mandate.issued` | `packages/nextjs/app/api/hedera/mandate/route.ts` |
| Hedera passport route | Mint the passport NFT | `packages/nextjs/app/api/hedera/passport/route.ts` |
| Hedera event routes | Append one event; read the log back | `packages/nextjs/app/api/hedera/event/route.ts`, `packages/nextjs/app/api/hedera/events/route.ts` |
| Hedera health route | Live operator balance, topic and HashScan URLs | `packages/nextjs/app/api/hedera/health/route.ts` |
| World (`@worldcoin/idkit/signing`) | Mints the signed `rp_context` a World ID 4.0 proof request needs; the RP signing key never leaves the server | `packages/nextjs/services/world/rpContext.ts`, `packages/nextjs/app/api/world/rp-context/route.ts` |
| World — proof verification | `POST https://developer.world.org/api/v4/verify/{rp_id}`, plus RP on-chain registration status | `packages/nextjs/services/world/verify.ts` |
| World — check pipeline | Verify, refuse a replayed nullifier, anchor to HCS, return a projection-ready draft | `packages/nextjs/services/world/flow.ts` |
| World — replay defence | Nullifier is scoped to (identity, action); a valid proof is still refused on replay | `packages/nextjs/services/world/nullifiers.ts` |
| World — minimum disclosure | Predicate vocabulary, mandatory written reason, IDKit `IdentityAttribute` mapping | `packages/nextjs/services/world/attributes.ts` |
| World — routes | Personhood, fresh presence, one identity attribute, health | `packages/nextjs/app/api/world/verify/route.ts`, `selfie-check/route.ts`, `identity-check/route.ts`, `health/route.ts` |
| World — flows and disclosure copy | Per-flow "what is disclosed / what is withheld / why" | `packages/nextjs/app/verify/_components/WorldIdFlow.tsx`, `SelfieCheckFlow.tsx`, `IdentityCheckFlow.tsx`, `DisclosureNotice.tsx` |
| 0G Private Computer | The real gateway call, `private` trust mode with fallbacks disallowed | `packages/nextjs/services/og/inference.ts` |
| 0G — attestation evidence | `tee_verified` discovery, rate-limit headers, request id | `packages/nextjs/services/og/gatewayEvidence.ts` |
| 0G — content addressing | `modelHash`, `artifactHash` and the published preimage | `packages/nextjs/services/og/hashes.ts` |
| 0G — routes | Attested inference with HCS anchoring, model catalogue, credit-free health probe | `packages/nextjs/app/api/og/infer/route.ts`, `models/route.ts`, `health/route.ts` |
| Hedera HSS (HIP-1215) — **not deployed** | Contract-scheduled `tick()`, every schedule gated on `hasScheduleCapacity` with exponential backoff | `packages/foundry/contracts/OgnefMandateCron.sol`, `contracts/interfaces/IHederaScheduleService.sol` |
| Axelar GMP — **not deployed** | Heartbeat relayed `hedera -> base-sepolia`; the receiver trusts `validateContractCall`, not `msg.sender` | `packages/foundry/contracts/OgnefMandateReceiver.sol`, `contracts/abstract/AxelarExecutable.sol` |
| Deployment rehearsal | Constructor-argument proof and the real deploy order; contains no `vm.startBroadcast` by design | `packages/foundry/script/DeployOgnefCron.s.sol` |
| Authority engine (no SDK) | The six ordered rules; the only code that may allow a payment | `packages/nextjs/app/payments/_lib/authorizePayment.ts` |
| Domain model | Entities, edges, mandates, passports, verifications, trust semantics | `packages/nextjs/types/ognef.ts` |
| Projection | The rebuildable read model behind the Trust Atlas | `packages/nextjs/services/ognef/projectionStore.ts` |

Track-by-track qualification, and an explicit real / not-yet-wired status for every line above, is in
[`docs/tracks.md`](docs/tracks.md).

## Documentation

| Document | What is in it |
| --- | --- |
| [`docs/architecture.md`](docs/architecture.md) | Layering, the projection model, the trust invariant, the denial engine |
| [`docs/tracks.md`](docs/tracks.md) | One section per target track, with evidence links and honest status |
| [`docs/demo-script.md`](docs/demo-script.md) | The three-minute run of show, with a network-failure fallback |
| [`docs/security.md`](docs/security.md) | Zero-trust posture, credential rotation, untrusted-content handling |
| [`docs/world-selfie-check-feedback.md`](docs/world-selfie-check-feedback.md) | Selfie Check Beta feedback, developer and user |
| [`docs/world-identity-check-feedback.md`](docs/world-identity-check-feedback.md) | Identity Check Beta feedback, developer and user |

## Stack

Next.js 16 and React 19 on scaffold-eth-2, TypeScript in strict mode, Tailwind v4 with daisyUI, Zustand for the
projection, `@hiero-ledger/sdk` for Hedera, `@worldcoin/idkit` for World. Deployment: a Docker image pushed to
Azure Container Registry and run on Azure Container Apps, provisioned by Terraform in `00-ognef-iac`.
