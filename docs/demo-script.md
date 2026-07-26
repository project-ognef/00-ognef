# Demo script — three minutes

One presenter, one browser, one terminal. Tabs pre-opened, warmed and logged in **before** the timer starts:

1. `localhost:3000/scan`
2. `localhost:3000/verify`
3. `localhost:3000/payments`
4. `localhost:3000/atlas`
5. https://hashscan.io/testnet/topic/0.0.9766564
6. https://hashscan.io/testnet/transaction/0.0.9723898-1785062364-453775537
7. A terminal with the curl commands from section 6 already typed, not yet run.

Run `curl -s localhost:3000/api/hedera/health | jq` once before the presentation. If it does not return
`configured: true` with a balance, go straight to the fallback in section 5 and do not improvise.

---

## 0:00 – 0:15 — The problem

> "It is 21:40. A delivery robot is at your lobby door and wants out. Something just called your bank's agent API
> with your name on it. And a device on your Wi-Fi is advertising an agent protocol on port 8931.
>
> For each of those you have one question — is this allowed? — and today there is no system that answers it."

Do not explain the architecture yet. Move.

---

## 0:15 – 1:45 — The main flow

**`/scan` (about 15 seconds).** Run the sweep. Five devices appear, including `shadow-agent-r1` advertising
`mcp/1.0`.

> "Everything the sweep finds is `observed`. Observed permits nothing. Seeing a thing is not knowing it."

Point at the passport column: zero matches. That is the point of the sweep.

**`/verify` (about 20 seconds).** Pick the root human. Run the World ID flow, then point at the disclosure block.

> "One nullifier. Not a name, not a document, not a biometric. The node is now `verified` — and verified still
> permits nothing. Verification is not authority."

**`/payments` (about 55 seconds).** This is the part that has to land.

Issue a mandate: scope, spend cap, expiry, recipient allowlist. Then attempt three payments in this order.

1. **Over the cap.** The ladder renders and stops at rule 4.
   > "Denied: `within_spend_cap`. Not a generic error — the rule that refused it, by name. Rules after it are
   > skipped, not passed."
2. **Under an expired mandate.** Stops at rule 3, `mandate_not_expired`.
   > "Same agent, same identity, expired mandate. Authority has a deadline that identity does not."
3. **A legitimate payment.** All six pass; HBAR moves. Open the HashScan tab.
   > "1,000,000 tinybar, `CRYPTOTRANSFER`, `SUCCESS`, confirmed through Mirror Node — not just a client receipt."

If time is tight, cut denial 2 and keep 1 and 3.

**The one that wins the argument (about 10 seconds).** Show the terminal, already typed:

```bash
curl -s localhost:3000/api/hedera/pay -H 'content-type: application/json' \
  -d '{"mandate":{...,"spendCapTinybar":999999999999,"hederaTokenId":"0.0.9766582"},...}' | jq
```

> "Here I lie to the server about my own spend cap — I claim more than the mandate token's total supply. The server
> re-reads the token from Mirror Node and refuses: `spend_cap_exceeds_supply`. The budget is a ledger fact, not a
> field in my request."

---

## 1:45 – 2:15 — One sentence per sponsor

> **World** — the human root of trust: personhood, fresh presence before physical action, and one minimized identity
> attribute, each a separate act with a separate written reason.
>
> **0G** — attested inference through the Private Computer gateway in private trust mode with fallbacks disallowed,
> where a model that is not attested is refused rather than quietly served, and every run is content-addressed by a
> model hash and an artifact hash.
>
> **Hedera** — HCS is the append-only log of record, HTS mandates carry the spend cap as their own token supply, and
> HBAR settlement is the only thing in the system that moves value.

If asked about 0G credits, answer immediately and without hedging: *"The account has no inference credits, so a
live call returns HTTP 402 `insufficient_balance`. We return that as a real 402 with the evidence block intact
rather than dressing it up as a completed run."*

---

## 2:15 – 2:40 — Why blockchain

Name the trust boundary precisely. Do not say "trustless" or "immutable".

> "The trust boundary is between the party that claims a budget and the party that enforces it.
>
> A mandate held in our database is a promise we make about ourselves. A mandate minted as an HTS token with a
> finite supply is a fact anyone can check without asking us — that is why the server can reject a client that
> inflates its own cap, and it is why you can verify the denial without trusting our logs.
>
> Same reasoning for the event log. If our audit trail lives in our database, an audit of us is an audit of our
> honesty. On HCS, ordering and content are established by consensus, so the log survives us. The graph you saw is
> a projection rebuilt from that log — losing it loses a view, never an authorization."

---

## 2:40 – 3:00 — Close

Open `/atlas`. The graph shows the whole scene: root human `verified`, agent `authorized` under a live mandate, the
robot below it, and the untrusted neighbours still `observed`.

> "Every human, agent, robot and device gets a passport, a scope and a receipt. Nothing acts on your behalf without
> your permission, and nothing acts without leaving evidence.
>
> The transaction is on HashScan. The refusals are by rule name. The topic is public: `0.0.9766564`."

---

## 5. Fallback if the live network fails

Decide fast and say what you are doing. A presenter who narrates the fallback is credible; a presenter who silently
retries is not.

**If HBAR settlement fails or hangs** (more than about five seconds with no receipt):

> "That is a live testnet call and it is not coming back. Here is the same transaction from earlier today."

Switch to the pre-opened HashScan tab: `0.0.9723898@1785062364.453775537`, 1,000,000 tinybar to `0.0.98`, fee
142,795 tinybar. Then continue — **the denials still work offline**, because the ladder is a pure function that
never touches the network. Run denial 1 again and say so:

> "Note the refusals do not need the network at all. Denial is local and deterministic; only the approval costs a
> round trip."

**If Mirror Node is slow** (the events list or the supply cross-check stalls): open the HashScan topic tab instead
and read messages `#1 entity.verified`, `#2 mandate.issued`, `#3 payment.settled` off the explorer. Mirror
propagation lags a write by a few seconds; that is expected and worth saying out loud.

**If the whole box loses network:** the app still runs. The projection is client-side, `/scan`, `/verify` and the
denial ladder are fully local, and every Hedera route returns `{ configured: false, simulated: true }` with a plain
message rather than a crash. Show a denial, show the atlas, and use the HashScan tabs already open as the evidence.
Say plainly: *"Everything on screen right now is local and marked simulated; the on-chain evidence is in those
tabs."*

**If the 0G gateway is asked about and someone wants to see it:** run `curl -s localhost:3000/api/og/health | jq`.
It reports readiness, the resolved model and whether it is attested **without spending credits**, which is the
answer to the question anyway.

**Never** open a code editor mid-demo, never re-run a failed transaction a second time on stage, and never describe
a simulated result without saying the word "simulated".
