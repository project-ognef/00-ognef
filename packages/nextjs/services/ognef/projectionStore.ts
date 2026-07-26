import { buildSeedGraph } from "./seed";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  CapabilityToken,
  Edge,
  Entity,
  EntityKind,
  NetworkScan,
  Passport,
  PaymentEvent,
  PersonaMode,
  Session,
  TrustStatus,
  Verification,
} from "~~/types/ognef";

/**
 * The Trust Atlas projection.
 *
 * Per the architecture, the graph is a rebuildable read model, never the
 * canonical source of authority — losing it loses a view, not an
 * authorization. Today it is held client-side; the chain-native build replaces
 * the backing store with a replay of the Hedera Consensus Service topic while
 * keeping this exact shape, so no consumer has to change.
 */

const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
const now = () => new Date().toISOString();

export type OgnefProjection = {
  entities: Entity[];
  edges: Edge[];
  passports: Passport[];
  verifications: Verification[];
  capabilityTokens: CapabilityToken[];
  sessions: Session[];
  payments: PaymentEvent[];
  scans: NetworkScan[];
  persona: PersonaMode;
  seeded: boolean;
};

export type OgnefActions = {
  seed: () => void;
  reset: () => void;
  setPersona: (persona: PersonaMode) => void;

  createEntity: (input: {
    kind: EntityKind;
    name: string;
    description?: string;
    tags?: string[];
    trust?: TrustStatus;
    parentId?: string | null;
    metadata?: Record<string, unknown>;
  }) => Entity;
  setEntityTrust: (id: string, trust: TrustStatus) => void;
  removeEntity: (id: string) => void;

  linkEntities: (input: { srcId: string; dstId: string; kind: Edge["kind"]; label?: string; weight?: number }) => Edge;

  addVerification: (verification: Omit<Verification, "id" | "verifiedAt"> & { verifiedAt?: string }) => Verification;
  addPassport: (passport: Omit<Passport, "id" | "issuedAt"> & { issuedAt?: string }) => Passport;
  addCapabilityToken: (token: Omit<CapabilityToken, "id" | "createdAt"> & { createdAt?: string }) => CapabilityToken;
  revokeCapabilityToken: (id: string) => void;
  addSession: (session: Omit<Session, "id" | "createdAt"> & { createdAt?: string }) => Session;
  updateSession: (id: string, patch: Partial<Session>) => void;
  addPayment: (payment: Omit<PaymentEvent, "id" | "createdAt"> & { createdAt?: string }) => PaymentEvent;
  addScan: (scan: Omit<NetworkScan, "id" | "scannedAt"> & { scannedAt?: string }) => NetworkScan;
};

const EMPTY: OgnefProjection = {
  entities: [],
  edges: [],
  passports: [],
  verifications: [],
  capabilityTokens: [],
  sessions: [],
  payments: [],
  scans: [],
  persona: "b2c",
  seeded: false,
};

export const useOgnefStore = create<OgnefProjection & OgnefActions>()(
  persist(
    (set, get) => ({
      ...EMPTY,

      seed: () => {
        if (get().seeded) return;
        const { entities, edges } = buildSeedGraph();
        set({ entities, edges, seeded: true });
      },

      reset: () => {
        const { entities, edges } = buildSeedGraph();
        set({ ...EMPTY, entities, edges, seeded: true });
      },

      setPersona: persona => set({ persona }),

      createEntity: input => {
        const timestamp = now();
        const entity: Entity = {
          id: newId(input.kind === "human" ? "hum" : input.kind === "agent" ? "agt" : "dev"),
          kind: input.kind,
          name: input.name,
          handle: null,
          description: input.description ?? null,
          tags: input.tags ?? [],
          trust: input.trust ?? "observed",
          parentId: input.parentId ?? null,
          metadata: input.metadata ?? {},
          isRoot: false,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        set(state => ({ entities: [...state.entities, entity] }));
        return entity;
      },

      setEntityTrust: (id, trust) =>
        set(state => ({
          entities: state.entities.map(entity => (entity.id === id ? { ...entity, trust, updatedAt: now() } : entity)),
        })),

      removeEntity: id =>
        set(state => ({
          entities: state.entities.filter(entity => entity.id !== id),
          edges: state.edges.filter(edge => edge.srcId !== id && edge.dstId !== id),
        })),

      linkEntities: input => {
        const edge: Edge = {
          id: newId("edg"),
          srcId: input.srcId,
          dstId: input.dstId,
          kind: input.kind,
          weight: input.weight ?? 1,
          label: input.label ?? input.kind,
          metadata: {},
          createdAt: now(),
        };
        set(state => ({ edges: [...state.edges, edge] }));
        return edge;
      },

      addVerification: input => {
        const verification: Verification = { ...input, id: newId("evd"), verifiedAt: input.verifiedAt ?? now() };
        set(state => ({ verifications: [verification, ...state.verifications] }));
        return verification;
      },

      addPassport: input => {
        const passport: Passport = { ...input, id: newId("pas"), issuedAt: input.issuedAt ?? now() };
        set(state => ({ passports: [passport, ...state.passports] }));
        return passport;
      },

      addCapabilityToken: input => {
        const token: CapabilityToken = { ...input, id: newId("man"), createdAt: input.createdAt ?? now() };
        set(state => ({ capabilityTokens: [token, ...state.capabilityTokens] }));
        return token;
      },

      revokeCapabilityToken: id =>
        set(state => ({
          capabilityTokens: state.capabilityTokens.map(token =>
            token.id === id ? { ...token, revokedAt: now() } : token,
          ),
        })),

      addSession: input => {
        const session: Session = { ...input, id: newId("ses"), createdAt: input.createdAt ?? now() };
        set(state => ({ sessions: [session, ...state.sessions] }));
        return session;
      },

      updateSession: (id, patch) =>
        set(state => ({
          sessions: state.sessions.map(session => (session.id === id ? { ...session, ...patch } : session)),
        })),

      addPayment: input => {
        const payment: PaymentEvent = { ...input, id: newId("pay"), createdAt: input.createdAt ?? now() };
        set(state => ({ payments: [payment, ...state.payments] }));
        return payment;
      },

      addScan: input => {
        const scan: NetworkScan = { ...input, id: newId("scn"), scannedAt: input.scannedAt ?? now() };
        set(state => ({ scans: [scan, ...state.scans] }));
        return scan;
      },
    }),
    { name: "ognef-projection" },
  ),
);
