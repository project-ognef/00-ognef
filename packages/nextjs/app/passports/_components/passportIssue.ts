/**
 * Ambiguous glyphs (I, L, O, 0, 1) are excluded: a passport number is read off
 * a robot chassis label and typed back in by a border operator.
 */
const PASSPORT_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const JURISDICTION_PRESETS = ["US-CA", "US-NY", "EU-DE", "EU-FR", "EU-PT", "UK", "AE-DU", "SG", "JP"];

export const SCOPE_PRESETS = [
  "logistics.short-haul",
  "logistics.long-haul",
  "inspection.readonly",
  "delivery.last-mile",
  "survey.aerial",
  "maintenance.onsite",
];

export const PASSPORT_VALIDITY_MS = 365 * 24 * 3600 * 1000;

export const PASSPORT_ISSUER = "Ognef Registry";

export const generatePassportNumber = () =>
  "OG-" +
  Array.from({ length: 8 }, () => PASSPORT_ALPHABET[Math.floor(Math.random() * PASSPORT_ALPHABET.length)]).join("");

/**
 * No HTS mint happens in this build. The id is shaped like a Hedera token id so
 * the surface reads true, and every place it is shown carries a simulated tag.
 */
export const simulatedHederaTokenId = () => `0.0.${Math.floor(4_000_000 + Math.random() * 900_000)}`;

export const isoDate = (value?: string | null) => (value ? value.slice(0, 10) : "—");

export const truncateMiddle = (value: string, head = 10, tail = 6) =>
  value.length <= head + tail + 1 ? value : `${value.slice(0, head)}…${value.slice(-tail)}`;
