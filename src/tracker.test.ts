import { describe, expect, test } from "bun:test";
import { filterViableModels } from "./tracker/api.js";
import { compareModels } from "./tracker/compare.js";
import {
	assignTiers,
	blendedCost,
	buildScatter,
	computePareto,
	costEfficiency,
	getThresholds,
} from "./tracker/frontier.js";
import { generateModelsSummary, generateReport } from "./tracker/report.js";
import {
	applyChanges,
	buildRegistry,
	buildShortlist,
	generateProfiles,
	generateRoutingConfig,
	selectOrchestrator,
} from "./tracker/rules.js";
import type { AAModel, ModelRegistry, Profile, ScatterPoint, Thresholds } from "./tracker/types.js";

// --- Test fixtures ---

function makeAAModel(overrides: Partial<AAModel> & { slug: string }): AAModel {
	return {
		id: overrides.id ?? `id-${overrides.slug}`,
		name: overrides.name ?? overrides.slug,
		slug: overrides.slug,
		model_creator: overrides.model_creator ?? { id: "c1", name: "TestProvider", slug: "testprovider" },
		evaluations: {
			artificial_analysis_intelligence_index: 50,
			artificial_analysis_coding_index: 40,
			artificial_analysis_math_index: 35,
			mmlu_pro: null,
			gpqa: null,
			hle: null,
			livecodebench: null,
			scicode: null,
			math_500: null,
			aime: null,
			...overrides.evaluations,
		},
		pricing: {
			price_1m_blinded_3_to_1: null,
			price_1m_input_tokens: 1.0,
			price_1m_output_tokens: 3.0,
			...overrides.pricing,
		},
		median_output_tokens_per_second: overrides.median_output_tokens_per_second ?? 100,
		median_time_to_first_token_seconds: overrides.median_time_to_first_token_seconds ?? 0.5,
		median_time_to_first_answer_token: overrides.median_time_to_first_answer_token ?? null,
	};
}

function makePoint(overrides: Partial<ScatterPoint> & { slug: string }): ScatterPoint {
	return {
		name: overrides.name ?? overrides.slug,
		provider: overrides.provider ?? "TestProvider",
		blendedCost: overrides.blendedCost ?? 1.5,
		intelligenceIndex: overrides.intelligenceIndex ?? 50,
		codingIndex: overrides.codingIndex ?? 40,
		mathIndex: overrides.mathIndex ?? 35,
		speed: overrides.speed ?? 100,
		latency: overrides.latency ?? 0.5,
		inputPer1M: overrides.inputPer1M ?? 1.0,
		outputPer1M: overrides.outputPer1M ?? 3.0,
		...overrides,
	};
}

const CALIBRATED_THRESHOLDS: Thresholds = {
	tiers: {
		simple: { maxBlendedCost: 0.5, minIntelligence: 15 },
		medium: { maxBlendedCost: 2.0, minIntelligence: 35 },
		complex: { maxBlendedCost: 5.0, minIntelligence: 40 },
		reasoning: { maxBlendedCost: 5.0, minIntelligence: 40, minMathIndex: 50 },
		premium: { maxBlendedCost: null, minIntelligence: 45 },
	},
};

function findProfile(profiles: Profile[], name: string): Profile {
	const p = profiles.find((p) => p.name === name);
	if (!p) throw new Error(`Profile "${name}" not found`);
	return p;
}

// --- frontier.ts tests ---

describe("frontier", () => {
	test("blendedCost computes 3:1 weighting", () => {
		expect(blendedCost(1.0, 3.0)).toBe(1.5);
		expect(blendedCost(0.0, 0.0)).toBe(0.0);
		expect(blendedCost(5.0, 25.0)).toBe(10.0);
	});

	test("buildScatter filters by MIN_INTELLIGENCE_FLOOR and sorts by cost", () => {
		const models = [
			makeAAModel({
				slug: "cheap",
				pricing: { price_1m_blinded_3_to_1: null, price_1m_input_tokens: 0.5, price_1m_output_tokens: 1.0 },
				evaluations: {
					artificial_analysis_intelligence_index: 50,
					artificial_analysis_coding_index: null,
					artificial_analysis_math_index: null,
					mmlu_pro: null,
					gpqa: null,
					hle: null,
					livecodebench: null,
					scicode: null,
					math_500: null,
					aime: null,
				},
			}),
			makeAAModel({
				slug: "expensive",
				pricing: { price_1m_blinded_3_to_1: null, price_1m_input_tokens: 5.0, price_1m_output_tokens: 25.0 },
				evaluations: {
					artificial_analysis_intelligence_index: 80,
					artificial_analysis_coding_index: null,
					artificial_analysis_math_index: null,
					mmlu_pro: null,
					gpqa: null,
					hle: null,
					livecodebench: null,
					scicode: null,
					math_500: null,
					aime: null,
				},
			}),
			makeAAModel({
				slug: "low-intel",
				pricing: { price_1m_blinded_3_to_1: null, price_1m_input_tokens: 0.1, price_1m_output_tokens: 0.1 },
				evaluations: {
					artificial_analysis_intelligence_index: 10, // below floor
					artificial_analysis_coding_index: null,
					artificial_analysis_math_index: null,
					mmlu_pro: null,
					gpqa: null,
					hle: null,
					livecodebench: null,
					scicode: null,
					math_500: null,
					aime: null,
				},
			}),
		];

		const scatter = buildScatter(models);
		expect(scatter).toHaveLength(2);
		expect(scatter[0]?.slug).toBe("cheap");
		expect(scatter[1]?.slug).toBe("expensive");
	});

	test("computePareto finds frontier models", () => {
		const points: ScatterPoint[] = [
			makePoint({ slug: "a", blendedCost: 0.5, intelligenceIndex: 30 }),
			makePoint({ slug: "b", blendedCost: 1.0, intelligenceIndex: 50 }),
			makePoint({ slug: "c", blendedCost: 2.0, intelligenceIndex: 45 }), // dominated by b
			makePoint({ slug: "d", blendedCost: 5.0, intelligenceIndex: 80 }),
		];

		const pareto = computePareto(points);
		expect(pareto.map((p) => p.slug)).toEqual(["a", "b", "d"]);
	});

	test("computePareto handles empty input", () => {
		expect(computePareto([])).toEqual([]);
	});

	test("computePareto handles single model", () => {
		const points = [makePoint({ slug: "only" })];
		expect(computePareto(points)).toHaveLength(1);
	});

	test("costEfficiency returns Infinity for free models", () => {
		const free = makePoint({ slug: "free", blendedCost: 0, intelligenceIndex: 30 });
		expect(costEfficiency(free)).toBe(Number.POSITIVE_INFINITY);
	});

	test("costEfficiency computes intelligence per dollar", () => {
		const p = makePoint({ slug: "x", blendedCost: 2.0, intelligenceIndex: 60 });
		expect(costEfficiency(p)).toBe(30);
	});

	test("assignTiers respects cost and intelligence thresholds", () => {
		const cheap = makePoint({ slug: "cheap", blendedCost: 0.3, intelligenceIndex: 20 });
		const mid = makePoint({ slug: "mid", blendedCost: 1.5, intelligenceIndex: 38 });
		const complex = makePoint({ slug: "complex", blendedCost: 4.0, intelligenceIndex: 48, mathIndex: 55 });
		const premium = makePoint({ slug: "premium", blendedCost: 15.0, intelligenceIndex: 50 });

		expect(assignTiers(cheap, CALIBRATED_THRESHOLDS)).toContain("simple");
		expect(assignTiers(cheap, CALIBRATED_THRESHOLDS)).not.toContain("complex");

		expect(assignTiers(mid, CALIBRATED_THRESHOLDS)).toContain("medium");
		expect(assignTiers(mid, CALIBRATED_THRESHOLDS)).not.toContain("premium");

		expect(assignTiers(complex, CALIBRATED_THRESHOLDS)).toContain("complex");
		expect(assignTiers(complex, CALIBRATED_THRESHOLDS)).toContain("reasoning");

		expect(assignTiers(premium, CALIBRATED_THRESHOLDS)).toContain("premium");
	});

	test("assignTiers reasoning requires minMathIndex", () => {
		const noMath = makePoint({ slug: "no-math", blendedCost: 4.0, intelligenceIndex: 48, mathIndex: 20 });
		const tiers = assignTiers(noMath, CALIBRATED_THRESHOLDS);
		expect(tiers).toContain("complex");
		expect(tiers).not.toContain("reasoning");
	});

	test("getThresholds returns static thresholds", () => {
		const thresholds = getThresholds();
		expect(thresholds.tiers.simple.maxBlendedCost).toBe(0.5);
		expect(thresholds.tiers.simple.minIntelligence).toBe(15);
		expect(thresholds.tiers.premium.maxBlendedCost).toBeNull();
		expect(thresholds.tiers.premium.minIntelligence).toBe(45);
		expect(thresholds.tiers.reasoning.minMathIndex).toBe(50);
	});
});

// --- api.ts tests ---

describe("api", () => {
	test("filterViableModels excludes models without pricing or intelligence", () => {
		const models = [
			makeAAModel({ slug: "good" }),
			makeAAModel({
				slug: "no-price",
				pricing: { price_1m_blinded_3_to_1: null, price_1m_input_tokens: null, price_1m_output_tokens: null },
			}),
			makeAAModel({
				slug: "no-intel",
				evaluations: {
					artificial_analysis_intelligence_index: null,
					artificial_analysis_coding_index: null,
					artificial_analysis_math_index: null,
					mmlu_pro: null,
					gpqa: null,
					hle: null,
					livecodebench: null,
					scicode: null,
					math_500: null,
					aime: null,
				},
			}),
		];

		const filtered = filterViableModels(models);
		expect(filtered).toHaveLength(1);
		expect(filtered[0]?.slug).toBe("good");
	});
});

// --- compare.ts tests ---

describe("compare", () => {
	test("detects price decrease", () => {
		const registry: ModelRegistry = {
			version: 2,
			lastUpdated: "2026-01-01T00:00:00Z",
			source: "artificialanalysis.ai",
			baseline: { inputPer1M: 5, outputPer1M: 25, model: "claude-opus-4.5" },
			models: {
				"model-a": {
					provider: "P",
					pricing: { inputPer1M: 2.0, outputPer1M: 8.0 },
					blendedCostPer1M: 3.5,
					intelligence: { index: 50, codingIndex: null, mathIndex: null, mmluPro: null, gpqa: null },
					performance: { outputTokensPerSec: null, ttftSeconds: null },
					contextWindow: null,
					maxOutput: null,
					tiers: [2],
					onPareto: false,
					status: "active",
					shortlisted: true,
					shortlistReason: "pareto",
				},
			},
			excluded: {},
		};

		const freshPoints = [
			makePoint({ slug: "model-a", blendedCost: 2.0, intelligenceIndex: 50, inputPer1M: 1.0, outputPer1M: 5.0 }),
		];
		const changes = compareModels(registry, freshPoints, []);

		expect(changes.some((c) => c.kind === "price_decrease" && c.model === "model-a")).toBe(true);
	});

	test("detects new model", () => {
		const registry: ModelRegistry = {
			version: 2,
			lastUpdated: null,
			source: "artificialanalysis.ai",
			baseline: { inputPer1M: 5, outputPer1M: 25, model: "claude-opus-4.5" },
			models: {},
			excluded: {},
		};

		const freshPoints = [makePoint({ slug: "new-model" })];
		const changes = compareModels(registry, freshPoints, []);
		expect(changes.some((c) => c.kind === "new_model" && c.model === "new-model")).toBe(true);
	});

	test("detects new frontier model", () => {
		const registry: ModelRegistry = {
			version: 2,
			lastUpdated: null,
			source: "artificialanalysis.ai",
			baseline: { inputPer1M: 5, outputPer1M: 25, model: "claude-opus-4.5" },
			models: {},
			excluded: {},
		};

		const point = makePoint({ slug: "frontier-new" });
		const changes = compareModels(registry, [point], [point]);
		expect(changes.some((c) => c.kind === "new_frontier_model" && c.model === "frontier-new")).toBe(true);
	});

	test("detects model unavailable", () => {
		const registry: ModelRegistry = {
			version: 2,
			lastUpdated: null,
			source: "artificialanalysis.ai",
			baseline: { inputPer1M: 5, outputPer1M: 25, model: "claude-opus-4.5" },
			models: {
				"gone-model": {
					provider: "P",
					pricing: { inputPer1M: 1, outputPer1M: 3 },
					blendedCostPer1M: 1.5,
					intelligence: { index: 50, codingIndex: null, mathIndex: null, mmluPro: null, gpqa: null },
					performance: { outputTokensPerSec: null, ttftSeconds: null },
					contextWindow: null,
					maxOutput: null,
					tiers: [1],
					onPareto: false,
					status: "active",
					shortlisted: true,
					shortlistReason: "pareto",
				},
			},
			excluded: {},
		};

		const changes = compareModels(registry, [], []);
		expect(changes.some((c) => c.kind === "model_unavailable" && c.model === "gone-model")).toBe(true);
	});

	test("detects intelligence change", () => {
		const registry: ModelRegistry = {
			version: 2,
			lastUpdated: null,
			source: "artificialanalysis.ai",
			baseline: { inputPer1M: 5, outputPer1M: 25, model: "claude-opus-4.5" },
			models: {
				"model-x": {
					provider: "P",
					pricing: { inputPer1M: 1, outputPer1M: 3 },
					blendedCostPer1M: 1.5,
					intelligence: { index: 50, codingIndex: null, mathIndex: null, mmluPro: null, gpqa: null },
					performance: { outputTokensPerSec: null, ttftSeconds: null },
					contextWindow: null,
					maxOutput: null,
					tiers: [2],
					onPareto: false,
					status: "active",
					shortlisted: true,
					shortlistReason: "frontier_top15",
				},
			},
			excluded: {},
		};

		const freshPoints = [makePoint({ slug: "model-x", blendedCost: 1.5, intelligenceIndex: 55 })];
		const changes = compareModels(registry, freshPoints, []);
		expect(changes.some((c) => c.kind === "intelligence_change" && c.model === "model-x")).toBe(true);
	});

	test("skips excluded models as new", () => {
		const registry: ModelRegistry = {
			version: 2,
			lastUpdated: null,
			source: "artificialanalysis.ai",
			baseline: { inputPer1M: 5, outputPer1M: 25, model: "claude-opus-4.5" },
			models: {},
			excluded: { "excluded-model": { reason: "too expensive" } },
		};

		const freshPoints = [makePoint({ slug: "excluded-model" })];
		const changes = compareModels(registry, freshPoints, []);
		expect(changes.some((c) => c.model === "excluded-model")).toBe(false);
	});
});

// --- shortlist pipeline tests ---

describe("shortlist", () => {
	test("Stage 1: Pareto models are always shortlisted", () => {
		const points = [
			makePoint({ slug: "pareto-a", blendedCost: 0, intelligenceIndex: 20, provider: "A" }),
			makePoint({ slug: "pareto-b", blendedCost: 1.0, intelligenceIndex: 40, provider: "B" }),
			makePoint({ slug: "dominated", blendedCost: 2.0, intelligenceIndex: 30, provider: "C" }),
		];
		const pareto = points.slice(0, 2);
		const result = buildShortlist(points, pareto);

		expect(result.shortlisted.get("pareto-a")).toBe("pareto");
		expect(result.shortlisted.get("pareto-b")).toBe("pareto");
	});

	test("Stage 2: Top N by intelligence are shortlisted as frontier_top15", () => {
		// Create 20 models, top 15 by intel should be shortlisted
		const points: ScatterPoint[] = [];
		for (let i = 0; i < 20; i++) {
			points.push(
				makePoint({
					slug: `model-${i}`,
					blendedCost: 10 + i,
					intelligenceIndex: 30 + i,
					provider: `Provider${i}`,
				}),
			);
		}
		const pareto = computePareto(points);
		const result = buildShortlist(points, pareto);

		// The top 15 by intel (model-5 through model-19) should be shortlisted
		// (some may already be pareto, so their reason would be "pareto")
		for (let i = 5; i < 20; i++) {
			expect(result.shortlisted.has(`model-${i}`)).toBe(true);
		}
	});

	test("Stage 3: Cheap utility models are shortlisted", () => {
		const points = [
			makePoint({ slug: "cheap-good", blendedCost: 0.3, intelligenceIndex: 25, provider: "A" }),
			makePoint({ slug: "cheap-bad", blendedCost: 0.3, intelligenceIndex: 10, provider: "B" }), // below MIN_INTELLIGENCE_FLOOR (won't be in scatter)
			makePoint({ slug: "expensive", blendedCost: 5.0, intelligenceIndex: 50, provider: "C" }),
		];
		// cheap-good is on pareto (cheapest with intel 25)
		const pareto = computePareto(points);
		const result = buildShortlist(points, pareto);

		// cheap-good qualifies as cheap_utility (or pareto)
		expect(result.shortlisted.has("cheap-good")).toBe(true);
	});

	test("Stage 4: Provider diversity adds best model per unrepresented provider", () => {
		const points = [
			makePoint({ slug: "main-a", blendedCost: 1.0, intelligenceIndex: 50, provider: "BigCo" }),
			makePoint({ slug: "main-b", blendedCost: 2.0, intelligenceIndex: 60, provider: "BigCo" }),
			makePoint({ slug: "niche-best", blendedCost: 8.0, intelligenceIndex: 30, provider: "NicheCo" }),
			makePoint({ slug: "niche-other", blendedCost: 9.0, intelligenceIndex: 25, provider: "NicheCo" }),
		];
		const pareto = computePareto(points);
		const result = buildShortlist(points, pareto);

		// NicheCo's best (niche-best) should be shortlisted for provider diversity
		// (if not already shortlisted for other reasons)
		expect(result.shortlisted.has("niche-best")).toBe(true);
	});

	test("Stage 6: Provider cap limits models per provider", () => {
		// Create 10 models from same provider (more than MAX_MODELS_PER_PROVIDER=5)
		const points: ScatterPoint[] = [];
		for (let i = 0; i < 10; i++) {
			points.push(
				makePoint({
					slug: `same-provider-${i}`,
					blendedCost: 0.1 * (i + 1),
					intelligenceIndex: 40 + i,
					provider: "MegaCorp",
				}),
			);
		}
		// Add a model from another provider
		points.push(makePoint({ slug: "other", blendedCost: 5.0, intelligenceIndex: 50, provider: "OtherCo" }));

		const pareto = computePareto(points);
		const result = buildShortlist(points, pareto);

		// Count MegaCorp models in shortlist
		let megaCorpCount = 0;
		for (const slug of result.shortlisted.keys()) {
			if (slug.startsWith("same-provider-")) megaCorpCount++;
		}
		expect(megaCorpCount).toBeLessThanOrEqual(5);
	});

	test("shortlist includes rejected models with not_selected reason", () => {
		const points = [
			makePoint({ slug: "a", blendedCost: 0.5, intelligenceIndex: 30, provider: "A" }),
			makePoint({ slug: "b", blendedCost: 100, intelligenceIndex: 16, provider: "B" }),
		];
		const pareto = points.slice(0, 1);
		const result = buildShortlist(points, pareto);

		// b should be in rejected (expensive, low intel, not pareto, not frontier)
		if (!result.shortlisted.has("b")) {
			expect(result.rejected.has("b")).toBe(true);
			expect(result.rejected.get("b")).toBe("not_selected");
		}
	});
});

// --- orchestrator tests ---

describe("orchestrator", () => {
	test("selectOrchestrator picks highest intel model", () => {
		const points = [
			makePoint({ slug: "opus", intelligenceIndex: 53, provider: "Anthropic" }),
			makePoint({ slug: "gpt-5", intelligenceIndex: 51, provider: "OpenAI" }),
			makePoint({ slug: "gemini", intelligenceIndex: 48, provider: "Google" }),
		];

		const orch = selectOrchestrator(points);
		expect(orch.model).toBe("opus");
		expect(orch.fallback).toBe("gpt-5");
	});

	test("selectOrchestrator fallback is from different provider", () => {
		const points = [
			makePoint({ slug: "opus-a", intelligenceIndex: 53, provider: "Anthropic" }),
			makePoint({ slug: "opus-b", intelligenceIndex: 52, provider: "Anthropic" }),
			makePoint({ slug: "gpt-5", intelligenceIndex: 51, provider: "OpenAI" }),
		];

		const orch = selectOrchestrator(points);
		expect(orch.model).toBe("opus-a");
		expect(orch.fallback).toBe("gpt-5"); // different provider
	});

	test("selectOrchestrator handles empty input", () => {
		const orch = selectOrchestrator([]);
		expect(orch.model).toBe("");
		expect(orch.fallback).toBe("");
	});
});

// --- rules.ts tests ---

describe("rules", () => {
	test("buildRegistry creates models with shortlist annotations", () => {
		const points = [
			makePoint({ slug: "a", blendedCost: 0.3, intelligenceIndex: 20, provider: "A" }),
			makePoint({ slug: "b", blendedCost: 4.0, intelligenceIndex: 48, mathIndex: 55, provider: "B" }),
		];
		const pareto = points.slice(0, 1);
		const shortlist = buildShortlist(points, pareto);

		const registry = buildRegistry(points, pareto, CALIBRATED_THRESHOLDS, shortlist);
		expect(Object.keys(registry.models)).toHaveLength(2);
		expect(registry.models.a?.onPareto).toBe(true);
		expect(registry.models.a?.shortlisted).toBe(true);
		expect(registry.models.a?.shortlistReason).toBe("pareto");
		expect(registry.version).toBe(2);
	});

	test("applyChanges marks unavailable models", () => {
		const current: ModelRegistry = {
			version: 2,
			lastUpdated: null,
			source: "artificialanalysis.ai",
			baseline: { inputPer1M: 5, outputPer1M: 25, model: "claude-opus-4.5" },
			models: {
				gone: {
					provider: "P",
					pricing: { inputPer1M: 1, outputPer1M: 3 },
					blendedCostPer1M: 1.5,
					intelligence: { index: 50, codingIndex: null, mathIndex: null, mmluPro: null, gpqa: null },
					performance: { outputTokensPerSec: null, ttftSeconds: null },
					contextWindow: null,
					maxOutput: null,
					tiers: [1],
					onPareto: false,
					status: "active",
					shortlisted: true,
					shortlistReason: "pareto",
				},
			},
			excluded: {},
		};

		const changes = [{ kind: "model_unavailable" as const, model: "gone", details: "gone" }];
		const updated = applyChanges(current, [], [], changes, CALIBRATED_THRESHOLDS);
		expect(updated.models.gone?.status).toBe("unavailable");
	});

	test("generateProfiles produces all 5 profiles using shortlisted models", () => {
		const points = [
			makePoint({ slug: "cheap-model", blendedCost: 0.3, intelligenceIndex: 20, provider: "A" }),
			makePoint({ slug: "mid-model", blendedCost: 1.5, intelligenceIndex: 42, provider: "B" }),
			makePoint({ slug: "smart-model", blendedCost: 4.0, intelligenceIndex: 55, mathIndex: 55, provider: "C" }),
			makePoint({ slug: "free-model", blendedCost: 0, intelligenceIndex: 35, provider: "D" }),
		];
		const pareto = computePareto(points);
		const shortlist = buildShortlist(points, pareto);

		const profiles = generateProfiles(points, pareto, CALIBRATED_THRESHOLDS, shortlist);
		expect(profiles).toHaveLength(5);
		expect(profiles.map((p) => p.name).sort()).toEqual(["agentic", "auto", "eco", "free", "premium"]);
	});

	test("generateRoutingConfig includes orchestrator", () => {
		const points = [
			makePoint({ slug: "cheap-model", blendedCost: 0.3, intelligenceIndex: 20, provider: "A" }),
			makePoint({ slug: "smart-model", blendedCost: 4.0, intelligenceIndex: 55, provider: "B" }),
		];
		const pareto = computePareto(points);
		const shortlist = buildShortlist(points, pareto);
		const profiles = generateProfiles(points, pareto, CALIBRATED_THRESHOLDS, shortlist);
		const auto = findProfile(profiles, "auto");
		const orchestrator = selectOrchestrator(points);
		const routing = generateRoutingConfig(auto, orchestrator);

		expect(routing.profile).toBe("auto");
		expect(routing.orchestrator.model).toBe("smart-model");
		expect(routing.orchestrator.fallback).toBe("cheap-model");
		expect(routing.generatedAt).toBeTruthy();
	});

	test("free profile only includes free shortlisted models", () => {
		const points = [
			makePoint({ slug: "paid-model", blendedCost: 2.0, intelligenceIndex: 60, provider: "A" }),
			makePoint({ slug: "free-model", blendedCost: 0, intelligenceIndex: 35, provider: "B" }),
		];
		const pareto = computePareto(points);
		const shortlist = buildShortlist(points, pareto);

		const profiles = generateProfiles(points, pareto, CALIBRATED_THRESHOLDS, shortlist);
		const free = findProfile(profiles, "free");
		for (const chain of Object.values(free.tiers)) {
			for (const slug of chain) {
				const p = points.find((pt) => pt.slug === slug);
				expect(p?.blendedCost).toBe(0);
			}
		}
	});

	test("tier-specific ranking: simple sorts by cost ascending", () => {
		const points = [
			makePoint({ slug: "expensive", blendedCost: 0.4, intelligenceIndex: 25, provider: "A" }),
			makePoint({ slug: "cheap", blendedCost: 0, intelligenceIndex: 20, provider: "B" }),
			makePoint({ slug: "mid", blendedCost: 0.2, intelligenceIndex: 22, provider: "C" }),
		];
		const pareto = computePareto(points);
		const shortlist = buildShortlist(points, pareto);

		const profiles = generateProfiles(points, pareto, CALIBRATED_THRESHOLDS, shortlist);
		const auto = findProfile(profiles, "auto");
		const simple = auto.tiers.simple ?? [];

		// First should be cheapest
		if (simple.length > 0) {
			expect(simple[0]).toBe("cheap");
		}
	});

	test("tier-specific ranking: premium sorts by intelligence descending", () => {
		const points = [
			makePoint({ slug: "smartest", blendedCost: 15.0, intelligenceIndex: 80, provider: "A" }),
			makePoint({ slug: "smart", blendedCost: 10.0, intelligenceIndex: 70, provider: "B" }),
			makePoint({ slug: "ok", blendedCost: 5.0, intelligenceIndex: 50, provider: "C" }),
		];
		const pareto = computePareto(points);
		const shortlist = buildShortlist(points, pareto);

		const profiles = generateProfiles(points, pareto, CALIBRATED_THRESHOLDS, shortlist);
		const auto = findProfile(profiles, "auto");
		const premium = auto.tiers.premium ?? [];

		if (premium.length >= 2) {
			// smartest should be first
			expect(premium[0]).toBe("smartest");
			expect(premium[1]).toBe("smart");
		}
	});

	test("provider diversity: first fallback is from different provider", () => {
		const points = [
			makePoint({ slug: "a1", blendedCost: 0.1, intelligenceIndex: 25, provider: "SameProvider" }),
			makePoint({ slug: "a2", blendedCost: 0.2, intelligenceIndex: 24, provider: "SameProvider" }),
			makePoint({ slug: "a3", blendedCost: 0.3, intelligenceIndex: 23, provider: "SameProvider" }),
			makePoint({ slug: "b1", blendedCost: 0.4, intelligenceIndex: 22, provider: "DiffProvider" }),
		];
		const pareto = computePareto(points);
		const shortlist = buildShortlist(points, pareto);

		const profiles = generateProfiles(points, pareto, CALIBRATED_THRESHOLDS, shortlist);
		const auto = findProfile(profiles, "auto");
		const simple = auto.tiers.simple ?? [];

		if (simple.length >= 2) {
			const primaryProvider = points.find((p) => p.slug === simple[0])?.provider;
			const fallback1Provider = points.find((p) => p.slug === simple[1])?.provider;
			// First fallback should be from different provider
			expect(fallback1Provider).not.toBe(primaryProvider);
		}
	});

	test("chain length is limited to MAX_CHAIN_LENGTH (5)", () => {
		// Create many models that qualify for simple tier
		const points: ScatterPoint[] = [];
		for (let i = 0; i < 20; i++) {
			points.push(
				makePoint({
					slug: `model-${i}`,
					blendedCost: 0.01 * (i + 1),
					intelligenceIndex: 20 + i,
					provider: `Provider${i}`,
				}),
			);
		}
		const pareto = computePareto(points);
		const shortlist = buildShortlist(points, pareto);

		const profiles = generateProfiles(points, pareto, CALIBRATED_THRESHOLDS, shortlist);
		const auto = findProfile(profiles, "auto");

		for (const chain of Object.values(auto.tiers)) {
			expect(chain.length).toBeLessThanOrEqual(5);
		}
	});
});

// --- report.ts tests ---

describe("report", () => {
	test("generateReport produces markdown with changes", () => {
		const changes = [
			{ kind: "price_decrease" as const, model: "model-a", details: "$3.5 -> $2.0", delta: -0.43 },
			{ kind: "new_frontier_model" as const, model: "model-b", details: "New Model (Provider)" },
		];
		const pareto = [makePoint({ slug: "model-a" })];
		const profiles = [
			{
				name: "auto",
				description: "test",
				strategy: "cost_efficiency" as const,
				tiers: { simple: ["model-a"], medium: [], complex: [], reasoning: [], premium: [] },
			},
		];

		const report = generateReport("2026-02-16", changes, pareto, profiles);
		expect(report).toContain("# Model Tracker Update");
		expect(report).toContain("Price Changes");
		expect(report).toContain("New Models");
		expect(report).toContain("model-a");
		expect(report).toContain("model-b");
	});

	test("generateReport handles no changes", () => {
		const report = generateReport("2026-02-16", [], [], []);
		expect(report).toContain("No changes detected");
	});

	test("generateModelsSummary lists models by tier with shortlist info", () => {
		const scatter = [
			makePoint({ slug: "cheap-model", blendedCost: 0.3, intelligenceIndex: 20, provider: "A" }),
			makePoint({ slug: "mid-model", blendedCost: 1.5, intelligenceIndex: 42, provider: "B" }),
			makePoint({ slug: "smart-model", blendedCost: 4.0, intelligenceIndex: 55, mathIndex: 55, provider: "C" }),
		];
		const pareto = [scatter[0], scatter[2]].filter(Boolean) as ScatterPoint[];
		const shortlist = buildShortlist(scatter, pareto);
		const md = generateModelsSummary("2026-02-16", scatter, pareto, CALIBRATED_THRESHOLDS, shortlist);

		expect(md).toContain("# Model Configuration");
		expect(md).toContain("## simple");
		expect(md).toContain("## complex");
		expect(md).toContain("## premium");
		expect(md).toContain("Shortlisted");
		expect(md).toContain("cheap-model");
		expect(md).toContain("smart-model");
	});
});
