# Tracks

Eight target tracks across three sponsors. Each section states the qualification bar, what Ognef ships against it,
the exact files a judge should open, and the evidence links. Status is stated per line, in three levels:

- **Live** — executed against a real network, with a citable identifier.
- **Wired** — the code path exists end to end and returns real results or a real, named failure; not yet exercised
  from every UI surface.
- **Not built** — researched and specified, no implementation in this repository. Never claimed as more.

A note on scope: the **No Solidity Allowed** track was deliberately dropped. The Axelar and HIP-1215 automation work
described in section 8 needs Solidity, and holding both positions at once would be dishonest. Ognef does not claim
that track.

---

## Shared evidence

| Artifact | Identifier | Link |
| --- | --- | --- |
| Hedera operator (ECDSA secp256k1, 1000 HBAR) | `0.0.9723898` | https://hashscan.io/testnet/account/0.0.9723898 |
| HCS event log topic | `0.0.9766564` | https://hashscan.io/testnet/topic/0.0.9766564 |
| HTS mandate token, finite supply 100,000,000 | `0.0.9766582` | https://hashscan.io/testnet/token/0.0.9766582 |
| HBAR settlement, `CRYPTOTRANSFER` / `SUCCESS` | `0.0.9723898@1785062364.453775537` | https://hashscan.io/testnet/transaction/0.0.9723898-1785062364-453775537 |
| 0G Chain Galileo faucet funding | `0x91fc9d52f3d4f01b67953aa73fa28cdfa7299962d79ee0ea998d65433a7ce9d8` | chainId 16602, wallet `0xf61585d10622b799fd05f8a9bab50211b563cea6`, 0.6 0G |

Topic `0.0.9766564` carries three real messages: `#1 entity.verified`, `#2 mandate.issued`, `#3 payment.settled`.
The settlement moved 1,000,000 tinybar to `0.0.98` for a fee of 142,795 tinybar and was confirmed through Mirror
Node, not only through a client receipt.

---

## 1. World — AgentKit New Use Cases

**Bar.** Show a use case for agents that only works because a verified human stands behind the agent — not a chatbot
with a wallet.

**What we ship.** Ognef's whole thesis is the AgentKit thesis taken literally: *we do not verify agents, we verify
the human behind the agent, and then hand the agent a narrow, revocable, spend-capped mandate.* The agent's own
identity is never the authorization. World provides the human root of trust; Hedera provides the mandate and the
receipt.

The concrete use case is the one in the README's opening scene: an agent proposes a payment, a robot asks to leave
the building, and neither of them can act until a verified human's mandate says so — with the mandate's cap being a
ledger fact, not a config value.

Four World actions are provisioned and each maps to a different decision point:

| Action | Where in the model | Why it is separate |
| --- | --- | --- |
| `verify-human` | Root node moves `observed -> verified` | Personhood, once |
| `authorize-agent` | Mandate issuance | Authority is a distinct act from identity |
| `fresh-presence` | Immediately before a physical action | A 90-day credential is not evidence of presence now |
| `identity-attribute` | Passport jurisdiction and scope derivation | One attribute, one reason |

The `authorize-agent` action is the one that matters most for this track. The human proves personhood, and *that
proof* is what mints the agent's mandate — the agent never holds standalone authority, only a delegation whose root
is a live human proof. A generic login cannot express that, which is why we do not ship one.

**Files.**

| Path | What is in it |
| --- | --- |
| `packages/nextjs/services/world/config.ts` | The only reader of World env vars; the four registered actions; the WAF User-Agent |
| `packages/nextjs/services/world/rpContext.ts` | Signs the `rp_context` with `signRequest` from `@worldcoin/idkit/signing`; the key stays server-side |
| `packages/nextjs/services/world/verify.ts` | `POST https://developer.world.org/api/v4/verify/{rp_id}`; RP registration status read-back |
| `packages/nextjs/services/world/flow.ts` | The pipeline: verify, replay check, anchor, return an evidence draft |
| `packages/nextjs/services/world/nullifiers.ts` | Replay defence, scoped to (identity, action) |
| `packages/nextjs/services/world/anchor.ts` | Anchors `identity.verified` to the HCS topic |
| `packages/nextjs/app/api/world/verify/route.ts` | `verify-human` and `authorize-agent` |
| `packages/nextjs/app/api/world/rp-context/route.ts` | Mints the signed proof request for the browser |
| `packages/nextjs/app/api/world/_lib/respondOutcome.ts` | Outcome to HTTP: replay is 409, not 400 |
| `packages/nextjs/app/payments/_lib/authorizePayment.ts` | The mandate the verified human hands the agent |
| `packages/nextjs/types/ognef.ts` | `Entity`, `Verification`, `CapabilityToken`, and the trust semantics |

**Evidence.** World app `app_3a24eced9e26156f375e12c2b9b2a7a5`; World ID 4.0 managed relying party
`rp_3073fba6fe45ad5e`, production **and** staging both reporting `registered` on-chain against signer
`0xE45624803294dD58cD2E062d7D73B7224c905D96`. `/api/world/health` reads that registration from the RP status
endpoint rather than asserting it from config, so a deployment that only *believes* it is registered shows up as
unregistered there instead of failing later at proof time.

**Status.**

- RP provisioning and on-chain registration: **live**, done through the World MCP server in a single call.
- `rp_context` signing, v4 proof verification, nullifier replay refusal, HCS anchoring of `identity.verified`:
  **wired**, server-side, with `@worldcoin/idkit@^4.2.1` installed.
- Honest degradation is explicit: when World is unconfigured, or when no proof envelope arrives from the World App,
  `runWorldCheck` returns `status: "simulated"` **plus the exact request it would have sent**, and never a
  verification. A replayed nullifier is refused with HTTP 409 even though the proof itself verified.
- The `/verify` page's client seam (`app/verify/_components/worldClient.ts`) now posts to `/api/world/<route>` for
  all three checks, so the evidence a flow writes is whatever the server returned — including `simulated: true`,
  which rides into the projection unchanged. No verification draft is fabricated in the browser any more. The agent
  mandate that `authorize-agent` produces is still a client-side projection record with `hederaTokenId: null` — it
  is only created when the server returned `verified: true`, and a simulated run explicitly mints nothing.
- AgentBook lookup of "is this agent wallet backed by a verified human": **not built.**

---

## 2. World — Selfie Check Beta

**Bar.** Use the beta, and submit written developer and user feedback. The feedback is a hard requirement, not a
bonus.

**What we ship.** Selfie Check is used as a *fresh-presence gate on physical action*, which is the one thing a
long-lived credential cannot supply. The distinction Ognef draws, and displays: a World ID face credential says a
person enrolled at some point in the last 90 days; a fresh Selfie Check says a person is here **now**. Only the
second one may release a robot through a door.

What is disclosed and withheld is written on the surface, not buried in a policy page:

- discloses: a fresh-presence signal, valid for ten minutes;
- withholds: the captured image, any stored face template, and every identity attribute.

The ten-minute expiry is a real field on the evidence record (`expiresAt`), not decoration — the presence signal
ages out and stops satisfying the gate. The route also **refuses a check that does not name the physical action it
is gating** (`purpose_required`), because a presence check with no stated purpose is theatre.

**Files.**

| Path | What is in it |
| --- | --- |
| `packages/nextjs/app/api/world/selfie-check/route.ts` | The ten-minute presence TTL, the mandatory purpose, the written reason |
| `packages/nextjs/services/world/flow.ts` | Verify, replay refusal, HCS anchor, evidence draft |
| `packages/nextjs/app/verify/_components/SelfieCheckFlow.tsx` | The flow as a user sees it |
| `packages/nextjs/app/verify/_components/DisclosureNotice.tsx` | The discloses / withholds / why block |

**Feedback artifact (required):** [`docs/world-selfie-check-feedback.md`](world-selfie-check-feedback.md).

**Status.** Route, presence TTL, purpose requirement, replay defence and HCS anchoring: **wired**. A completed live
Selfie Check proof: **not confirmed** — the credential is beta-gated, and when no proof envelope arrives the route
returns `simulated: true` with the exact request shape it would have sent, never a verification. Written developer
and user feedback: **delivered**, see the linked file.

---

## 3. World — Identity Check Beta Test

**Bar.** Test the beta and submit written developer and user feedback.

**What we ship.** Minimum disclosure as a product requirement rather than a slogan. Four attributes are exposed,
each with an explicit statement of what one boolean or country code reveals and what it deliberately does not:

Every attribute is a **predicate**, answered yes or no. We never receive a value we could store:

| Attribute | IDKit `IdentityAttribute` | Discloses | Withholds |
| --- | --- | --- | --- |
| `age_over_18` | `{ type: "minimum_age", value: 18 }` | One boolean | Date of birth, exact age, document number, name, photo |
| `age_over_21` | `{ type: "minimum_age", value: 21 }` | One boolean | Same |
| `nationality` | `{ type: "nationality", value: <ISO alpha-3> }` | One boolean — holds the nationality we named | Passport number, name, DOB, address, document scan, **any other nationality** |
| `residency` | `{ type: "issuing_country", value: <ISO alpha-3> }` | One boolean — the document was issued by the country we named | Street address, postcode, name, DOB, document number, document scan |

Three refusals enforce minimum disclosure at the route rather than trusting the caller:

- more than one attribute per check -> `invalid_attribute`;
- a written reason shorter than ten characters -> `reason_required` ("because we can" is not a reason);
- a country-scoped predicate with no country to test against -> `country_required`.

`Verification.minimizedDisclosure` and `Verification.disclosureReason` are required fields in the domain model. A
verification that cannot state what it asked for and why does not fit the type cleanly — that is the point.
`disclosureSentence()` produces the one sentence the UI must be able to say back to the subject in their own words.
Passport issuance consumes the attribute to derive `jurisdictions` and `travelScopes`, so it has a concrete
downstream use rather than being collected "just in case".

**Files.**

| Path | What is in it |
| --- | --- |
| `packages/nextjs/services/world/attributes.ts` | The predicate vocabulary, the IDKit mapping, the disclosure sentence |
| `packages/nextjs/app/api/world/identity-check/route.ts` | One attribute, one written reason, three refusals |
| `packages/nextjs/app/verify/_components/IdentityCheckFlow.tsx` | Attribute picker and reason capture |
| `packages/nextjs/app/verify/_components/VerificationHistory.tsx` | The evidence log, showing disclosure per row |
| `packages/nextjs/app/passports/_components/IssuePassportForm.tsx` | Where the attribute turns into a travel scope |

**Feedback artifact (required):** [`docs/world-identity-check-feedback.md`](world-identity-check-feedback.md).

**Status.** Predicate model, enforced single-attribute and mandatory-reason refusals, replay defence and HCS
anchoring: **wired**. A completed live Identity Check proof: **not confirmed** — the credential is beta-gated, and
with no proof envelope the route returns `simulated: true` with the request it would have sent, never a
verification. Written developer and user feedback: **delivered**.

---

## 4. 0G — Best AI Product

**Bar.** A product where the AI is the point, and where 0G is doing something a generic API key could not.

**What we ship.** Attested inference where the *output is never authority* — only the hashes are. Ognef records each
run as a `Session` with a model hash and an artifact hash computed over the exact model reference, prompt and
output, so a later dispute argues from digests rather than from screenshots.

The gateway is called in `private` trust mode with provider fallbacks explicitly disallowed. That combination is
what makes the attestation claim mean anything: without it the router may silently serve an unattested provider and
the TEE evidence would be fiction. A model that is not in the catalogue, or that reports no attestation, is
**refused** — `model_not_attested`, HTTP 409 — rather than served under a "verified inference" banner it has not
earned.

`tee_verified` is located by a bounded deep search over the response body and reported as `"unknown"` when genuinely
absent — never as `false`, never as a quiet `true`. An absent attestation is a gap in the record, not a negative
result, and the path where it was found is returned so the claim is auditable.

Successful runs anchor their **artifact hash** to HCS as `session.completed`. The transcript never leaves the
process; only the digest is anchored.

**Files.**

| Path | What is in it |
| --- | --- |
| `packages/nextjs/services/og/config.ts` | The only reader of `OG_*`; gateway headers, trust mode, chain constants |
| `packages/nextjs/services/og/inference.ts` | The real Private Computer call; no fallback model, no stand-in |
| `packages/nextjs/services/og/gatewayEvidence.ts` | `tee_verified` discovery, rate-limit headers, request id |
| `packages/nextjs/services/og/hashes.ts` | `modelHash = sha256("0g://" + modelRef)`, `artifactHash = sha256(json({model, prompt, output}))`, plus the exact preimage |
| `packages/nextjs/services/og/models.ts` | Catalogue fetch and the attestation predicate |
| `packages/nextjs/app/api/og/infer/route.ts` | Attestation gate, inference, evidence, HCS anchor |
| `packages/nextjs/app/api/og/health/route.ts` | Readiness without spending credits |
| `packages/nextjs/app/api/og/models/route.ts` | The catalogue and which models are attested |
| `packages/nextjs/app/sessions/page.tsx` | The session surface and its hash display |
| `packages/nextjs/app/sessions/_components/ogClient.ts` | Client access to the routes; only `import type` crosses over, so `node:crypto` and the Hedera SDK stay server-side |
| `packages/nextjs/app/sessions/_components/SessionEvidence.tsx`, `AttestationBadge.tsx`, `CreditsBanner.tsx` | Evidence, attestation state and the 402 credits state rendered as themselves |

**Evidence.** Gateway `https://router-api.0g.ai/v1`; attested model `0gm-1.0-35b-a3b` (TeeML, Intel TDX, dstack).

**Honest limitation, stated plainly.** The 0G account has **no inference credits**. A live call to the gateway
returns HTTP 402 `insufficient_balance`. This is not smoothed over anywhere: `insufficient_balance` is a first-class
outcome in `services/og/inference.ts`, the route maps it to a real HTTP 402, the response carries `simulated: true`
and `state: "failed"`, and a `topUpUrl` points at where an operator resolves it. The evidence block — model hash,
artifact preimage hash, request id, rate-limit headers, duration — is still computed on the failure path, because a
refused run should still pin which model was asked and what it was asked.

**Status.** Gateway client, attestation gate, evidence extraction, content addressing, HCS anchoring: **wired and
exercised**, including the 402 path against the real gateway. A completed attested generation: **blocked on
credits**, not on code.

---

## 5. 0G — Best Infrastructure and Tooling

**Bar.** Something another builder could pick up and use; infrastructure quality, not a demo script.

**What we ship.** The 0G integration is built as a reusable adapter, not as page-level glue:

- **One config module** owns every `OG_*` variable and never throws at import time, so an unconfigured deployment
  still renders and says so.
- **Evidence extraction is separated from the call.** `gatewayEvidence.ts` can be tested against a recorded response
  body with no network involved.
- **The undocumented parts are treated as undocumented.** `tee_verified` has no confirmed JSON path, so it is found
  defensively rather than assumed; rate-limit headers are read individually and default to `null`, so a header the
  gateway stops sending degrades one field instead of the whole evidence block.
- **A health probe that costs nothing.** `/api/og/health` reports readiness, the resolved model, whether it is
  attested, and the chain coordinates — without calling `/chat/completions`. A health probe that burns credits is a
  health probe nobody runs.
- **Failure taxonomy instead of one error.** `not_configured`, `unauthorized`, `insufficient_balance`,
  `model_not_attested`, `catalogue_unreachable`, `http_error` — each mapped to a real HTTP status, so a caller can
  branch on the cause.
- **Reproducible digests with a published preimage.** `artifactPreimage()` returns the exact byte string to
  re-serialise, with key order fixed and documented, so a third party can independently reproduce a hash.

The Hedera side is built to the same standard and is described in section 6.

**Files.** All of `packages/nextjs/services/og/*` and `packages/nextjs/app/api/og/*`, plus
`packages/nextjs/app/api/_lib/respond.ts` for the shared envelope.

**Status.** **Wired.** The 402 limitation in section 4 applies here too and is the same one.

---

## 6. Hedera — AI and Agentic Payments

**Bar.** An agent that actually pays on Hedera, with controls a person can defend.

**What we ship.** The six-rule ordered denial engine, evaluated twice, plus a chain-grounded seventh check the
client cannot fake.

| # | Rule id | Fails when |
| --- | --- | --- |
| 1 | `mandate_exists` | No capability token supplied |
| 2 | `mandate_not_revoked` | `revokedAt` is set |
| 3 | `mandate_not_expired` | `expiresAt` is past |
| 4 | `within_spend_cap` | `spentTinybar + amountTinybar > spendCapTinybar` |
| 5 | `recipient_allowlisted` | An allowlist exists and the recipient is not on it |
| 6 | `network_allowlisted` | `hedera-testnet` is not in the mandate's network allowlist |

The first failure is the denial and is returned by name; later rules report `skipped`, never `passed`. The client
runs the ladder to decide what to render; the server runs the same ladder to decide what is permitted.

Then the ledger gets a say. When the mandate carries an HTS token id, the token is re-read from Mirror Node and a
claimed spend cap larger than the token's on-chain `total_supply` is rejected with **`spend_cap_exceeds_supply`**.
A client that inflates its own budget is caught by chain state rather than by trust. A missing or deleted token is
rejected too, by name.

Only after all of that does `sendHbar` run — the narrowest surface in the codebase, making no policy decisions at
all. The settled payment is anchored to HCS as `payment.settled`, best-effort: if the anchor fails, the transfer is
still returned, because swallowing a settled transaction id would be worse than a gap in the log.

**Files.**

| Path | What is in it |
| --- | --- |
| `packages/nextjs/app/payments/_lib/authorizePayment.ts` | The six rules, pure, `now` injected |
| `packages/nextjs/app/api/hedera/pay/route.ts` | Server-side ladder, supply cross-check, transfer, anchor |
| `packages/nextjs/services/hedera/transfer.ts` | `sendHbar` and nothing else |
| `packages/nextjs/services/hedera/mirror.ts` | The ledger read that overrules the client |
| `packages/nextjs/app/payments/_components/AuthorizationDecision.tsx` | The ladder rendered rung by rung |
| `packages/nextjs/app/payments/page.tsx` | Mandate list, settlement form, history |

**Evidence.** Settlement `0.0.9723898@1785062364.453775537` —
https://hashscan.io/testnet/transaction/0.0.9723898-1785062364-453775537 — 1,000,000 tinybar to `0.0.98`, fee
142,795 tinybar, Mirror-Node verified `CRYPTOTRANSFER` / `SUCCESS`. Anchored as message `#3 payment.settled` on
topic `0.0.9766564`.

Denials proven live by name: `mandate_not_expired`, `within_spend_cap`, and the chain-grounded
`spend_cap_exceeds_supply`.

**Status.** Route handlers, settlement, ladder, supply cross-check, HCS anchoring: **live**. The payments UI still
composes mandates in the client-side projection, and the mandate record is passed in the request body — the gap is
documented in the route's own header comment and the on-chain supply check is what makes it defensible until the
projection is replayed server-side from HCS.

---

## 7. Hedera — Tokenization

**Bar.** Tokenize something where the token does real work.

**What we ship.** Two token types, each chosen because the shape of the thing demands it.

**Mandate = fungible token whose supply IS the spend cap.** `issueMandateToken` mints exactly `spendCapTinybar`
units of a finite-supply token with `decimals: 0`. The budget is therefore a ledger fact, and the settlement route
reads it back to overrule any inflated client claim. `adminKey` and `supplyKey` are both set at creation, because a
supply key cannot be added later without an admin key.

**Passport = 1-of-1 NFT.** A travel document is non-fungible by definition. `issuePassportToken` creates a
`NonFungibleUnique` token with `maxSupply: 1`, `initialSupply: 0`, then mints serial 1 with metadata capped at 100
bytes — so the serial carries pointers, never documents. The passport binds a robot or agent to an accountable human
or organizational owner, plus the jurisdictions and travel scopes it may move under. That binding is the entire
point: a machine crossing a boundary must have someone answerable for it.

**Files.**

| Path | What is in it |
| --- | --- |
| `packages/nextjs/services/hedera/hts.ts` | Both mint paths, with the key and symbol constraints documented |
| `packages/nextjs/app/api/hedera/mandate/route.ts` | Mandate mint plus `mandate.issued` anchor |
| `packages/nextjs/app/api/hedera/passport/route.ts` | Passport mint |
| `packages/nextjs/types/ognef.ts` | `CapabilityToken` and `Passport` |
| `packages/nextjs/app/passports/_components/PassportCard.tsx` | The document as a user sees it |

**Evidence.** Mandate token `0.0.9766582`, finite supply 100,000,000 units = a 1 HBAR ceiling —
https://hashscan.io/testnet/token/0.0.9766582. Anchored as message `#2 mandate.issued` on topic `0.0.9766564`.

**Status.** Mandate mint: **live**, token id above. Passport NFT mint route: **wired**; the `/passports` UI still
issues into the client-side projection with a well-formed but simulated token id, and every such id is rendered next
to a simulated tag (`packages/nextjs/app/passports/_components/passportIssue.ts` says so in its own header).

---

## 8. Hedera — Cross-Chain Automation Hub

**Bar.** Hedera as the coordination hub for activity that spans chains, ideally without off-chain babysitting.

**What we ship.** Mandate lifecycle without a keeper. The target end state, with what is code today marked:

1. A mandate is minted on Hedera as an HTS token whose supply is its cap (section 7, **live**).
2. The mandate's clock runs **on-ledger** through HIP-1215 contract-scheduled contract calls at the Hedera Schedule
   Service address `0x16b`, with no cron job for anyone to keep alive (**implemented**: `OgnefMandateCron` schedules
   its own next `tick()`; **not yet** the self-revoke-on-expiry step, which is still design).
3. Mandate facts are relayed to other chains through Axelar GMP, so what happens on Hedera is observable elsewhere
   (**implemented**: a signed heartbeat `hedera -> base-sepolia`, received by `OgnefMandateReceiver`).
4. Every step is appended to topic `0.0.9766564`, which makes Hedera the log of record for cross-chain authority,
   not merely a participant in it (**live** for the off-chain events; the contracts do not write to HCS).

**Verified constants** (checked independently, so the design is not hypothetical):

| Item | Value |
| --- | --- |
| Axelar chain name / id for Hedera | `hedera` / 296 |
| Axelar gateway (Hedera testnet and Base Sepolia, same address) | `0xe432150cce91c13a887f7D836923d5597adD8E31` |
| Axelar gas service (both chains, same address) | `0xbE406F0189A0B4cf3A05C286473D23791Dd44Cc6` |
| Observed executed `hedera -> base-sepolia` GMP messages | 64 |
| Hedera Schedule Service (HIP-1215) | `0x16b` |
| Operator EVM alias | `HEDERA_OPERATOR_EVM_ADDRESS` in `packages/nextjs/services/hedera/config.ts` |

**Files.**

| Path | What is in it |
| --- | --- |
| `packages/foundry/contracts/OgnefMandateCron.sol` | Self-perpetuating tick: pay Axelar gas, send the heartbeat, re-arm through `0x16b`. No EOA after `start()` |
| `packages/foundry/contracts/interfaces/IHederaScheduleService.sol` | Minimal local HSS interface — deliberately a local interface rather than a new submodule |
| `packages/foundry/contracts/OgnefMandateReceiver.sol` | Destination sink; trusts `validateContractCall`, then asserts source chain and source address as defence in depth |
| `packages/foundry/contracts/abstract/AxelarExecutable.sol`, `interfaces/IAxelarGateway.sol`, `interfaces/IAxelarGasService.sol` | Minimal local Axelar surface, same reason |
| `packages/foundry/contracts/libraries/OgnefMandateCodec.sol` | Versioned heartbeat encoding, refused on an unsupported version |
| `packages/foundry/script/DeployOgnefCron.s.sol` | Deployment rehearsal. Contains no `vm.startBroadcast` anywhere, by design |
| `packages/foundry/test/OgnefMandateCron.t.sol`, `test/OgnefMandateReceiver.t.sol` | 33 tests: capacity backoff, non-SUCCESS HAPI codes, underfunded ticks, replay and out-of-order heartbeats |

**Two Hedera traps handled explicitly**, because both silently kill a self-perpetuating chain:

- HSS functions **never revert**; they return an `int64` HAPI code where `22 == SUCCESS`. Every return value is
  checked and surfaced as a named custom error.
- `SCHEDULE_EXPIRY_IS_BUSY` on a contended consensus second. Every schedule — the first one in `start()` and every
  re-arm in `tick()` — is gated on `hasScheduleCapacity` and walks forward with exponential backoff (offsets 0, 1,
  2, 4 ... 256) before it will call `scheduleCall`.

The tinybar/weibar decimals trap is sidestepped rather than solved: `scheduleCall` is always passed `value = 0` and
the contract is pre-funded instead, so no conversion exists in the file to get wrong.

**Status. Implemented and unit-tested; NOT deployed.** Nothing has been broadcast to Hedera testnet or Base
Sepolia. There is no cron address, no receiver address, and no Axelarscan GMP message produced by this repository —
the evidence is 33 passing `forge test` cases against mocked HSS and Axelar gateways, which is a proof about the
code and not a proof about the network. The Hedera-side half that *is* live is unchanged: the mandate token, the
append-only log, and the denial engine that a cross-chain revocation would feed. Note also that the design in the
four points above describes mandate *expiry and revocation*; what the contracts implement today is the
keeper-free heartbeat and its cross-chain delivery, not self-revocation on expiry. Stated the same way in
[`docs/architecture.md`](architecture.md#6-cross-chain-automation-boundary).

---

## Status summary

| Track | Sponsor | Status |
| --- | --- | --- |
| AgentKit New Use Cases | World | RP registered on-chain; signing, v4 verification, replay refusal and HCS anchoring wired; AgentBook not built |
| Selfie Check Beta | World | Route, presence TTL and purpose requirement wired; a completed beta proof not confirmed; feedback delivered |
| Identity Check Beta Test | World | Predicate model and disclosure refusals wired; a completed beta proof not confirmed; feedback delivered |
| Best AI Product | 0G | Wired end to end; a completed generation is blocked on account credits (HTTP 402) |
| Best Infrastructure and Tooling | 0G | Wired; adapter, health probe and failure taxonomy in place |
| AI and Agentic Payments | Hedera | Live — real HBAR settlement, real denials by rule name |
| Tokenization | Hedera | Live for the mandate token; passport mint route wired |
| Cross-Chain Automation Hub | Hedera | Contracts implemented and unit-tested (33 `forge test`); **not deployed**, so no on-chain evidence |
