/**
 * The attribute vocabulary for Identity Check.
 *
 * Exactly one of these may be requested per check. Each is a *predicate* — "is this person
 * over 18", "is this person a national of PT" — which the World App answers with a yes or
 * no. The underlying document is never read, transmitted or stored by us, and the copy
 * below is rendered verbatim to the subject before they are asked.
 */

export const MINIMIZED_ATTRIBUTES = ["age_over_18", "age_over_21", "nationality", "residency"] as const;
export type MinimizedAttribute = (typeof MINIMIZED_ATTRIBUTES)[number];

export const isMinimizedAttribute = (value: unknown): value is MinimizedAttribute =>
  typeof value === "string" && (MINIMIZED_ATTRIBUTES as readonly string[]).includes(value);

/** A written justification is mandatory; "because we can" is not a reason. */
export const MIN_REASON_LENGTH = 10;

export type AttributeMeta = {
  label: string;
  discloses: string;
  withholds: string;
  /** Country-scoped predicates need the country to test against. */
  needsCountry: boolean;
};

export const ATTRIBUTE_META: Record<MinimizedAttribute, AttributeMeta> = {
  age_over_18: {
    label: "Age over 18",
    discloses: "One boolean — the person is 18 or older.",
    withholds: "Date of birth, exact age, document number, name, photo.",
    needsCountry: false,
  },
  age_over_21: {
    label: "Age over 21",
    discloses: "One boolean — the person is 21 or older.",
    withholds: "Date of birth, exact age, document number, name, photo.",
    needsCountry: false,
  },
  nationality: {
    label: "Nationality is",
    discloses: "One boolean — whether the person holds the nationality we named.",
    withholds: "Passport number, name, date of birth, address, document scan, any other nationality.",
    needsCountry: true,
  },
  residency: {
    label: "Document issued by",
    discloses: "One boolean — whether the identity document was issued by the country we named.",
    withholds: "Street address, postcode, name, date of birth, document number, document scan.",
    needsCountry: true,
  },
};

/** The IDKit 4.0 `IdentityAttribute` a minimized attribute maps onto. */
export type WorldIdentityAttribute =
  | { type: "minimum_age"; value: number }
  | { type: "nationality"; value: string }
  | { type: "issuing_country"; value: string };

export const toWorldIdentityAttribute = (
  attribute: MinimizedAttribute,
  country?: string,
): WorldIdentityAttribute | null => {
  const code = country?.trim().toUpperCase() ?? "";
  switch (attribute) {
    case "age_over_18":
      return { type: "minimum_age", value: 18 };
    case "age_over_21":
      return { type: "minimum_age", value: 21 };
    case "nationality":
      return code.length === 3 ? { type: "nationality", value: code } : null;
    case "residency":
      return code.length === 3 ? { type: "issuing_country", value: code } : null;
  }
};

/** The one sentence the UI must be able to say back to the subject, in their words. */
export const disclosureSentence = (attribute: MinimizedAttribute, reason: string, country?: string) => {
  const meta = ATTRIBUTE_META[attribute];
  const subject = meta.needsCountry ? `${meta.label} ${country?.toUpperCase() ?? "—"}` : meta.label;
  return `We asked only for "${subject}", because ${reason}; nothing else was disclosed.`;
};
