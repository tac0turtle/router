// --- Artificial Analysis API response types ---

export interface AAModelCreator {
	id: string;
	name: string;
	slug: string;
}

export interface AAEvaluations {
	artificial_analysis_intelligence_index: number | null;
	artificial_analysis_coding_index: number | null;
	artificial_analysis_math_index: number | null;
	mmlu_pro: number | null;
	gpqa: number | null;
	hle: number | null;
	livecodebench: number | null;
	scicode: number | null;
	math_500: number | null;
	aime: number | null;
}

export interface AAPricing {
	price_1m_blinded_3_to_1: number | null;
	price_1m_input_tokens: number | null;
	price_1m_output_tokens: number | null;
}

export interface AAModel {
	id: string;
	name: string;
	slug: string;
	model_creator: AAModelCreator;
	evaluations: AAEvaluations;
	pricing: AAPricing;
	median_output_tokens_per_second: number | null;
	median_time_to_first_token_seconds: number | null;
	median_time_to_first_answer_token: number | null;
}

export interface AAResponse {
	status: number;
	data: AAModel[];
}

// --- Internal model representation ---

export interface ModelIntelligence {
	index: number | null;
	codingIndex: number | null;
	mathIndex: number | null;
	mmluPro: number | null;
	gpqa: number | null;
}

export interface ModelPerformance {
	outputTokensPerSec: number | null;
	ttftSeconds: number | null;
}

export interface ModelPricing {
	inputPer1M: number;
	outputPer1M: number;
}

export type ModelStatus = "active" | "candidate" | "unavailable";

export type ShortlistReason =
	| "pareto"
	| "frontier_top15"
	| "cheap_utility"
	| "provider_diversity"
	| `redundant_variant_of:${string}`
	| `provider_cap:${string}`
	| "not_selected";

export interface TrackedModel {
	provider: string;
	pricing: ModelPricing;
	blendedCostPer1M: number;
	intelligence: ModelIntelligence;
	performance: ModelPerformance;
	contextWindow: number | null;
	maxOutput: number | null;
	tiers: number[];
	onPareto: boolean;
	status: ModelStatus;
	shortlisted: boolean;
	shortlistReason: ShortlistReason;
}

export interface ExcludedModel {
	reason: string;
}

export interface ModelRegistry {
	version: number;
	lastUpdated: string | null;
	source: string;
	baseline: { inputPer1M: number; outputPer1M: number; model: string };
	models: Record<string, TrackedModel>;
	excluded: Record<string, ExcludedModel>;
}

// --- Profiles ---

export type TierName = "simple" | "medium" | "complex" | "reasoning" | "premium";

export type ProfileStrategy = "cost_efficiency" | "minimize_cost" | "maximize_intelligence" | "agentic" | "free_only";

export interface Profile {
	name: string;
	description: string;
	strategy: ProfileStrategy;
	tiers: Record<TierName, string[]>;
}

// --- Routing config (consumed by router implementations) ---

export interface Orchestrator {
	model: string;
	fallback: string;
}

export interface RoutingTier {
	primary: string;
	fallback: string[];
}

export interface RoutingConfig {
	profile: string;
	generatedAt: string;
	orchestrator: Orchestrator;
	tiers: Record<TierName, RoutingTier>;
}

// --- Thresholds ---

export interface TierThreshold {
	maxBlendedCost: number | null;
	minIntelligence: number | null;
	minMathIndex?: number | null;
}

export interface Thresholds {
	tiers: Record<TierName, TierThreshold>;
}

// --- Shortlist pipeline ---

export interface ShortlistEntry {
	slug: string;
	reason: ShortlistReason;
}

export interface ShortlistResult {
	shortlisted: Map<string, ShortlistReason>;
	rejected: Map<string, ShortlistReason>;
}

// --- Frontier analysis ---

export interface ScatterPoint {
	slug: string;
	name: string;
	provider: string;
	blendedCost: number;
	intelligenceIndex: number;
	codingIndex: number | null;
	mathIndex: number | null;
	speed: number | null;
	latency: number | null;
	inputPer1M: number;
	outputPer1M: number;
}

// --- Diff / comparison ---

export type ChangeKind =
	| "price_decrease"
	| "price_increase"
	| "intelligence_change"
	| "new_model"
	| "new_frontier_model"
	| "model_unavailable"
	| "frontier_shift"
	| "chain_reorder";

export interface Change {
	kind: ChangeKind;
	model: string;
	details: string;
	delta?: number;
}

// --- CLI ---

export type RunMode = "explore" | "dry-run" | "save";
