import {
	CHEAP_UTILITY_MAX_COST,
	CHEAP_UTILITY_MIN_INTEL,
	FREE_MODEL_MIN_INTELLIGENCE,
	FRONTIER_TOP_N,
	MAX_CHAIN_LENGTH,
	MAX_MODELS_PER_PROVIDER,
	MAX_VARIANTS_PER_FAMILY,
	PREMIUM_TOP_N,
} from "./config.js";
import { assignTiers, costEfficiency } from "./frontier.js";
import type {
	Change,
	ModelRegistry,
	Orchestrator,
	Profile,
	ProfileStrategy,
	RoutingConfig,
	RoutingTier,
	ScatterPoint,
	ShortlistReason,
	ShortlistResult,
	Thresholds,
	TierName,
	TrackedModel,
} from "./types.js";

const TIER_NAMES: TierName[] = ["simple", "medium", "complex", "reasoning", "premium"];

// ============================================================
// Shortlist pipeline (6 stages)
// ============================================================

/**
 * Run the 6-stage shortlist pipeline to select ~35-40 models from the full registry.
 * Only shortlisted models appear in routing chains.
 */
export function buildShortlist(points: ScatterPoint[], pareto: ScatterPoint[]): ShortlistResult {
	const shortlisted = new Map<string, ShortlistReason>();
	const pointBySlug = new Map(points.map((p) => [p.slug, p]));

	// Stage 1: Pareto frontier (always shortlisted)
	for (const p of pareto) {
		shortlisted.set(p.slug, "pareto");
	}

	// Stage 2: Frontier models (top N by intelligence)
	const byIntel = [...points].sort((a, b) => b.intelligenceIndex - a.intelligenceIndex);
	for (const p of byIntel.slice(0, FRONTIER_TOP_N)) {
		if (!shortlisted.has(p.slug)) {
			shortlisted.set(p.slug, "frontier_top15");
		}
	}

	// Stage 3: Cheap utility models (cost <= $0.50, intel >= 20)
	for (const p of points) {
		if (shortlisted.has(p.slug)) continue;
		if (p.blendedCost <= CHEAP_UTILITY_MAX_COST && p.intelligenceIndex >= CHEAP_UTILITY_MIN_INTEL) {
			shortlisted.set(p.slug, "cheap_utility");
		}
	}

	// Stage 4: Provider representation (best model per provider not already shortlisted)
	const providerBest = new Map<string, ScatterPoint>();
	for (const p of byIntel) {
		if (shortlisted.has(p.slug)) continue;
		if (!providerBest.has(p.provider)) {
			providerBest.set(p.provider, p);
		}
	}
	for (const [, p] of providerBest) {
		shortlisted.set(p.slug, "provider_diversity");
	}

	// Stage 5: Variant dedup (prune within shortlist)
	deduplicateVariants(shortlisted, pointBySlug);

	// Stage 6: Provider cap (max N per provider)
	applyProviderCap(shortlisted, pointBySlug);

	// Build rejected map
	const rejected = new Map<string, ShortlistReason>();
	for (const p of points) {
		if (!shortlisted.has(p.slug)) {
			rejected.set(p.slug, "not_selected");
		}
	}

	return { shortlisted, rejected };
}

/**
 * Stage 5: Group by family (provider + longest common slug prefix),
 * keep max 3 per family: highest-intel, best cost-efficiency, specialized (thinking/codex).
 */
function deduplicateVariants(shortlisted: Map<string, ShortlistReason>, pointBySlug: Map<string, ScatterPoint>): void {
	const families = groupByFamily(shortlisted, pointBySlug);

	for (const [, slugs] of families) {
		if (slugs.length <= MAX_VARIANTS_PER_FAMILY) continue;

		const models = resolvePoints(slugs, pointBySlug);
		const keepers = selectFamilyKeepers(models);

		for (const slug of slugs) {
			if (!keepers.has(slug)) shortlisted.delete(slug);
		}
	}
}

function groupByFamily(
	shortlisted: Map<string, ShortlistReason>,
	pointBySlug: Map<string, ScatterPoint>,
): Map<string, string[]> {
	const families = new Map<string, string[]>();
	for (const slug of shortlisted.keys()) {
		const p = pointBySlug.get(slug);
		if (!p) continue;
		const family = computeFamily(p.provider, slug);
		const group = families.get(family) ?? [];
		group.push(slug);
		families.set(family, group);
	}
	return families;
}

function resolvePoints(
	slugs: string[],
	pointBySlug: Map<string, ScatterPoint>,
): { slug: string; point: ScatterPoint }[] {
	const models: { slug: string; point: ScatterPoint }[] = [];
	for (const s of slugs) {
		const point = pointBySlug.get(s);
		if (point) models.push({ slug: s, point });
	}
	return models;
}

function selectFamilyKeepers(models: { slug: string; point: ScatterPoint }[]): Set<string> {
	const keepers = new Set<string>();

	// Highest intel
	models.sort((a, b) => b.point.intelligenceIndex - a.point.intelligenceIndex);
	if (models[0]) keepers.add(models[0].slug);

	// Best cost-efficiency
	models.sort((a, b) => costEfficiency(b.point) - costEfficiency(a.point));
	if (models[0]) keepers.add(models[0].slug);

	// Specialized: prefer thinking/codex variants
	const specialized = models.find(
		(m) => m.slug.includes("thinking") || m.slug.includes("codex") || m.slug.includes("reasoning"),
	);
	if (specialized) keepers.add(specialized.slug);

	// Fill to MAX_VARIANTS_PER_FAMILY by intel (already sorted by cost-eff, re-sort)
	models.sort((a, b) => b.point.intelligenceIndex - a.point.intelligenceIndex);
	for (const m of models) {
		if (keepers.size >= MAX_VARIANTS_PER_FAMILY) break;
		keepers.add(m.slug);
	}

	return keepers;
}

/**
 * Stage 6: No more than MAX_MODELS_PER_PROVIDER per provider.
 * Keep top N by intelligence.
 */
function applyProviderCap(shortlisted: Map<string, ShortlistReason>, pointBySlug: Map<string, ScatterPoint>): void {
	const byProvider = new Map<string, { slug: string; intel: number }[]>();
	for (const slug of shortlisted.keys()) {
		const p = pointBySlug.get(slug);
		if (!p) continue;
		const list = byProvider.get(p.provider) ?? [];
		list.push({ slug, intel: p.intelligenceIndex });
		byProvider.set(p.provider, list);
	}

	for (const [, models] of byProvider) {
		if (models.length <= MAX_MODELS_PER_PROVIDER) continue;
		models.sort((a, b) => b.intel - a.intel);
		for (const m of models.slice(MAX_MODELS_PER_PROVIDER)) {
			shortlisted.delete(m.slug);
		}
	}
}

/**
 * Compute family key from provider + slug.
 * Uses provider name + longest common prefix of the slug (up to first numeric/version segment).
 * e.g. "OpenAI:gpt-5" for gpt-5, gpt-5-2, gpt-5-mini, gpt-5-nano
 */
function computeFamily(provider: string, slug: string): string {
	// Split slug by hyphens, take prefix up to first purely numeric or version-like segment
	const parts = slug.split("-");
	const prefix: string[] = [];
	for (const part of parts) {
		// Stop at pure numbers (version segments), but keep if it's the first part
		if (prefix.length > 0 && /^\d+$/.test(part)) break;
		// Stop at version-like patterns (v2, v3, etc.) unless it's part of the model name
		if (prefix.length > 1 && /^v\d+$/.test(part)) break;
		prefix.push(part);
	}
	const familySlug = prefix.join("-") || slug;
	return `${provider}:${familySlug}`;
}

// ============================================================
// Registry building
// ============================================================

function applyPriceChange(
	existing: TrackedModel,
	fresh: ScatterPoint,
	slug: string,
	paretoSlugs: Set<string>,
	thresholds: Thresholds,
): TrackedModel {
	const tiers = assignTiers(fresh, thresholds).map(tierToNum);
	return {
		...existing,
		pricing: { inputPer1M: fresh.inputPer1M, outputPer1M: fresh.outputPer1M },
		blendedCostPer1M: fresh.blendedCost,
		onPareto: paretoSlugs.has(slug),
		tiers: tiers.length > 0 ? tiers : existing.tiers,
	};
}

function applyIntelligenceChange(
	existing: TrackedModel,
	fresh: ScatterPoint,
	slug: string,
	paretoSlugs: Set<string>,
	thresholds: Thresholds,
): TrackedModel {
	const tiers = assignTiers(fresh, thresholds).map(tierToNum);
	return {
		...existing,
		intelligence: {
			...existing.intelligence,
			index: fresh.intelligenceIndex,
			codingIndex: fresh.codingIndex,
			mathIndex: fresh.mathIndex,
		},
		onPareto: paretoSlugs.has(slug),
		tiers: tiers.length > 0 ? tiers : existing.tiers,
	};
}

/**
 * Apply changes to the model registry.
 * Returns an updated registry with changes applied.
 */
export function applyChanges(
	current: ModelRegistry,
	freshPoints: ScatterPoint[],
	freshPareto: ScatterPoint[],
	changes: Change[],
	thresholds: Thresholds,
): ModelRegistry {
	const freshBySlug = new Map(freshPoints.map((p) => [p.slug, p]));
	const paretoSlugs = new Set(freshPareto.map((p) => p.slug));
	const updated: ModelRegistry = {
		...current,
		lastUpdated: new Date().toISOString(),
		models: { ...current.models },
		excluded: { ...current.excluded },
	};

	for (const change of changes) {
		const slug = change.model;
		const fresh = freshBySlug.get(slug);
		const existing = updated.models[slug];

		switch (change.kind) {
			case "price_decrease":
			case "price_increase":
				if (existing && fresh) updated.models[slug] = applyPriceChange(existing, fresh, slug, paretoSlugs, thresholds);
				break;
			case "intelligence_change":
				if (existing && fresh)
					updated.models[slug] = applyIntelligenceChange(existing, fresh, slug, paretoSlugs, thresholds);
				break;
			case "new_model":
				if (fresh)
					updated.models[slug] = buildTrackedModel(
						fresh,
						assignTiers(fresh, thresholds).map(tierToNum),
						false,
						"candidate",
					);
				break;
			case "new_frontier_model":
				if (fresh)
					updated.models[slug] = buildTrackedModel(
						fresh,
						assignTiers(fresh, thresholds).map(tierToNum),
						true,
						"candidate",
					);
				break;
			case "model_unavailable":
				if (existing) updated.models[slug] = { ...existing, status: "unavailable" };
				break;
			case "frontier_shift":
				if (existing) updated.models[slug] = { ...existing, onPareto: paretoSlugs.has(slug) };
				break;
		}
	}

	return updated;
}

/**
 * Build the full model registry from scratch (first run or full rebuild).
 */
export function buildRegistry(
	points: ScatterPoint[],
	pareto: ScatterPoint[],
	thresholds: Thresholds,
	shortlist: ShortlistResult,
): ModelRegistry {
	const paretoSlugs = new Set(pareto.map((p) => p.slug));
	const models: Record<string, TrackedModel> = {};

	for (const p of points) {
		const tiers = assignTiers(p, thresholds).map(tierToNum);
		const reason = shortlist.shortlisted.get(p.slug) ?? shortlist.rejected.get(p.slug) ?? "not_selected";
		const isShortlisted = shortlist.shortlisted.has(p.slug);
		models[p.slug] = buildTrackedModel(p, tiers, paretoSlugs.has(p.slug), "active", isShortlisted, reason);
	}

	return {
		version: 2,
		lastUpdated: new Date().toISOString(),
		source: "artificialanalysis.ai",
		baseline: { inputPer1M: 5.0, outputPer1M: 25.0, model: "claude-opus-4.5" },
		models,
		excluded: {},
	};
}

/**
 * Annotate an existing registry with shortlist data.
 */
export function annotateShortlist(registry: ModelRegistry, shortlist: ShortlistResult): ModelRegistry {
	const models = { ...registry.models };
	for (const [slug, model] of Object.entries(models)) {
		const reason = shortlist.shortlisted.get(slug) ?? shortlist.rejected.get(slug) ?? "not_selected";
		const isShortlisted = shortlist.shortlisted.has(slug);
		models[slug] = { ...model, shortlisted: isShortlisted, shortlistReason: reason };
	}
	return { ...registry, models };
}

// ============================================================
// Tier-specific ranking
// ============================================================

/**
 * Rank models for a specific tier using the tier-appropriate strategy.
 * - simple: cost ascending (cheapest first)
 * - medium: cost-efficiency (intel/dollar), Pareto first
 * - complex: intelligence descending, then cost-efficiency
 * - reasoning: math index descending, then intelligence
 * - premium: intelligence descending only
 */
function rankForTier(candidates: ScatterPoint[], tierName: TierName, paretoSlugs: Set<string>): string[] {
	const sorted = [...candidates];

	switch (tierName) {
		case "simple":
			sorted.sort((a, b) => a.blendedCost - b.blendedCost);
			break;

		case "medium":
			sorted.sort((a, b) => {
				const aPar = paretoSlugs.has(a.slug) ? 0 : 1;
				const bPar = paretoSlugs.has(b.slug) ? 0 : 1;
				if (aPar !== bPar) return aPar - bPar;
				return costEfficiency(b) - costEfficiency(a);
			});
			break;

		case "complex":
			sorted.sort((a, b) => {
				// Primary: intelligence descending
				if (b.intelligenceIndex !== a.intelligenceIndex) {
					return b.intelligenceIndex - a.intelligenceIndex;
				}
				// Tiebreak: cost-efficiency
				return costEfficiency(b) - costEfficiency(a);
			});
			break;

		case "reasoning":
			sorted.sort((a, b) => {
				// Primary: math index descending
				const aMath = a.mathIndex ?? 0;
				const bMath = b.mathIndex ?? 0;
				if (bMath !== aMath) return bMath - aMath;
				// Tiebreak: intelligence
				return b.intelligenceIndex - a.intelligenceIndex;
			});
			break;

		case "premium":
			sorted.sort((a, b) => b.intelligenceIndex - a.intelligenceIndex);
			break;
	}

	return sorted.map((s) => s.slug);
}

// ============================================================
// Provider diversity constraint
// ============================================================

/**
 * Enforce provider diversity in a fallback chain:
 * - Primary is unconstrained (best model wins)
 * - First fallback MUST be from a different provider than primary
 * - No more than 2 consecutive models from the same provider
 */
function enforceProviderDiversity(chain: string[], pointBySlug: Map<string, ScatterPoint>): string[] {
	const first = chain[0];
	if (chain.length <= 1 || !first) return chain;

	const result = [first];
	const remaining = chain.slice(1);
	const used = new Set([first]);

	const providerOf = (slug: string): string => pointBySlug.get(slug)?.provider ?? "";

	const lastProvider = (offset: number): string => {
		const idx = result.length - offset;
		return idx >= 0 ? providerOf(result[idx] ?? "") : "";
	};

	// First fallback must be different provider than primary
	const primaryProvider = providerOf(first);
	const diffProviderIdx = remaining.findIndex((s) => providerOf(s) !== primaryProvider);
	if (diffProviderIdx > 0) {
		const swapped = remaining[diffProviderIdx];
		remaining.splice(diffProviderIdx, 1);
		if (swapped) remaining.unshift(swapped);
	}

	// Walk remaining, enforcing no 3 consecutive same-provider
	for (const slug of remaining) {
		if (used.has(slug)) continue;

		const prev1 = lastProvider(1);
		const prev2 = lastProvider(2);
		const current = providerOf(slug);

		if (current === prev1 && current === prev2) {
			continue;
		}

		result.push(slug);
		used.add(slug);
	}

	// Try to add any skipped models at the end if they won't violate the constraint
	for (const slug of remaining) {
		if (used.has(slug)) continue;
		const prev1 = lastProvider(1);
		const prev2 = lastProvider(2);
		const current = providerOf(slug);
		if (!(current === prev1 && current === prev2)) {
			result.push(slug);
			used.add(slug);
		}
	}

	return result;
}

// ============================================================
// Orchestrator selection
// ============================================================

/**
 * Select orchestrator: highest-intelligence model overall.
 * Fallback: highest-intelligence model from a different provider.
 */
export function selectOrchestrator(points: ScatterPoint[]): Orchestrator {
	const sorted = [...points].sort((a, b) => b.intelligenceIndex - a.intelligenceIndex);
	const primary = sorted[0];
	if (!primary) return { model: "", fallback: "" };

	const fallback = sorted.find((p) => p.provider !== primary.provider);
	return {
		model: primary.slug,
		fallback: fallback?.slug ?? sorted[1]?.slug ?? "",
	};
}

// ============================================================
// Profile generation
// ============================================================

/**
 * Generate profile chains for all profiles based on shortlisted models and thresholds.
 * Only shortlisted models are eligible for routing chains.
 */
export function generateProfiles(
	points: ScatterPoint[],
	pareto: ScatterPoint[],
	thresholds: Thresholds,
	shortlist: ShortlistResult,
): Profile[] {
	const paretoSlugs = new Set(pareto.map((p) => p.slug));
	const shortlistedPoints = points.filter((p) => shortlist.shortlisted.has(p.slug));

	return [
		generateTierProfile("auto", "cost_efficiency", shortlistedPoints, paretoSlugs, thresholds, {}),
		generateTierProfile("eco", "minimize_cost", shortlistedPoints, paretoSlugs, thresholds, {
			costRelax: 0.2,
			intelRelax: 0.2,
		}),
		generateTierProfile("premium", "maximize_intelligence", shortlistedPoints, paretoSlugs, thresholds, {}),
		generateTierProfile("agentic", "agentic", shortlistedPoints, paretoSlugs, thresholds, {}),
		generateFreeProfile(shortlistedPoints),
	];
}

function generateTierProfile(
	name: string,
	strategy: ProfileStrategy,
	points: ScatterPoint[],
	paretoSlugs: Set<string>,
	thresholds: Thresholds,
	opts: { costRelax?: number; intelRelax?: number },
): Profile {
	const descriptions: Record<string, string> = {
		auto: "Tier-appropriate routing. Each tier uses its own ranking strategy.",
		eco: "Cost-optimized routing. Relaxed intelligence thresholds for maximum savings.",
		premium: "Best quality per tier. No cost ceiling.",
		agentic: "Optimized for autonomous multi-step workflows. Weights coding index and tool-use capability.",
	};

	const pointBySlug = new Map(points.map((p) => [p.slug, p]));
	const tiers: Record<TierName, string[]> = {
		simple: [],
		medium: [],
		complex: [],
		reasoning: [],
		premium: [],
	};

	for (const tierName of TIER_NAMES) {
		const thresh = thresholds.tiers[tierName];
		if (!thresh) continue;

		const candidates = filterForTier(points, tierName, thresh, opts);

		// For "auto" profile, use tier-specific ranking
		// For other profiles, use the profile's strategy
		let ranked: string[];
		if (strategy === "cost_efficiency") {
			ranked = rankForTier(candidates, tierName, paretoSlugs);
		} else {
			ranked = rankForStrategy(candidates, strategy, paretoSlugs);
		}

		// Apply provider diversity constraint
		const diverse = enforceProviderDiversity(ranked, pointBySlug);
		tiers[tierName] = diverse.slice(0, MAX_CHAIN_LENGTH);
	}

	return { name, description: descriptions[name] ?? "", strategy, tiers };
}

function generateFreeProfile(points: ScatterPoint[]): Profile {
	const freeModels = points
		.filter((p) => p.blendedCost === 0 && p.intelligenceIndex >= FREE_MODEL_MIN_INTELLIGENCE)
		.sort((a, b) => b.intelligenceIndex - a.intelligenceIndex)
		.map((p) => p.slug);

	// Fallback: include any free model even below threshold
	const allFree = points
		.filter((p) => p.blendedCost === 0)
		.sort((a, b) => b.intelligenceIndex - a.intelligenceIndex)
		.map((p) => p.slug);

	const chain = freeModels.length > 0 ? freeModels : allFree;

	return {
		name: "free",
		description: "Emergency/demo mode. Free models only.",
		strategy: "free_only",
		tiers: {
			simple: chain.slice(0, MAX_CHAIN_LENGTH),
			medium: chain.slice(0, MAX_CHAIN_LENGTH),
			complex: chain.slice(0, MAX_CHAIN_LENGTH),
			reasoning: chain.slice(0, MAX_CHAIN_LENGTH),
			premium: chain.slice(0, MAX_CHAIN_LENGTH),
		},
	};
}

function filterForTier(
	points: ScatterPoint[],
	tierName: TierName,
	thresh: { maxBlendedCost: number | null; minIntelligence: number | null; minMathIndex?: number | null },
	opts: { costRelax?: number; intelRelax?: number },
): ScatterPoint[] {
	const costRelax = opts.costRelax ?? 0;
	const intelRelax = opts.intelRelax ?? 0;

	// For premium tier, additionally require top N by intelligence
	let premiumTopSlugs: Set<string> | null = null;
	if (tierName === "premium") {
		const sorted = [...points].sort((a, b) => b.intelligenceIndex - a.intelligenceIndex);
		premiumTopSlugs = new Set(sorted.slice(0, PREMIUM_TOP_N).map((p) => p.slug));
	}

	return points.filter((p) => {
		if (thresh.maxBlendedCost != null) {
			const adjustedMax = thresh.maxBlendedCost * (1 + costRelax);
			if (p.blendedCost > adjustedMax) return false;
		}
		if (thresh.minIntelligence != null) {
			const adjustedMin = thresh.minIntelligence * (1 - intelRelax);
			if (p.intelligenceIndex < adjustedMin) return false;
		}
		if (tierName === "reasoning" && thresh.minMathIndex != null) {
			const adjustedMin = thresh.minMathIndex * (1 - intelRelax);
			if (p.mathIndex == null || p.mathIndex < adjustedMin) return false;
		}
		if (premiumTopSlugs && !premiumTopSlugs.has(p.slug)) return false;
		return true;
	});
}

function rankForStrategy(candidates: ScatterPoint[], strategy: ProfileStrategy, paretoSlugs: Set<string>): string[] {
	const sorted = [...candidates];

	switch (strategy) {
		case "minimize_cost":
			sorted.sort((a, b) => a.blendedCost - b.blendedCost);
			break;

		case "maximize_intelligence":
			sorted.sort((a, b) => b.intelligenceIndex - a.intelligenceIndex);
			break;

		case "agentic":
			// Weight coding index heavily, then intelligence
			sorted.sort((a, b) => {
				const aScore = (a.codingIndex ?? 0) * 2 + a.intelligenceIndex;
				const bScore = (b.codingIndex ?? 0) * 2 + b.intelligenceIndex;
				return bScore - aScore;
			});
			break;

		case "cost_efficiency":
			sorted.sort((a, b) => {
				const aPar = paretoSlugs.has(a.slug) ? 0 : 1;
				const bPar = paretoSlugs.has(b.slug) ? 0 : 1;
				if (aPar !== bPar) return aPar - bPar;
				return costEfficiency(b) - costEfficiency(a);
			});
			break;

		case "free_only":
			break;
	}

	return sorted.map((s) => s.slug);
}

function tierToNum(tier: TierName): number {
	const map: Record<TierName, number> = { simple: 1, medium: 2, complex: 3, reasoning: 4, premium: 5 };
	return map[tier];
}

/**
 * Generate the routing config from a profile + orchestrator.
 * First model in each tier = primary, rest = fallback chain.
 * This is the file a router implementation consumes directly.
 */
export function generateRoutingConfig(profile: Profile, orchestrator: Orchestrator): RoutingConfig {
	const tiers = {} as Record<TierName, RoutingTier>;
	for (const tierName of TIER_NAMES) {
		const chain = profile.tiers[tierName] ?? [];
		tiers[tierName] = {
			primary: chain[0] ?? "",
			fallback: chain.slice(1),
		};
	}
	return {
		profile: profile.name,
		generatedAt: new Date().toISOString(),
		orchestrator,
		tiers,
	};
}

function buildTrackedModel(
	p: ScatterPoint,
	tiers: number[],
	onPareto: boolean,
	status: "active" | "candidate",
	shortlisted = false,
	shortlistReason: ShortlistReason = "not_selected",
): TrackedModel {
	return {
		provider: p.provider,
		pricing: { inputPer1M: p.inputPer1M, outputPer1M: p.outputPer1M },
		blendedCostPer1M: p.blendedCost,
		intelligence: {
			index: p.intelligenceIndex,
			codingIndex: p.codingIndex,
			mathIndex: p.mathIndex,
			mmluPro: null,
			gpqa: null,
		},
		performance: {
			outputTokensPerSec: p.speed,
			ttftSeconds: p.latency,
		},
		contextWindow: null,
		maxOutput: null,
		tiers,
		onPareto,
		status,
		shortlisted,
		shortlistReason,
	};
}
