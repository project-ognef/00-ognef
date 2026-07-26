/**
 * The 0G model catalogue, read from the public GET /v1/models (no auth required).
 *
 * This exists so the attestation claim is checkable rather than asserted. The gateway is
 * OpenAI-compatible and also fronts models whose `verifiability` is null — those carry no
 * 0G attestation at all. Serving one of them under a "verified inference" banner would be
 * the exact dishonesty this product is against, so the catalogue is fetched and the chosen
 * model's verifiability, TEE type and verifier are surfaced next to every result.
 */
import { ogConfig } from "./config";

export type OgModel = {
  id: string;
  name: string;
  ownedBy: string | null;
  description: string | null;
  contextLength: number | null;
  /** "TeeML" for an attested model; null means no 0G attestation whatsoever. */
  verifiability: string | null;
  teeAttested: boolean;
  teeType: string | null;
  teeVerifier: string | null;
  providerCount: number | null;
};

type RawModel = {
  id?: unknown;
  name?: unknown;
  owned_by?: unknown;
  description?: unknown;
  context_length?: unknown;
  verifiability?: unknown;
  tee_attested?: unknown;
  tee_type?: unknown;
  tee_verifier?: unknown;
  provider_count?: unknown;
};

const CACHE_TTL_MS = 5 * 60 * 1000;

let cache: { fetchedAt: number; models: OgModel[] } | null = null;

const asString = (value: unknown): string | null => (typeof value === "string" && value.length > 0 ? value : null);
const asNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const normalise = (raw: RawModel): OgModel | null => {
  const id = asString(raw.id);
  if (!id) return null;

  return {
    id,
    name: asString(raw.name) ?? id,
    ownedBy: asString(raw.owned_by),
    description: asString(raw.description),
    contextLength: asNumber(raw.context_length),
    verifiability: asString(raw.verifiability),
    teeAttested: raw.tee_attested === true,
    teeType: asString(raw.tee_type),
    teeVerifier: asString(raw.tee_verifier),
    providerCount: asNumber(raw.provider_count),
  };
};

/** A model may only back an evidence claim when 0G itself reports it as attested. */
export const isAttested = (model: OgModel | null | undefined): boolean =>
  Boolean(model && model.teeAttested && model.verifiability);

export type ModelCatalogue = { models: OgModel[]; fetchedAt: string; cached: boolean };

export const fetchModels = async (force = false): Promise<ModelCatalogue> => {
  if (!force && cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
    return { models: cache.models, fetchedAt: new Date(cache.fetchedAt).toISOString(), cached: true };
  }

  const response = await fetch(`${ogConfig.baseUrl}/models`, {
    headers: { accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`0G model catalogue returned ${response.status}`);

  const body = (await response.json()) as { data?: RawModel[] };
  const models = (body.data ?? []).map(normalise).filter((model): model is OgModel => model !== null);

  cache = { fetchedAt: Date.now(), models };
  return { models, fetchedAt: new Date(cache.fetchedAt).toISOString(), cached: false };
};

/** Returns null when the catalogue does not list the id, which is itself a refusal reason. */
export const findModel = async (id: string): Promise<OgModel | null> => {
  const { models } = await fetchModels();
  const match = models.find(model => model.id === id);
  if (match) return match;

  // A cold-cache miss can also mean the catalogue moved on; re-read once before refusing.
  const refreshed = await fetchModels(true);
  return refreshed.models.find(model => model.id === id) ?? null;
};

export const attestedModels = async (): Promise<OgModel[]> => {
  const { models } = await fetchModels();
  return models.filter(isAttested);
};

export const defaultModelRef = () => ogConfig.modelRef;
