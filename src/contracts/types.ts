/**
 * CONTRATS PARTAGÉS — la seule source de vérité entre M1 (moteur), M2 (analyse), M3 (produit/argent).
 * Règle d'équipe : un changement ici = accord des 3 + message Discord. Ajouter des champs optionnels
 * est toléré ; renommer/supprimer ne l'est pas sans accord.
 * Spécification : docs/ARCHITECTURE.md et docs/context/Ideas_Tom.md §1.6, §1.10, §★.3
 */

// ---------- Commun ----------

/** Coût réel d'une opération, pour le panneau de marge et le métabolisme de Prospector. */
export interface Cost {
  keenableCredits: number; // champ `usage` Keenable (1 crédit = 0,004 USD)
  keenableUsd: number;
  llmUsd: number;
  totalUsd: number;
}

/** Étape streamée vers l'UI (SSE). Le log en direct est un atout démo. */
export interface TraceStep {
  traceId: string;
  at: string; // ISO 8601
  kind: "variants" | "window" | "candidates" | "proof" | "links" | "mutations" | "r0" | "done" | "error";
  message: string; // lisible par un humain, affiché tel quel
  data?: unknown;
}

export type OnStep = (step: TraceStep) => void;

/** Typologie des communautés pour la carte d'épidémie. */
export type Community =
  | "personal_blog"
  | "forum"
  | "hn_reddit"
  | "tech_media"
  | "mainstream_media"
  | "company"
  | "academic"
  | "other";

export interface Page {
  url: string;
  domain: string;
  title: string;
  snippet: string;
  publishedAt: string | null; // Keenable published_at
  acquiredAt: string | null; // Keenable acquired_at
}

// ---------- M1 — Moteur de trace ----------

export interface TraceRequest {
  idea: string;
  months?: number; // défaut 24
}

export interface CurvePoint {
  windowStart: string;
  windowEnd: string;
  domains: number; // domaines distincts OBSERVÉS (top-50 Keenable, c'est un indicateur, pas un total)
  newDomains: string[];
  byCommunity?: Partial<Record<Community, number>>; // rempli par M2
}

export interface PatientZero {
  page: Page;
  proof: "time_machine" | "unverified";
  proofAsOf?: string; // as_of utilisé pour la preuve
  excerpt: string;
}

export interface CitationEdge {
  from: string; // url
  to: string; // url (ou url hors index)
  outOfIndex?: boolean; // « source citée hors index » (tweet, podcast…)
}

/** Sortie de M1, entrée de M2. */
export interface TraceResult {
  traceId: string;
  idea: string;
  variants: string[];
  query: string;
  curve: CurvePoint[];
  pages: Page[];
  patientZero: PatientZero | null;
  citations: CitationEdge[];
  cost: Cost;
  createdAt: string;
  cached: boolean;
}

// ---------- M2 — Analyse ----------

export interface GraphNode {
  id: string; // domain
  firstSeen: string;
  community: Community;
  pages: number;
}

export interface Mutation {
  month: string; // YYYY-MM
  definition: string;
  pages: number;
}

export interface R0 {
  score: number; // 0-10, RESSEMBLANCE à une épidémie de référence, pas une prédiction
  nearestReference: string; // ex. "vibe coding"
  day: number; // « au même stade que <ref> au jour N »
  features: CurveFeatures;
}

export interface CurveFeatures {
  logGrowth: number;
  communityEntropy: number;
  mainstreamWeek: number | null;
  acceleration: number;
}

export interface Analysis {
  traceId: string;
  graph: { nodes: GraphNode[]; edges: CitationEdge[] };
  mutations: Mutation[];
  r0: R0 | null;
  cost: Cost;
}

export interface EmergingCandidate {
  term: string;
  r0: R0;
  firstSeen: string;
  curve: CurvePoint[];
  sources: string[];
}

/** Rapport complet servi par l'API et vendu par Prospector. */
export interface Report {
  trace: TraceResult;
  analysis: Analysis;
}

// ---------- M3 — Argent (CREEM) ----------

export interface Account {
  id: string; // notre id interne
  creemCustomerId?: string;
  creemCreditsAccountId?: string;
  email?: string;
  kind: "human" | "agent" | "prospector";
}

export interface ChargeResult {
  ok: boolean;
  remaining?: string; // les montants CREEM credits sont des strings
  checkoutUrl?: string; // présent si solde insuffisant → l'API renvoie 402
}

/** Corps du 402 renvoyé aux humains comme aux agents. */
export interface PaymentRequired {
  error: "insufficient_credits";
  checkout_url: string;
}

// ---------- Prospector ----------

export type ProspectorAction =
  | { type: "explore"; sector: string }
  | { type: "trace"; idea: string }
  | { type: "publish_report"; idea: string; priceCents: number }
  | { type: "reprice"; productId: string; priceCents: number }
  | { type: "announce"; message: string }
  | { type: "rest" };

export interface ProspectorState {
  lifeCents: number;
  alive: boolean;
  location: string;
  bornAt: string;
  products: { productId: string; idea: string; priceCents: number; sales: number }[];
  journal: { at: string; thought: string; action?: ProspectorAction; deltaCents?: number }[];
  ledger: { revenueCents: number; keenableCents: number; llmCents: number; existenceCents: number };
}
