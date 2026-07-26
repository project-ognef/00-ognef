# Architecture

How Ognef is actually put together, what each layer is allowed to do, and where authority is decided.

---

## 1. Layering

Four layers, one direction of dependency. Nothing below imports anything above it.

```
pages (app/<route>/page.tsx, "use client")
  -> route-private components (app/<route>/_components/*)
  -> route handlers (app/api/**/route.ts, runtime = "nodejs")
    -> services (services/hedera/*, services/ognef/*)
      -> adapters (@hiero-ledger/sdk, Mirror Node REST, fetch)
```

Rules that hold across the whole tree:

- **A chain SDK never reaches a client component.** `@hiero-ledger/sdk` patches protobuf globals at import time and
  resolves a different gRPC-web build outside Node. Every handler that touches it pins `export const runtime =
  "nodejs"` explicitly — `app/api/hedera/health/route.ts` carries the comment explaining why, because the edge
  runtime fails silently rather than loudly.
- **One module owns each set of environment variables.** `services/hedera/config.ts` is the only file that reads
  `HEDERA_*`, `services/world/config.ts` the only one that reads `WORLD_*`, `services/og/config.ts` the only one
  that reads `OG_*`. None of them throw at import time: an unconfigured deployment must still render and say so.
  `worldServerConfig()` is a function rather than a module constant, so a client bundle that transitively imports
  the file can never capture a server value in a closure.
- **Every response is a typed envelope.** `app/api/_lib/respond.ts` provides `ok`, `fail`, `failFromError` and
  `readJson`. A failure always carries a machine-readable `code`, so the UI can distinguish "not configured" from
  "denied by policy" from "the network rejected it". Those three must never collapse into one red toast.
- **`failFromError` never leaks a stack trace or a credential-bearing message** to the client; it takes the error's
  `code` when it has one and a caller-supplied fallback otherwise.

### Route families

| Prefix | Handlers | Notes |
| --- | --- | --- |
| `/api/hedera/*` | `topic`, `event`, `events`, `mandate`, `passport`, `pay`, `health` | Every one pins the Node runtime |
| `/api/world/*` | `rp-context`, `verify`, `selfie-check`, `identity-check`, `health` | Share one pipeline (`services/world/flow.ts`) and one outcome-to-HTTP mapper (`app/api/world/_lib/respondOutcome.ts`) |
| `/api/og/*` | `infer`, `models`, `health` | The attestation gate lives in the route; the gateway client sends what it is given |

Only the four World actions registered for this relying party are addressable. A client-supplied action would
otherwise silently change the nullifier scope, which is the entire replay boundary — `resolveAction` rejects
anything else with `unknown_action`.

### Surfaces

| Route | Purpose |
| --- | --- |
| `/` | Landing; persona switch between the individual and organization framings |
| `/scan` | Discovery sweep — turns what is visible into named `observed` nodes |
| `/verify` | World flows — proof of personhood, Selfie Check, Identity Check |
| `/passports` | Robot and agent travel documents bound to an accountable owner |
| `/sessions` | Inference runs and their content-addressed hashes |
| `/payments` | Mandate issuance, the rule ladder, settlement, history |
| `/atlas` | The Trust Atlas graph, filterable by kind, trust state and depth |
| `/docs` | In-app reading, rendered through a markdown parser that emits no raw HTML |

---

## 2. The projection model

**The graph is a read model. It is never the source of authority.**

`services/ognef/projectionStore.ts` holds entities, edges, passports, verifications, capability tokens, sessions,
payments and scans in a Zustand store with `persist`. It is a *projection*: derived state, shaped for reading.

The canonical record is the Hedera Consensus Service topic. `services/hedera/hcs.ts` appends events to it and reads
them back through Mirror Node, which is also where an event gets its authoritative ordering — a transaction receipt
carries a sequence number and a running hash, but not a consensus timestamp.

Consequences that follow from this, and that the code is written to honour:

- Losing the projection loses a **view**, not an authorization. Rebuilding it means replaying the topic.
- The projection may be wrong without being dangerous. It cannot grant anything, so a stale node is a display bug,
  not a security incident.
- Today the projection lives client-side, in browser storage. The chain-native build replaces the backing store with
  a topic replay while keeping the exact same shape, so no consumer changes. That direction is stated in the
  module's own header comment rather than implied.
- The known gap is stated where it bites: `app/api/hedera/pay/route.ts` still receives the mandate record in the
  request body, because the projection is client-side. The on-chain supply cross-check in section 4 is what makes
  that shape defensible in the meantime, and it is documented in that file as a gap rather than hidden.

Every write path is idempotent where it can be. `seed()` returns early if the store is already seeded, and the atlas
page guards it with a ref because React StrictMode invokes effects twice in development.

### The same rule applies to the replay guard

`services/world/nullifiers.ts` holds seen nullifiers in an in-memory `Map`, keyed by `(action, nullifierHash)`. That
is a cache, and the module says so: a cold start or a second instance forgets it, and the set is rebuilt by
replaying `identity.verified` events off the HCS topic. Same shape as the projection — the log is canonical, the
in-process structure is derived. Being explicit about that is what keeps a convenient cache from quietly becoming a
security assumption.

Three event types are anchored today: `identity.verified` (World, from `services/world/anchor.ts`),
`session.completed` (0G, from `app/api/og/infer/route.ts`), and `mandate.issued` plus `payment.settled` (Hedera).
Anchoring is best-effort everywhere, and every caller treats a failed anchor as a durability problem for the log
rather than grounds to fail the action that already happened.

---

## 3. The trust invariant

> No voice utterance, model output, network message, credential, or payment request is authority by itself.

This sentence is in `types/ognef.ts` at the top of the domain model, and every surface is built to preserve it.

The three states are **separate axes**, not a ladder that advances on its own:

| State | Grants | Does not grant |
| --- | --- | --- |
| `observed` | Nothing | Presence on a network is not identity |
| `verified` | Nothing | Evidence of identity is not permission to act |
| `authorized` | Exactly one mandate's scope, cap, allowlists and deadline | Nothing outside it, and nothing after expiry |
| `revoked` | Nothing | Revocation removes capability, never history |

Where the invariant shows up in code:

- `app/verify/page.tsx` elevates a subject from `observed` to `verified` when evidence arrives — and only then. It
  never overrides an existing mandate, and it never resurrects a `revoked` node.
- `types/ognef.ts` ships a `permits` string per state which is rendered next to every badge, so a trust state is
  never communicated by colour alone. That is an accessibility requirement and a semantic one at once.
- `Verification.minimizedDisclosure` and `Verification.disclosureReason` are required fields, not optional metadata.
  A verification that cannot say what it asked for and why does not typecheck into the model cleanly.
- Every simulated artifact carries `simulated: true` through the type system (`Verification`, `Session`,
  `PaymentEvent`) and is rendered with a visible tag. A demo must never imply a check that did not happen.

---

## 4. The payment denial engine

`app/payments/_lib/authorizePayment.ts` is a pure function. It takes `now` as an argument, lives outside React, and
is the only code in the system that may allow a payment. A model may *propose* a transfer; only this function may
*allow* one.

Order is part of the contract. The first failing rule is the denial, and it is returned **by name**, so a refusal is
explainable instead of a generic error.

| # | Rule id | Fails when |
| --- | --- | --- |
| 1 | `mandate_exists` | No capability token was supplied at all |
| 2 | `mandate_not_revoked` | `revokedAt` is set |
| 3 | `mandate_not_expired` | `expiresAt` is in the past relative to the evaluated `now` |
| 4 | `within_spend_cap` | `spentTinybar + amountTinybar > spendCapTinybar` |
| 5 | `recipient_allowlisted` | An allowlist exists and the recipient is not in it |
| 6 | `network_allowlisted` | `hedera-testnet` is not in the mandate's network allowlist |

Rules after the first failure are reported as `skipped`, not as passing. The UI renders the full ladder with each
rule's status, so a judge sees exactly which rung stopped the payment and which ones were never reached.

### Two passes, and why the second exists

`app/api/hedera/pay/route.ts` runs the ladder again on the server. The client-side evaluation is a UX affordance and
nothing more — it decides what to render, never what is permitted.

Then it runs a check the client cannot fake. When the mandate carries an HTS token id, the token is re-read from
Mirror Node (`services/hedera/mirror.ts`) and:

- a token that does not exist -> `mandate_token_missing`, HTTP 403;
- a token that was deleted -> `mandate_token_deleted`, HTTP 403;
- a claimed spend cap larger than the token's on-chain `total_supply` -> **`spend_cap_exceeds_supply`**, HTTP 403.

That last one is the chain-grounded denial, and it is the reason a mandate is a token in the first place. Because
`issueMandateToken` mints exactly `spendCapTinybar` units of a finite-supply fungible token, the budget is a ledger
fact rather than a row in a database. A client that inflates its own cap is caught by chain state, not by trust.
Mandate token `0.0.9766582` has a finite supply of 100,000,000 units, which is precisely a 1 HBAR ceiling.

All three of `mandate_not_expired`, `within_spend_cap` and `spend_cap_exceeds_supply` have been observed denying a
request live against testnet.

### After the decision

Only once every rule has passed does `services/hedera/transfer.ts` run, and it is deliberately the narrowest surface
in the codebase: it validates the account id shape, rejects a non-positive or non-integer amount, rejects a memo
over the 100-byte Hedera limit, and moves value. It makes no policy decisions at all.

Anchoring is best-effort and explicitly so. If `appendEvent` fails after a successful transfer, the route still
returns the transfer — swallowing a settled transaction id because the log write failed would be strictly worse than
a gap in the log. The same reasoning is applied in the mandate route.

---

## 5. Failure and honesty semantics

Three distinct outcomes, three distinct shapes.

| Situation | Shape |
| --- | --- |
| Not configured | HTTP 200, `{ configured: false, simulated: true, message }` |
| Denied by policy | HTTP 403, `{ allowed: false, denial, checks, error: { code, message } }` |
| Network or upstream failure | HTTP 502, `{ error: { code, message } }` |

`simulated: true` means no real network action completed. It is never omitted to make a demo look better, and the
type system carries it end to end so a component cannot forget to render the tag.

---

## 6. Cross-chain automation boundary

Hedera is an Axelar-connected chain (`hedera`, chain id 296). The gateway `0xe432150cce91c13a887f7D836923d5597adD8E31`
and the gas service `0xbE406F0189A0B4cf3A05C286473D23791Dd44Cc6` are deployed at the same addresses on Hedera
testnet and Base Sepolia, and 64 executed `hedera -> base-sepolia` GMP messages have been observed.

HIP-1215 adds contract-scheduled contract calls through the Hedera Schedule Service at `0x16b`, which means a
contract can schedule its own future execution with no off-chain keeper. For Ognef that removes the last piece of
trusted infrastructure from mandate expiry: an expiring mandate revokes itself on-ledger instead of relying on a
cron job someone has to keep alive.

**Status: implemented and unit-tested, not deployed.** `packages/foundry/contracts/OgnefMandateCron.sol` schedules
its own next `tick()` through `0x16b`, pays the Axelar gas service out of a pre-funded balance and emits the
heartbeat through the gateway; `OgnefMandateReceiver.sol` on the destination chain accepts it only after
`validateContractCall` succeeds. Two behaviours the HSS surface punishes are handled explicitly: the system contract
returns an `int64` HAPI code instead of reverting (every return value is checked), and a contended consensus second
answers `SCHEDULE_EXPIRY_IS_BUSY`, so every schedule is gated on `hasScheduleCapacity` and walks forward with
exponential backoff.

What has **not** happened: nothing has been broadcast. There is no deployed cron, no deployed receiver, and no
Axelarscan GMP message produced by this repository. `script/DeployOgnefCron.s.sol` is a rehearsal that contains no
`vm.startBroadcast` at all, and the evidence today is 33 passing `forge test` cases against mocked HSS and Axelar
gateways — not a live chain. `docs/tracks.md` states the same thing in the track section rather than implying more.
