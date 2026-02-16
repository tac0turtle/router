import { FREE_MODEL_MIN_INTELLIGENCE, MAX_CHAIN_LENGTH } from "./config.js";
import { assignTiers, costEfficiency } from "./frontier.js";
import type {
	Change,
	ModelRegistry,
	Profile,
	ProfileStrategy,
	RoutingConfig,
	RoutingTier,
	ScatterPoint,
	Thresholds,
	TierName,
	TrackedModel,
} from "./types.js";

const TIER_NAMES: TierName[] = ["simple", "medium", "complex", "reasoning", "premium"];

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
export function buildRegistry(points: ScatterPoint[], pareto: ScatterPoint[], thresholds: Thresholds): ModelRegistry {
	const paretoSlugs = new Set(pareto.map((p) => p.slug));
	const models: Record<string, TrackedModel> = {};

	for (const p of points) {
		const tiers = assignTiers(p, thresholds).map(tierToNum);
		models[p.slug] = buildTrackedModel(p, tiers, paretoSlugs.has(p.slug), "active");
	}

	return {
		version: 1,
		lastUpdated: new Date().toISOString(),
		source: "artificialanalysis.ai",
		baseline: { inputPer1M: 5.0, outputPer1M: 25.0, model: "claude-opus-4.5" },
		models,
		excluded: {},
	};
}

/**
 * Generate profile chains for all profiles based on model data and thresholds.
 */
export function generateProfiles(points: ScatterPoint[], pareto: ScatterPoint[], thresholds: Thresholds): Profile[] {
	const paretoSlugs = new Set(pareto.map((p) => p.slug));

	return [
		generateProfile("auto", "cost_efficiency", points, pareto, paretoSlugs, thresholds, {}),
		generateProfile("eco", "minimize_cost", points, pareto, paretoSlugs, thresholds, {
			costRelax: 0.2,
			intelRelax: 0.2,
		}),
		generateProfile("premium", "maximize_intelligence", points, pareto, paretoSlugs, thresholds, {}),
		generateProfile("agentic", "agentic", points, pareto, paretoSlugs, thresholds, {}),
		generateFreeProfile(points),
	];
}

function generateProfile(
	name: string,
	strategy: ProfileStrategy,
	points: ScatterPoint[],
	_pareto: ScatterPoint[],
	paretoSlugs: Set<string>,
	thresholds: Thresholds,
	opts: { costRelax?: number; intelRelax?: number },
): Profile {
	const descriptions: Record<string, string> = {
		auto: "Pareto-optimal routing. Cheapest model that meets tier intelligence bar.",
		eco: "Cost-optimized routing. Relaxed intelligence thresholds for maximum savings.",
		premium: "Best quality per tier. No cost ceiling.",
		agentic: "Optimized for autonomous multi-step workflows. Weights coding index and tool-use capability.",
	};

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
		tiers[tierName] = rankForStrategy(candidates, strategy, paretoSlugs).slice(0, MAX_CHAIN_LENGTH);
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
		return true;
	});
}

function rankForStrategy(candidates: ScatterPoint[], strategy: ProfileStrategy, paretoSlugs: Set<string>): string[] {
	const sorted = [...candidates];

	switch (strategy) {
		case "cost_efficiency":
			// Pareto models first, then by cost efficiency
			sorted.sort((a, b) => {
				const aPar = paretoSlugs.has(a.slug) ? 0 : 1;
				const bPar = paretoSlugs.has(b.slug) ? 0 : 1;
				if (aPar !== bPar) return aPar - bPar;
				return costEfficiency(b) - costEfficiency(a);
			});
			break;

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

		case "free_only":
			// Already handled in generateFreeProfile
			break;
	}

	return sorted.map((s) => s.slug);
}

function tierToNum(tier: TierName): number {
	const map: Record<TierName, number> = { simple: 1, medium: 2, complex: 3, reasoning: 4, premium: 5 };
	return map[tier];
}

/**
 * Generate the routing config from a profile.
 * First model in each tier = primary, rest = fallback chain.
 * This is the file a router implementation consumes directly.
 */
export function generateRoutingConfig(profile: Profile): RoutingConfig {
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
		tiers,
	};
}

function buildTrackedModel(
	p: ScatterPoint,
	tiers: number[],
	onPareto: boolean,
	status: "active" | "candidate",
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
	};
}
