# World Identity Check Beta — developer and user feedback

Submitted by the Ognef team, ETHGlobal Lisbon 2026.

Context: World app `app_3a24eced9e26156f375e12c2b9b2a7a5`, World ID 4.0 managed relying party `rp_3073fba6fe45ad5e`
(production and staging both `registered` on-chain, signer `0xE45624803294dD58cD2E062d7D73B7224c905D96`), action
`identity-attribute`.

---

## 1. What we built with it

Ognef issues **passports for robots and agents**: a travel document that binds a machine to an accountable human or
organizational owner, and to the jurisdictions and travel scopes it may move under. Identity Check is what makes the
jurisdiction part legitimate — the owner's residency or nationality is the fact that decides where their machine may
operate.

That gives us a hard requirement: we need exactly one attribute, and we need to be able to justify it in writing.
So minimum disclosure is a type-level constraint in our domain model rather than a policy paragraph.
`Verification.minimizedDisclosure` (what was requested) and `Verification.disclosureReason` (why it was necessary)
are required fields in `packages/nextjs/types/ognef.ts`. A verification that cannot state what it asked for and why
does not fit the model cleanly, which is intentional.

Four attributes are exposed, each a **predicate** answered yes or no, mapped onto an IDKit 4.0 `IdentityAttribute`,
and each with an explicit statement of what it reveals and what it does not:

| Ours | IDKit attribute | Discloses | Withholds |
| --- | --- | --- | --- |
| `age_over_18` | `{ type: "minimum_age", value: 18 }` | One boolean | Date of birth, exact age, document number, name, photo |
| `age_over_21` | `{ type: "minimum_age", value: 21 }` | One boolean | Same |
| `nationality` | `{ type: "nationality", value: <ISO alpha-3> }` | One boolean — holds the nationality we named | Passport number, name, DOB, address, document scan, any other nationality |
| `residency` | `{ type: "issuing_country", value: <ISO alpha-3> }` | One boolean — the document was issued by the country we named | Street address, postcode, name, DOB, document number, document scan |

Our route enforces minimum disclosure rather than trusting the caller to behave: more than one attribute per check
is refused (`invalid_attribute`), a written reason under ten characters is refused (`reason_required`), and a
country-scoped predicate with no country to test against is refused (`country_required`).

The attribute has a concrete downstream use — it derives `jurisdictions` and `travelScopes` on the passport — rather
than being collected because it was available. In the trust model the result moves a node `observed -> verified` and
no further. An attribute is not authority; a mandate is still required before anything acts.

Files: `services/world/attributes.ts` (the predicate vocabulary and the IDKit mapping),
`app/api/world/identity-check/route.ts` (one attribute, one reason, three refusals),
`app/verify/_components/IdentityCheckFlow.tsx`, `app/verify/_components/VerificationHistory.tsx`,
`app/passports/_components/IssuePassportForm.tsx`.

Honest scope note: the server integration is real — `rp_context` signing, a live `POST` to the v4 verify endpoint,
nullifier replay refusal, and HCS anchoring of the resulting evidence. What we could not confirm within the event
window is a **completed Identity Check proof**, because the credential is beta-gated. With no proof envelope our
pipeline returns `simulated: true` plus the exact request it would have sent, and never a verification. Section 2
covers most of why.

---

## 2. Developer feedback

### 2.1 The developer portal WAF returns a bare nginx 403 for a default curl User-Agent

Same root cause as our Selfie Check report, and it cost the same debugging time, so it is repeated here because the
two betas will likely be triaged by different people.

An authenticated request to the portal API from `curl` with its default User-Agent returns HTTP 403 with the stock
nginx HTML error page — no JSON, no error code, no header naming the filter. The identical request from a browser,
or from `curl -A '<browser UA>'`, succeeds.

The failure mode is expensive because a 403 on an authenticated endpoint means "your credentials are wrong"
everywhere else. We rotated and re-verified the API key, the team id and the RP id before concluding that the
request had never reached authentication at all.

Ask: return a JSON body with a stable code (`request_blocked`) even while keeping the 403, allowlist `curl/*` and
common SDK user agents on the API hostname, and — at minimum — put one sentence above the first curl example in the
docs.

### 2.2 The beta API surface is undocumented, and for Identity Check the gaps are semantic, not just syntactic

For a personhood check, guessing a request body is survivable. For an attribute request it is not, because the
security properties depend on details we could not read anywhere.

We recovered the verify request shape by probing the live endpoint and reading the errors in sequence — `{}` gives
"action is required for uniqueness proofs", adding `action` gives "responses array is required", adding `responses`
gives "Unknown protocol_version" — which told us v4 wants the whole IDKit result envelope and not the flat v2 shape.
Those messages are genuinely well written, each naming the next missing field. They are also, currently, the
specification.

What that method could not tell us:

- **The exact attribute request shape.** We assumed the predicate form (`{ type: "minimum_age", value: 18 }`) and
  built to it. If the alternative exists — a field request that returns a date of birth for the caller to compare —
  the two have completely different privacy properties and an integrator should not have to guess which one they
  are using.
- **The response shape for a predicate.** Does a `minimum_age` check return a boolean, or does it return the
  attribute value? If a relying party can receive more than it asked for, minimum disclosure is advisory rather than
  enforced, and integrators will silently over-collect.
- **The country code format.** We require ISO 3166-1 alpha-3 for `nationality` and `issuing_country` because that
  is what the surrounding material implied. Alpha-2 is at least as common in identity systems and the two are
  trivially confusable. A single sentence in the docs — and an explicit `invalid_country_code` error rather than a
  silent non-match — would remove a whole class of bug.
- **Which attribute combinations are permitted in a single request**, and whether requesting several at once is
  rate-limited or discouraged. We deliberately request one at a time; we do not know whether that is the intended
  pattern or merely a cautious one.
- **The document-type surface.** `passport`, `eid` and similar values appear in circulation but we found no
  authoritative enumeration, no statement of coverage by country, and no way to ask "can this user satisfy a
  nationality check at all" before starting a flow that may fail in front of them.
- **Error taxonomy.** `not_entitled`, `attribute_unavailable`, `document_unsupported`, `user_declined` and
  `verification_failed` are five different UI states. We could not enumerate them.
- **Whether the returned attribute is signed or otherwise independently verifiable**, or whether the relying party
  is simply trusting the response over TLS. For an audit-grade product this determines what we are allowed to claim
  in our own evidence log. We currently claim nothing beyond "World asserted it", which is the conservative choice
  but probably undersells what you provide.

What we did instead: typed the envelope from observed responses, kept uncertain fields optional, and enforced our
own minimum-disclosure rules at our route so that a gap in your contract cannot become over-collection in our
product. That is a defensible design; it is also one we adopted because there was no contract to read.

One shape note worth documenting: in v4 `proof` returns as a five-element array (compressed Groth16 plus Merkle
root) where v3 returned a hex string. Anyone typing this from the v3 docs gets a runtime surprise.

Also relevant here, and a credit: **`@worldcoin/idkit/signing` is pure JS with no WASM**, so `signRequest` runs
inside a Node route handler with no bundler wrestling. Several other SDKs in this build cost us hours on exactly
that. Keep it WASM-free and advertise it.

### 2.3 The MCP server is the best part of the developer experience

The World MCP server exposes 11 tools and provisioned our relying party on-chain in a **single call**, returning
production and staging both `registered`, with the signer address, first try. No portal clicking, no key
copy-paste. This is the right shape for agent-era tooling and it is well ahead of the rest of the surface.

The obvious extension: expose the beta verification endpoints as MCP tools too. The MCP server already holds a
working authenticated path to the portal, so a `verify_identity_attribute` tool would simultaneously solve the WAF
problem and the documentation problem — a tool schema *is* a contract, and a raw tool response *is* a worked
example. For Identity Check specifically, a tool that returns the list of supported attributes and document types
for the caller's entitlements would have unblocked us immediately.

### 2.4 Smaller things

- There is no single call that answers "which actions are provisioned for this RP and which are beta-gated for my
  team". We reconstructed that by hand.
- Attribute naming should be stable and predicate-shaped where possible (`age_over_18` rather than `minimum_age`
  plus a value), because the name is what ends up in an audit log. Ours is the name a regulator would read.

---

## 3. User testing notes

Tested with https://simulator.orb.engineer/ and https://test-this-new-feature-world-just.vercel.app/, with
non-technical observers.

- **Users do not believe that only one attribute was shared.** This was the most consistent reaction, and it is the
  most important one for the product. Having scanned a document, people assume the whole document was transmitted.
  Telling them afterwards does not undo the assumption. The consent screen has to name the single fact *before* the
  document is presented — "the site will learn: you are over 18. It will not learn your name, date of birth or
  document number" — and it needs to be the most prominent thing on that screen, not a subtitle.
- **"Nationality" and "residency" were read as the same word** by two observers out of the handful we tested with.
  If both are offered, the consent copy has to disambiguate them explicitly, because the distinction is exactly what
  a jurisdiction decision turns on.
- **The document capture step felt heavier than the value of one boolean.** Users understood scanning a passport to
  open a bank account. Scanning a passport to prove "over 18" felt disproportionate to them. This is a framing
  problem rather than a flow problem: telling them up front that the document never leaves the device, and that the
  site receives one bit, changes the reaction. If that statement is true, put it in the flow, in those words.
- **There is no visible record afterwards.** Every observer asked some version of "how do I see what I shared, and
  can I take it back?". A per-app disclosure history in World App, with a revoke control, would answer the single
  most common question users had. We built exactly that on our side (`VerificationHistory.tsx`) because we needed
  it, and we would rather be reflecting your record than keeping our own.
- **The simulator is what made testing possible** with no Orb and no real document at the venue. Its gap is the same
  one as for Selfie Check: no way to simulate declines and unsupported-document paths, which are precisely the
  branches a real product spends its UI on.

---

## 4. Concrete API and DX suggestions

1. **JSON error bodies from the WAF, with a stable code**, and a documented note about the curl User-Agent. See 2.1.
2. **Publish the attribute request and response schemas**, with one worked `curl` example per attribute type. A
   gist attached to the beta invite would be enough.
3. **Make predicates return predicates.** If a caller asks `age_over_18`, the response should contain a boolean and
   nothing derived from a date of birth. Enforcing minimum disclosure server-side is far stronger than trusting
   every relying party to discard what it did not need.
4. **Publish the supported attribute list and document types per entitlement**, ideally as a `GET` endpoint the
   relying party can call before starting a flow. Failing in front of a user because their document type is
   unsupported is the worst possible place to discover it.
5. **State the country code standard, and reject the wrong one loudly.** Say alpha-2 or alpha-3 in the docs, and
   return `invalid_country_code` rather than letting a well-formed request quietly fail to match.
6. **Return a distinguishable error taxonomy**: `not_entitled`, `attribute_unavailable`, `document_unsupported`,
   `user_declined`, `rate_limited`. One `verification_failed` forces a generic apology screen.
7. **State in the response whether the attribute assertion is independently verifiable**, and if it is signed, say
   how to verify it. Integrators building audit-grade products need to know what they are allowed to claim.
8. **Put the single disclosed fact at the top of the consent screen, before document capture**, phrased as what the
   relying party will learn and what it will not. Users are consenting to a document scan and believing they
   consented to a document.
9. **Give users a disclosure history with revocation** in World App. It was the first thing every tester asked for.
10. **Add decline and unsupported-document simulation to https://simulator.orb.engineer/.**
11. **Expose the beta as MCP tools.** Same request as our Selfie Check report, same reason: your MCP server is
    already your best documentation.
