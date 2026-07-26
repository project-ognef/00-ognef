# World Selfie Check Beta — developer and user feedback

Submitted by the Ognef team, ETHGlobal Lisbon 2026.

Context: World app `app_3a24eced9e26156f375e12c2b9b2a7a5`, World ID 4.0 managed relying party `rp_3073fba6fe45ad5e`
(production and staging both `registered` on-chain, signer `0xE45624803294dD58cD2E062d7D73B7224c905D96`), action
`fresh-presence`.

---

## 1. What we built with it

Ognef treats Selfie Check as a **fresh-presence gate on physical action**, not as an identity check. The distinction
is the whole reason we wanted it, and it is the thing we would ask you to protect in the API design.

A World ID face credential answers: *this person enrolled a face at some point in the last 90 days.* A Selfie Check
answers: *this person is here, now.* Those are different facts and only the second one may release a delivery robot
through a lobby door at 21:40. Our surface says so out loud:

- discloses: a fresh-presence signal, valid for ten minutes;
- withholds: the captured image, any stored face template, and every identity attribute.

The ten-minute window is a real field on our evidence record (`expiresAt` in
`packages/nextjs/app/verify/_components/worldClient.ts`), so the signal ages out and stops satisfying the gate. In
the trust model this moves a node from `observed` to `verified` — and deliberately no further. Presence is not
authority; a separate mandate is still required before anything happens.

The route also refuses a presence check that does not name the physical action it is gating (`purpose_required`). A
presence check with no stated purpose is theatre, and we would rather fail the request than record theatre as
evidence.

Files: `app/api/world/selfie-check/route.ts` (the ten-minute TTL and the purpose requirement),
`services/world/flow.ts` (verify, replay refusal, HCS anchoring), `app/verify/_components/SelfieCheckFlow.tsx`,
`DisclosureNotice.tsx`.

Honest scope note: the server integration is real — `rp_context` signing, a live `POST` to the v4 verify endpoint,
nullifier replay refusal, and anchoring of the resulting evidence. What we could not confirm within the event window
is a **completed Selfie Check proof**, because the credential is beta-gated. When no proof envelope arrives our
pipeline returns `simulated: true` together with the exact request it would have sent, and never a verification.

---

## 2. Developer feedback

### 2.1 The developer portal WAF returns a bare nginx 403 for a default curl User-Agent

This one cost us real debugging time and is the single highest-value fix on this list.

```
$ curl -s -o /dev/null -w '%{http_code}\n' https://developer.world.org/...
403
```

The body is the stock nginx `403 Forbidden` HTML page. No JSON, no error code, no `WWW-Authenticate`, nothing that
names the WAF. The same request from a browser succeeds. The same request with a browser-shaped `User-Agent`
succeeds.

Why this is expensive: every signal points at *your* credential being wrong. We re-checked the API key, re-checked
the team id, re-read the RP id, regenerated the key, and re-verified our own header construction — because a 403 on
an authenticated endpoint means "your auth is bad" everywhere else in the industry. It took an unreasonable amount
of time to reach "the request never got as far as auth; a bot filter ate it on User-Agent alone."

Asks, in order of cost to you:

1. Make the WAF return a JSON body with a stable machine-readable code, e.g.
   `{"error":{"code":"request_blocked","message":"Request blocked by edge protection","doc":"https://docs.world.org/..."}}`.
   Even keeping the 403 status, this converts an hour into a minute.
2. Allowlist plain `curl/*` and common SDK user agents on the API hostname. Bot protection on `developer.world.org`
   HTML pages is reasonable; on the API surface it punishes exactly the people you want using it. Note that a
   default Node `undici` User-Agent is blocked too, so this bites server-side SDK traffic, not only shell users.
3. If neither is possible, say so in the docs, in the quickstart, above the first curl example: "requests with a
   default curl User-Agent are blocked; pass `-A`." One sentence.

We now carry a permanent workaround in code — every server-side fetch to World sets an explicit
`User-Agent: Ognef/0.1 (+https://ognef.app; World ID relying party)` — with a comment in
`packages/nextjs/services/world/config.ts` warning that removing it reintroduces an opaque 403 that looks nothing
like an auth failure. That comment exists because we expect a future maintainer to make exactly the same mistake.

### 2.2 The beta API surface is undocumented

We had credentials, an on-chain-registered RP, and no written contract for the beta endpoints. We recovered the
request shape for `POST /api/v4/verify/{rp_id}` by probing the live endpoint and reading its error messages in
sequence:

```
{}                                 -> "action is required for uniqueness proofs"
{action}                           -> "responses array is required"
{action, responses: [...]}         -> "Unknown protocol_version"
```

Three round trips to learn that v4 does **not** accept the flat v2 cloud-verify shape (`proof` + `merkle_root` +
`nullifier_hash` + `verification_level`) and instead wants the whole IDKit result envelope. Credit where it is due:
those error messages are good — each one names the next missing field, which is far better than a generic 400. That
is error design worth keeping. It is also, right now, the documentation.

Specifically missing, for Selfie Check:

- the exact request body for a presence check, and which fields are required versus optional;
- the response schema on success, including where the freshness timestamp lives and in what format;
- the error code list, and which errors are retryable (user cancelled, capture failed, liveness failed, credential
  too old, rate limited — these need to be distinguishable, because a UI reacts differently to each);
- the authoritative statement of how long a presence signal is considered fresh, and whether the RP or the caller
  owns that window. We picked ten minutes ourselves. We would rather have matched yours.
- whether `require_user_presence`-style forcing of a *fresh* capture is expressible on the request, or whether an
  existing credential can satisfy the check silently. This is the single most important semantic question for our
  use case and we could not answer it from the docs.

What we did in the absence of that: typed the envelope from observed responses (`WorldProofEnvelope` and
`WorldResponseItem` in `packages/nextjs/services/world/verify.ts`), kept the fields we were unsure about optional,
and forwarded the client envelope verbatim while letting the server assert the one field a client must not control
— the `action`, because the action is what scopes the nullifier.

One concrete shape difference worth documenting on your side: in v4 `proof` comes back as a five-element array
(compressed Groth16 plus Merkle root), while v3 returns a hex string. We handle both as a union. An integrator who
types it from the v3 docs will get a runtime surprise.

### 2.3 The MCP server is genuinely good, and it is the best thing in the developer experience

Credit where it is due: the World MCP server exposes 11 tools and **provisioned our relying party on-chain in a
single call**. Production and staging both came back `registered` with the signer address, first try, with no
portal clicking and no key-material copy-paste.

That is the correct shape for agent-era developer tooling and it is well ahead of the rest of the stack. Two notes
that would make it better:

- The MCP server clearly has a working, authenticated path to the portal API. The beta verification endpoints
  should be exposed as tools through the same channel — if the MCP server can register an RP, it should be able to
  run a test verification and return the raw response. That would have solved sections 2.1 and 2.2 for us in one
  step, because the tool response *is* the schema documentation.
- Tool descriptions could state which surfaces are beta-gated and which are GA, so an agent does not spend calls
  discovering an access boundary by trial.

### 2.4 Smaller things

- The status vocabulary for an RP (`registered`) is clear, but there is no single call that answers "which actions
  are provisioned for this RP, and which of them are beta-gated for my team". We assembled that by hand.
- Staging and production RP registration being separate but identically shaped is right. Please keep the ids visibly
  distinct in responses; it is easy to test against the wrong one.
- **`@worldcoin/idkit/signing` being pure JS with no WASM is a quietly excellent decision.** It means `signRequest`
  runs inside a Next.js Node route handler with no bundler wrestling at all. Several other chain and identity SDKs
  in this build cost us hours on exactly that problem. Please keep the signer WASM-free and say so in the docs; it
  is a selling point.
- Requiring a server-signed `rp_context` before the World App will produce a proof is the right security design —
  it makes an RP's key its identity and stops a client from driving the widget alone. It is also the single largest
  unstated assumption for anyone arriving from v2, where a browser-only integration worked. Please put "4.0 requires
  a server component" in the first paragraph of the migration guide, not in a later section.

---

## 3. User testing notes

Tested with https://simulator.orb.engineer/ and https://test-this-new-feature-world-just.vercel.app/, plus
non-technical observers watching over a shoulder.

**The simulator is the reason we could test at all.** No Orb at the venue, no queue, no biometric enrolment for a
test. Keep it. The single biggest improvement to it would be an explicit control to simulate the *failure* cases —
user cancels, liveness fails, capture times out, credential expired — because those are the branches a real product
spends its UI budget on and they are the ones we could not exercise.

Observations from the flow itself:

- **The capture step reads as a photo, not as a proof.** Every observer we watched described it as "taking a
  selfie". None of them said "proving I am here". That matters, because the consent they are giving is *presence*,
  and the mental model they are forming is *photo storage*. A one-line frame before the camera opens — "this checks
  that you are here now; the image is not stored" — would change what the user believes they agreed to.
- **Nobody could tell us how long the result stays valid.** When asked "if you did this now, would it still count in
  an hour?", the answers were guesses. If freshness is the product, the validity window belongs on the success
  screen in words.
- **Retry after a failed capture was the weakest moment.** It was not obvious whether a retry re-uses a previous
  attempt or starts clean, and there was no indication of whether repeated attempts are rate-limited. In our use
  case — a person standing at a door — this is the difference between a working product and a person locked out.
- **Return-to-app handoff needs to be visibly deterministic.** On the test site the transition back was fast enough
  to be fine, but there was a moment with no state on screen. For a physical-action gate, a user who is unsure
  whether the check completed will press the button again, which is exactly the input a presence system should not
  receive.
- One positive that we want on the record: the flow is short. Comparable liveness checks in banking take three to
  four screens. This took one. Please do not add steps to it.

---

## 4. Concrete API and DX suggestions

1. **JSON error bodies from the WAF, with a stable code.** See 2.1. Highest value per line of your effort.
2. **Publish the beta request and response schemas**, even as a gist attached to the beta invite. A worked
   `curl` request and its exact successful response would have been sufficient.
3. **Make presence freshness explicit in the response.** Return `presence_verified_at` and `presence_expires_at` as
   ISO-8601 strings, and state who owns the window. Do not make every integrator invent ten minutes independently.
4. **Return a distinguishable error taxonomy**: `user_cancelled`, `liveness_failed`, `capture_timeout`,
   `credential_stale`, `rate_limited`, `not_entitled`. A single `verification_failed` forces every product to show a
   generic apology.
5. **Expose a way to demand a fresh capture** rather than accepting an existing credential, and name it clearly in
   the request. If that is already `require_user_presence`, document it as the primary flag for physical-action
   gates — it is the entire reason a product would choose Selfie Check over a stored credential.
6. **Add failure simulation to https://simulator.orb.engineer/.** Success-only simulators produce success-only
   products.
7. **Ship the beta endpoints as MCP tools.** Your MCP server is already the best-documented surface you have,
   because the tool schema *is* the documentation.
8. **State the image-retention policy in the API response, not only in the docs.** A field like
   `image_retained: false` lets an integrator display a truthful privacy claim without asserting something about
   your infrastructure that they cannot verify. We currently make that claim on our own surface and would prefer to
   be quoting you.
