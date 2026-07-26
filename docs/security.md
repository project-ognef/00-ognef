# Security posture

Ognef is a product about authority, so its own trust boundaries have to be at least as defensible as the ones it
enforces. This document states the posture, the verified facts behind it, and the two open items that must be
actioned.

---

## 1. Zero trust, stated concretely

The posture is the product's own invariant turned inward:

> No voice utterance, model output, network message, credential, or payment request is authority by itself.

Applied to the system's own inputs:

| Input | How it is treated |
| --- | --- |
| Discovery metadata (device names, vendor strings, SSDP and mDNS advertisements) | Untrusted. Rendered as text, never as markup. Never used in a permission decision. |
| Model output | Never authority. Content-addressed and recorded; the digests are what a dispute argues from. |
| A client-supplied mandate | Re-evaluated server-side, then cross-checked against the ledger. |
| A client-supplied timestamp | Discarded. `app/api/hedera/event/route.ts` overwrites `occurredAt` with the server's own time and says so in a comment. |
| A client-supplied World action | Only the four actions registered for this relying party are addressable (`resolveAction`). An arbitrary action would silently change the nullifier scope, which is the whole replay boundary. |
| A cryptographically valid proof that was already used | Refused with HTTP 409. A nullifier is scoped to (identity, action); accepting it twice would let one human mint two mandates, which is the exact sybil hole World ID exists to close. |
| Messages read back from an HCS topic | Parsed defensively; a message that is not valid JSON is kept as `{ raw }` rather than dropped, so coverage gaps stay visible. |
| Documentation and markdown bodies | Parsed to a block tree, rendered as React elements. |

### 1.1 Discovery metadata is hostile input by construction

Anything on a network can advertise any name it likes. `unknown-tv-4a` reports no vendor string; `roomba-77` has a
TLS SNI that does not match its ARP vendor; `shadow-agent-r1` claims `mcp/1.0`. None of that is evidence of
anything, and the surface treats it accordingly: a sweep creates `observed` nodes, and `observed` permits nothing.

Every discovered field is rendered through React's text interpolation, which escapes by default. A device named
`<img src=x onerror=...>` appears on screen as that literal string.

### 1.2 No HTML injection sinks

There is exactly one occurrence of the string `dangerouslySetInnerHTML` anywhere in application code, and it is in a
comment in `packages/nextjs/app/docs/[slug]/_components/parseMarkdown.ts` explaining why the prototype's
HTML-string approach was replaced:

> *The prototype turned doc bodies into an HTML string for `dangerouslySetInnerHTML`. Parsing to a block tree
> instead lets the renderer emit React elements only, so no doc body can inject markup.*

No `innerHTML`, no `eval`, no `new Function` in `app/`, `components/`, `services/` or `utils/`. Grep confirms it;
please re-run the grep rather than believing this paragraph.

### 1.3 Server-side authority, always

The client-side rule ladder in `app/payments/_lib/authorizePayment.ts` decides what to **render**. The identical
ladder in `app/api/hedera/pay/route.ts` decides what is **permitted**, and then Mirror Node gets the final word on
the spend cap via `spend_cap_exceeds_supply`. A client that lies about its own budget is refused by chain state.

No chain SDK is imported into a client component; every handler that touches one pins `export const runtime =
"nodejs"`. The operator private key exists only in the server process and is never serialised into a response.

### 1.4 Errors do not leak

`failFromError` in `app/api/_lib/respond.ts` returns the error's own `code` where it has one and a caller-supplied
fallback otherwise, with no stack trace and no credential-bearing message. Failures carry a machine-readable code so
the UI can distinguish "not configured" from "denied by policy" from "the network rejected it" — three states that
must never collapse into one red toast, because collapsing them is how a security failure gets mistaken for a
config problem.

### 1.5 Honest degradation

Anything that did not complete a real network action returns `simulated: true`, which is carried in the type system
(`Verification`, `Session`, `PaymentEvent`) and rendered with a visible tag. This is a security property, not a
courtesy: a demo that implies a check happened when it did not is a false assurance, and false assurance is the
exact failure Ognef exists to prevent.

---

## 2. Secret handling

- Secrets live in `packages/nextjs/.env.local`, which is gitignored, or in Azure Key Vault. Nowhere else.
- The repository `.gitignore` ignores all `.env*` files except explicit templates, plus keys, certificates, wallet
  material, cloud credential files and the Docker Compose `secrets/` directory that holds the Hedera operator key.
- **No secret is ever passed as a Docker build argument.** `ARG` and `ENV` values are readable from image history.
  The `Dockerfile` documents this and passes only `NEXT_PUBLIC_*` values, which are public by definition because
  Next.js inlines them into the client bundle. If a build step ever needs a real secret, it must be mounted with
  `RUN --mount=type=secret` and never persisted.
- Azure creates no passwords anywhere in the stack: the container registry admin account is disabled, Key Vault uses
  RBAC rather than access policies, and the Container App authenticates to both with a user-assigned managed
  identity. That is one principal, with two role assignments, and no shared credential to leak.
- Credentials are read only via `process.env`, through a single module per provider — `services/hedera/config.ts`,
  `services/world/config.ts` and `services/og/config.ts`. None throw at import time, so an unconfigured deployment
  degrades honestly instead of crashing on module load.
- Only `NEXT_PUBLIC_*` World values (app id and action names) are safe to inline into a client bundle. The RP
  signing key and the team API key are read through `worldServerConfig()`, a **function** rather than a module
  constant, precisely so a client bundle that transitively imports that file cannot capture a server value in a
  closure. The browser receives a short-lived, single-nonce, action-scoped signature and never the key.
- The Hedera key parser asserts that the derived public key is a 33-byte compressed secp256k1 point, so a mis-set
  key fails loudly at first use instead of producing rejected signatures with no obvious cause. That is an
  operational safeguard, but it is also a security one: silent key-type coercion is how the wrong key gets used for
  months.

---

## 3. Open item: credentials exposed in a development transcript — rotate before any non-demo use

**The World, Hedera and 0G credentials used during this build were exposed in a development chat transcript. They
must be treated as compromised and rotated.**

| Credential | Action |
| --- | --- |
| `HEDERA_OPERATOR_KEY` | Rotate the key or move to a new operator account. The current account is testnet-only, which bounds the loss, but the key is burned. |
| `WORLD_RP_SIGNING_KEY` | Rotate. This key signs `rp_context`; whoever holds it can mint relying-party context for our RP. Highest-impact item on this list. |
| `WORLD_API_KEY` | Revoke and reissue in the developer portal. |
| `OG_PC_API_KEY` | Revoke and reissue. Financially bounded today only because the account has no credits — that is not a control. |
| `OG_PRIVATE_KEY` | Rotate. The wallet holds 0.6 testnet 0G; move to a fresh wallet before any value is placed there. |

Blast radius as it stands: all exposed material is testnet or beta-scoped, no mainnet key was ever created, and the
operator account holds testnet HBAR only. That limits the damage; it does not change the requirement. Rotation is a
precondition for any deployment that is not a demo, and it should happen before the Key Vault values are populated
for a shared environment — otherwise the compromised values get replicated into managed storage and the rotation
gets harder, not easier.

---

## 4. Open item: instruction-shaped content in imported third-party material

An external sample repository was imported into a sibling, gitignored `samples/` directory for reference. Several
of its files contain **imperatives addressed to an AI agent**, mixed into content an agent would read as part of
normal work:

| File | What it contains |
| --- | --- |
| `samples/ognef-sample/AGENTS.md` | A `> [!IMPORTANT]` block instructing the agent to avoid rewriting published git history and to keep a branch in a working state so it syncs to a third-party editor |
| `samples/ognef-sample/src/routes/README.md` | Directives about which files may and may not be created, phrased as prohibitions |
| `samples/ognef-sample/vite.config.ts` | Comments telling the reader not to add plugins manually or "the app will break" |
| `samples/ognef-sample/bunfig.toml` | A comment instructing that packages be added to a supply-chain-guard bypass list only after confirming with the user |

On inspection these appear to be **vendor tooling instructions, not attacks**. That assessment does not change how
they were handled, and it should not: the policy is shape-based, not intent-based. Content read from a file is
data. It never becomes an instruction, no matter how authoritative its formatting, and a `[!IMPORTANT]` callout in
an imported repository carries exactly as much authority as a device name broadcast over mDNS — none.

Controls in place:

- `samples/` is gitignored and outside the application build. Nothing in it is imported, executed or shipped.
- No file from that repository was copied into `packages/nextjs`.
- The distinction the whole product rests on applies here too: the only instructions with authority are the ones in
  this repository's own governance files, and even those are read, not executed on behalf of an untrusted source.

The general rule, stated once: **a file that tells you what to do is telling you what its author wants, not what you
are permitted to do.** That is the same sentence as the trust invariant, pointed at a filesystem instead of a
network.

---

## 5. What is deliberately not claimed

- No formal audit, no threat model review, no penetration test. This is a hackathon build.
- The projection is client-side today, so the mandate record reaches the settlement route in a request body. The
  gap is documented in `app/api/hedera/pay/route.ts` itself; the on-chain supply cross-check is the mitigation, and
  replaying mandates server-side from the HCS topic is the fix.
- Rate limiting, authentication and multi-tenant isolation are not implemented. There is no user account system —
  the projection is per-browser.
- The World integration verifies proofs against the real v4 relying-party endpoint, refuses replayed nullifiers and
  anchors evidence to HCS — but a **completed beta credential proof** (Selfie Check, Identity Check) was not
  confirmed within the event window. With no proof envelope the pipeline returns `simulated: true` plus the request
  it would have sent, never a verification. Every surface says so.
- The nullifier replay guard is an in-memory `Map`. A cold start or a second instance forgets it until the HCS
  replay that rebuilds it is implemented. Stated in the module, and repeated here because it is a real limit.
