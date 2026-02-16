import { describe, expect, test } from "bun:test";
import { filterViableModels } from "./tracker/api.js";
import { compareModels } from "./tracker/compare.js";
import {
	assignTiers,
	autoCalibrate,
	blendedCost,
	buildScatter,
	computePareto,
	costEfficiency,
	thresholdsCalibrated,
} from "./tracker/frontier.js";
import { generateModelsSummary, generateReport } from "./tracker/report.js";
import { applyChanges, buildRegistry, generateProfiles, generateRoutingConfig } from "./tracker/rules.js";
import type { AAModel, ModelRegistry, ScatterPoint, Thresholds } from "./tracker/types.js";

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
		simple: { maxBlendedCost: 1.0, minIntelligence: 20 },
		medium: { maxBlendedCost: 3.0, minIntelligence: 35 },
		complex: { maxBlendedCost: 10.0, minIntelligence: 50 },
		reasoning: { maxBlendedCost: 10.0, minIntelligence: 50, minMathIndex: 40 },
		premium: { maxBlendedCost: null, minIntelligence: 60 },
	},
};

const UNCALIBRATED_THRESHOLDS: Thresholds = {
	tiers: {
		simple: { maxBlendedCost: null, minIntelligence: null },
		medium: { maxBlendedCost: null, minIntelligence: null },
		complex: { maxBlendedCost: null, minIntelligence: null },
		reasoning: { maxBlendedCost: null, minIntelligence: null, minMathIndex: null },
		premium: { maxBlendedCost: null, minIntelligence: null },
	},
};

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
		expect(scatter[0]!.slug).toBe("cheap");
		expect(scatter[1]!.slug).toBe("expensive");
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
		const cheap = makePoint({ slug: "cheap", blendedCost: 0.5, intelligenceIndex: 25 });
		const mid = makePoint({ slug: "mid", blendedCost: 2.0, intelligenceIndex: 45 });
		const complex = makePoint({ slug: "complex", blendedCost: 5.0, intelligenceIndex: 55, mathIndex: 50 });
		const premium = makePoint({ slug: "premium", blendedCost: 15.0, intelligenceIndex: 75 });

		expect(assignTiers(cheap, CALIBRATED_THRESHOLDS)).toContain("simple");
		expect(assignTiers(cheap, CALIBRATED_THRESHOLDS)).not.toContain("complex");

		expect(assignTiers(mid, CALIBRATED_THRESHOLDS)).toContain("medium");
		expect(assignTiers(mid, CALIBRATED_THRESHOLDS)).not.toContain("premium");

		expect(assignTiers(complex, CALIBRATED_THRESHOLDS)).toContain("complex");
		expect(assignTiers(complex, CALIBRATED_THRESHOLDS)).toContain("reasoning");

		expect(assignTiers(premium, CALIBRATED_THRESHOLDS)).toContain("premium");
	});

	test("assignTiers reasoning requires minMathIndex", () => {
		const noMath = makePoint({ slug: "no-math", blendedCost: 5.0, intelligenceIndex: 55, mathIndex: 20 });
		const tiers = assignTiers(noMath, CALIBRATED_THRESHOLDS);
		expect(tiers).toContain("complex");
		expect(tiers).not.toContain("reasoning");
	});

	test("thresholdsCalibrated detects null vs set thresholds", () => {
		expect(thresholdsCalibrated(UNCALIBRATED_THRESHOLDS)).toBe(false);
		expect(thresholdsCalibrated(CALIBRATED_THRESHOLDS)).toBe(true);
	});

	test("autoCalibrate derives thresholds from data distribution", () => {
		const points: ScatterPoint[] = [
			makePoint({ slug: "free", blendedCost: 0, intelligenceIndex: 20, mathIndex: 10 }),
			makePoint({ slug: "cheap1", blendedCost: 0.5, intelligenceIndex: 30, mathIndex: 20 }),
			makePoint({ slug: "cheap2", blendedCost: 0.8, intelligenceIndex: 35, mathIndex: 25 }),
			makePoint({ slug: "mid1", blendedCost: 2.0, intelligenceIndex: 45, mathIndex: 35 }),
			makePoint({ slug: "mid2", blendedCost: 3.0, intelligenceIndex: 50, mathIndex: 40 }),
			makePoint({ slug: "expensive1", blendedCost: 5.0, intelligenceIndex: 60, mathIndex: 50 }),
			makePoint({ slug: "expensive2", blendedCost: 8.0, intelligenceIndex: 70, mathIndex: 55 }),
			makePoint({ slug: "premium1", blendedCost: 10.0, intelligenceIndex: 75, mathIndex: 60 }),
			makePoint({ slug: "premium2", blendedCost: 15.0, intelligenceIndex: 80, mathIndex: 70 }),
			makePoint({ slug: "top", blendedCost: 20.0, intelligenceIndex: 85, mathIndex: 75 }),
		];

		const thresholds = autoCalibrate(points);

		// Should be auto-calibrated
		expect(thresholds.calibration?.method).toBe("auto");
		expect(thresholds.calibration?.modelCount).toBe(10);

		// All tiers should have values
		expect(thresholdsCalibrated(thresholds)).toBe(true);

		// simple should have low cost ceiling, low intel floor
		expect(thresholds.tiers.simple.maxBlendedCost).toBeLessThan(thresholds.tiers.medium.maxBlendedCost!);
		expect(thresholds.tiers.medium.maxBlendedCost).toBeLessThan(thresholds.tiers.complex.maxBlendedCost!);

		// premium has no cost cap
		expect(thresholds.tiers.premium.maxBlendedCost).toBeNull();

		// intel floors increase with tier
		expect(thresholds.tiers.simple.minIntelligence!).toBeLessThan(thresholds.tiers.medium.minIntelligence!);
		expect(thresholds.tiers.medium.minIntelligence!).toBeLessThan(thresholds.tiers.complex.minIntelligence!);
		expect(thresholds.tiers.complex.minIntelligence!).toBeLessThan(thresholds.tiers.premium.minIntelligence!);

		// reasoning has math index requirement
		expect(thresholds.tiers.reasoning.minMathIndex).toBeGreaterThan(0);
	});

	test("autoCalibrate handles small datasets", () => {
		const points: ScatterPoint[] = [
			makePoint({ slug: "only1", blendedCost: 1.0, intelligenceIndex: 50, mathIndex: 30 }),
			makePoint({ slug: "only2", blendedCost: 5.0, intelligenceIndex: 70, mathIndex: 50 }),
		];

		const thresholds = autoCalibrate(points);
		expect(thresholdsCalibrated(thresholds)).toBe(true);
		expect(thresholds.calibration?.modelCount).toBe(2);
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
		expect(filtered[0]!.slug).toBe("good");
	});
});

// --- compare.ts tests ---

describe("compare", () => {
	test("detects price decrease", () => {
		const registry: ModelRegistry = {
			version: 1,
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
			version: 1,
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
			version: 1,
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
			version: 1,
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
				},
			},
			excluded: {},
		};

		const changes = compareModels(registry, [], []);
		expect(changes.some((c) => c.kind === "model_unavailable" && c.model === "gone-model")).toBe(true);
	});

	test("detects intelligence change", () => {
		const registry: ModelRegistry = {
			version: 1,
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
			version: 1,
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

// --- rules.ts tests ---

describe("rules", () => {
	test("buildRegistry creates models from scatter points", () => {
		const points = [
			makePoint({ slug: "a", blendedCost: 0.5, intelligenceIndex: 25 }),
			makePoint({ slug: "b", blendedCost: 5.0, intelligenceIndex: 55, mathIndex: 50 }),
		];
		const pareto = [points[0]!];

		const registry = buildRegistry(points, pareto, CALIBRATED_THRESHOLDS);
		expect(Object.keys(registry.models)).toHaveLength(2);
		expect(registry.models.a!.onPareto).toBe(true);
		expect(registry.models.b!.onPareto).toBe(false);
		expect(registry.models.a!.tiers).toContain(1); // cheap
		expect(registry.models.b!.tiers).toContain(3); // complex
	});

	test("applyChanges marks unavailable models", () => {
		const current: ModelRegistry = {
			version: 1,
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
				},
			},
			excluded: {},
		};

		const changes = [{ kind: "model_unavailable" as const, model: "gone", details: "gone" }];
		const updated = applyChanges(current, [], [], changes, CALIBRATED_THRESHOLDS);
		expect(updated.models.gone!.status).toBe("unavailable");
	});

	test("generateProfiles produces all 5 profiles", () => {
		const points = [
			makePoint({ slug: "cheap-model", blendedCost: 0.5, intelligenceIndex: 25 }),
			makePoint({ slug: "mid-model", blendedCost: 2.0, intelligenceIndex: 45 }),
			makePoint({ slug: "smart-model", blendedCost: 5.0, intelligenceIndex: 65, mathIndex: 50 }),
			makePoint({ slug: "free-model", blendedCost: 0, intelligenceIndex: 35 }),
		];
		const pareto = computePareto(points);

		const profiles = generateProfiles(points, pareto, CALIBRATED_THRESHOLDS);
		expect(profiles).toHaveLength(5);
		expect(profiles.map((p) => p.name).sort()).toEqual(["agentic", "auto", "eco", "free", "premium"]);
	});

	test("generateRoutingConfig extracts primary and fallback from profile", () => {
		const points = [
			makePoint({ slug: "cheap-model", blendedCost: 0.5, intelligenceIndex: 25 }),
			makePoint({ slug: "mid-model", blendedCost: 2.0, intelligenceIndex: 45 }),
			makePoint({ slug: "smart-model", blendedCost: 5.0, intelligenceIndex: 65, mathIndex: 50 }),
		];
		const pareto = computePareto(points);
		const profiles = generateProfiles(points, pareto, CALIBRATED_THRESHOLDS);
		const auto = profiles.find((p) => p.name === "auto")!;
		const routing = generateRoutingConfig(auto);

		expect(routing.profile).toBe("auto");
		expect(routing.generatedAt).toBeTruthy();

		// Each tier should have a primary (first model) and fallback (rest)
		for (const tierName of ["simple", "medium", "complex", "reasoning", "premium"] as const) {
			const chain = auto.tiers[tierName];
			const tier = routing.tiers[tierName];
			if (chain.length > 0) {
				expect(tier.primary).toBe(chain[0]!);
				expect(tier.fallback).toEqual(chain.slice(1));
			} else {
				expect(tier.primary).toBe("");
				expect(tier.fallback).toEqual([]);
			}
		}
	});

	test("free profile only includes free models", () => {
		const points = [
			makePoint({ slug: "paid-model", blendedCost: 2.0, intelligenceIndex: 60 }),
			makePoint({ slug: "free-model", blendedCost: 0, intelligenceIndex: 35 }),
		];

		const profiles = generateProfiles(points, [], CALIBRATED_THRESHOLDS);
		const free = profiles.find((p) => p.name === "free")!;
		for (const chain of Object.values(free.tiers)) {
			for (const slug of chain) {
				expect(slug).toBe("free-model");
			}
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

	test("generateModelsSummary lists models by tier", () => {
		const scatter = [
			makePoint({ slug: "cheap-model", blendedCost: 0.5, intelligenceIndex: 25 }),
			makePoint({ slug: "mid-model", blendedCost: 2.0, intelligenceIndex: 45 }),
			makePoint({ slug: "smart-model", blendedCost: 5.0, intelligenceIndex: 65, mathIndex: 50 }),
		];
		const pareto = [scatter[0]!, scatter[2]!];
		const md = generateModelsSummary("2026-02-16", scatter, pareto, CALIBRATED_THRESHOLDS);

		expect(md).toContain("# Model Configuration");
		expect(md).toContain("## simple");
		expect(md).toContain("## complex");
		expect(md).toContain("## premium");
		expect(md).toContain("cheap-model");
		expect(md).toContain("smart-model");
	});

	test("generateModelsSummary shows models in multiple tiers (mixture)", () => {
		// A cheap, smart model should appear in multiple tiers
		const scatter = [
			makePoint({ slug: "versatile", blendedCost: 0.5, intelligenceIndex: 55, mathIndex: 45 }),
			makePoint({ slug: "expensive", blendedCost: 12.0, intelligenceIndex: 70 }),
		];
		const pareto = [scatter[0]!];
		const md = generateModelsSummary("2026-02-16", scatter, pareto, CALIBRATED_THRESHOLDS);

		// "versatile" should appear in simple, medium, complex, and reasoning
		const simpleSection = md.indexOf("## simple");
		const mediumSection = md.indexOf("## medium");
		const complexSection = md.indexOf("## complex");
		const reasoningSection = md.indexOf("## reasoning");

		// Check that "versatile" appears after each tier header
		expect(md.indexOf("versatile", simpleSection)).toBeGreaterThan(simpleSection);
		expect(md.indexOf("versatile", mediumSection)).toBeGreaterThan(mediumSection);
		expect(md.indexOf("versatile", complexSection)).toBeGreaterThan(complexSection);
		expect(md.indexOf("versatile", reasoningSection)).toBeGreaterThan(reasoningSection);
	});
});
