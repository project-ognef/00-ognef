import type { Verification } from "~~/types/ognef";

/**
 * Client-side stand-in for the World APIs (proof verify, Selfie Check Beta,
 * Identity Check Beta).
 *
 * Everything below produces evidence locally and marks it `simulated`, because
 * a demo must never imply that a real proof was checked. `callWorld` is the
 * single seam: pointing it at `/api/world/<route>` is the whole migration, and
 * no call site changes.
 */

export const MINIMIZED_ATTRIBUTES = ["age_over_18", "age_over_21", "nationality", "residency"] as const;
export type MinimizedAttribute = (typeof MINIMIZED_ATTRIBUTES)[number];

export type WorldVerificationLevel = "orb" | "device";

export type WorldRequest =
  | { route: "verify"; action: string; verificationLevel: WorldVerificationLevel }
  | { route: "selfie-check"; purpose: string }
  | { route: "identity-check"; attribute: MinimizedAttribute; reason: string };

/** Evidence ready for the projection store; the caller attaches the subject. */
export type VerificationDraft = Omit<Verification, "id" | "verifiedAt" | "entityId">;

export const ATTRIBUTE_META: Record<MinimizedAttribute, { label: string; discloses: string; withholds: string }> = {
  age_over_18: {
    label: "Age over 18",
    discloses: "One boolean — the person is 18 or older.",
    withholds: "Date of birth, exact age, document number, name, photo.",
  },
  age_over_21: {
    label: "Age over 21",
    discloses: "One boolean — the person is 21 or older.",
    withholds: "Date of birth, exact age, document number, name, photo.",
  },
  nationality: {
    label: "Nationality",
    discloses: "One country code of citizenship.",
    withholds: "Passport number, name, date of birth, address, document scan.",
  },
  residency: {
    label: "Residency",
    discloses: "One country code of residence.",
    withholds: "Street address, postcode, name, date of birth, document scan.",
  },
};

export const WORLD_ID_DISCLOSURE = {
  discloses: "A nullifier hash bound to this one action.",
  withholds: "Name, document, biometric template, wallet history, and any link to other actions.",
  reason:
    "Sybil resistance: the action must be bound to one unique person. Personhood is the only fact needed, so it is the only fact requested.",
};

export const SELFIE_DISCLOSURE = {
  discloses: "A fresh-presence signal, valid for ten minutes.",
  withholds: "The captured image, any stored face template, and identity attributes.",
  reason:
    "Fresh liveness is required immediately before a physical action; a 90-day World ID face credential is not evidence of presence now.",
};

const SIMULATION_NOTE = "No World credentials are configured in this build, so the result was produced locally.";

const simulatedHash = (prefix: string) => `${prefix}_0x${crypto.randomUUID().replace(/-/g, "")}`;

const worldIdDraft = (action: string, level: WorldVerificationLevel): VerificationDraft => ({
  kind: level === "orb" ? "world_id_orb" : "world_id_device",
  nullifierHash: simulatedHash("sim"),
  merkleRoot: simulatedHash("sim"),
  proof: null,
  attributes: { action, verificationLevel: level },
  minimizedDisclosure: ["proof-of-personhood"],
  disclosureReason: WORLD_ID_DISCLOSURE.reason,
  rawResponse: { simulated: true, note: SIMULATION_NOTE, action, verification_level: level },
  simulated: true,
});

const selfieDraft = (purpose: string): VerificationDraft => ({
  kind: "selfie_check",
  attributes: { purpose, preset: "world-id-3.0-face" },
  minimizedDisclosure: ["fresh-presence"],
  disclosureReason: SELFIE_DISCLOSURE.reason,
  expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  rawResponse: { simulated: true, note: SIMULATION_NOTE, preset: "world-id-3.0-face" },
  simulated: true,
});

const identityDraft = (attribute: MinimizedAttribute, reason: string): VerificationDraft => ({
  kind: "identity_check",
  attributes: { [attribute]: true },
  minimizedDisclosure: [attribute],
  disclosureReason: reason,
  rawResponse: { simulated: true, note: SIMULATION_NOTE, attribute, match: true },
  simulated: true,
});

const draftFor = (request: WorldRequest): VerificationDraft => {
  switch (request.route) {
    case "verify":
      return worldIdDraft(request.action, request.verificationLevel);
    case "selfie-check":
      return selfieDraft(request.purpose);
    case "identity-check":
      return identityDraft(request.attribute, request.reason);
  }
};

/**
 * The only place that talks to World. Replace the body with a POST to
 * `/api/world/${request.route}` once that route exists.
 */
export const callWorld = async (request: WorldRequest): Promise<VerificationDraft> => {
  await new Promise(resolve => setTimeout(resolve, 700));
  return draftFor(request);
};
