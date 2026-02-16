import { INPUT_WEIGHT, MIN_INTELLIGENCE_FLOOR, OUTPUT_WEIGHT } from "./config.js";
import type { AAModel, ScatterPoint, Thresholds, TierName, TierThreshold, TrackedModel } from "./types.js";

/** Compute blended cost: (3 * input + 1 * output) / 4 */
export function blendedCost(inputPer1M: number, outputPer1M: number): number {
	return (INPUT_WEIGHT * inputPer1M + OUTPUT_WEIGHT * outputPer1M) / (INPUT_WEIGHT + OUTPUT_WEIGHT);
}

/** Convert AA API models to scatter points for analysis */
export function buildScatter(models: AAModel[]): ScatterPoint[] {
	const points: ScatterPoint[] = [];

	for (const m of models) {
		const input = m.pricing.price_1m_input_tokens;
		const output = m.pricing.price_1m_output_tokens;
		const intel = m.evaluations.artificial_analysis_intelligence_index;

		if (input == null || output == null || intel == null) continue;
		if (intel < MIN_INTELLIGENCE_FLOOR) continue;

		points.push({
			slug: m.slug,
			name: m.name,
			provider: m.model_creator.name,
			blendedCost: blendedCost(input, output),
			intelligenceIndex: intel,
			codingIndex: m.evaluations.artificial_analysis_coding_index,
			mathIndex: m.evaluations.artificial_analysis_math_index,
			speed: m.median_output_tokens_per_second,
			latency: m.median_time_to_first_token_seconds,
			inputPer1M: input,
			outputPer1M: output,
		});
	}

	return points.sort((a, b) => a.blendedCost - b.blendedCost);
}

/**
 * Compute Pareto frontier: models where no other model is both cheaper AND smarter.
 * Returns points sorted by blended cost ascending.
 */
export function computePareto(points: ScatterPoint[]): ScatterPoint[] {
	const sorted = [...points].sort((a, b) => a.blendedCost - b.blendedCost);
	const frontier: ScatterPoint[] = [];
	let maxIntel = Number.NEGATIVE_INFINITY;

	for (const p of sorted) {
		if (p.intelligenceIndex > maxIntel) {
			frontier.push(p);
			maxIntel = p.intelligenceIndex;
		}
	}

	return frontier;
}

/** Intelligence per dollar (higher is better). Free models get Infinity. */
export function costEfficiency(point: ScatterPoint): number {
	if (point.blendedCost === 0) return Number.POSITIVE_INFINITY;
	return point.intelligenceIndex / point.blendedCost;
}

/**
 * Assign tier(s) to a model based on thresholds.
 * A model can qualify for multiple tiers.
 */
export function assignTiers(point: ScatterPoint, thresholds: Thresholds): TierName[] {
	const tiers: TierName[] = [];

	for (const [tierName, thresh] of Object.entries(thresholds.tiers) as [TierName, TierThreshold][]) {
		const costOk = thresh.maxBlendedCost == null || point.blendedCost <= thresh.maxBlendedCost;
		const intelOk = thresh.minIntelligence == null || point.intelligenceIndex >= thresh.minIntelligence;

		let mathOk = true;
		if ("minMathIndex" in thresh && thresh.minMathIndex != null) {
			mathOk = point.mathIndex != null && point.mathIndex >= thresh.minMathIndex;
		}

		if (costOk && intelOk && mathOk) {
			tiers.push(tierName);
		}
	}

	return tiers;
}

/** Check if thresholds are calibrated (at least one non-null value) */
export function thresholdsCalibrated(thresholds: Thresholds): boolean {
	return Object.values(thresholds.tiers).some(
		(t) => t.maxBlendedCost != null || t.minIntelligence != null || ("minMathIndex" in t && t.minMathIndex != null),
	);
}

/** Compute the value at a given percentile (0-1) from a sorted numeric array. */
function percentile(sorted: number[], p: number): number {
	if (sorted.length === 0) return 0;
	const idx = p * (sorted.length - 1);
	const lo = Math.floor(idx);
	const hi = Math.ceil(idx);
	if (lo === hi) return sorted[lo]!;
	return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (idx - lo);
}

/**
 * Auto-calibrate tier thresholds from the scatter data distribution.
 *
 * Uses overlapping percentile bands so cost-effective models appear across
 * multiple tiers (creating a "mixture" rather than rigid partitions):
 *   simple:    cost <= P35, intel >= P5
 *   medium:    cost <= P60, intel >= P20
 *   complex:   cost <= P85, intel >= P40
 *   reasoning: cost <= P85, intel >= P40, math >= P30
 *   premium:   no cost cap, intel >= P70
 *
 * A cheap model with decent intelligence (e.g. MiniMax) qualifies for
 * simple, medium, complex, and reasoning — the ranking strategy within
 * each tier then determines its position in the fallback chain.
 *
 * Rounds to 2 decimal places for readability.
 */
export function autoCalibrate(points: ScatterPoint[]): Thresholds {
	const costs = points.map((p) => p.blendedCost).sort((a, b) => a - b);
	const intels = points.map((p) => p.intelligenceIndex).sort((a, b) => a - b);
	const maths = points
		.filter((p) => p.mathIndex != null)
		.map((p) => p.mathIndex!)
		.sort((a, b) => a - b);

	const r2 = (n: number) => Math.round(n * 100) / 100;

	return {
		calibration: {
			method: "auto",
			lastCalibrated: new Date().toISOString(),
			modelCount: points.length,
		},
		tiers: {
			simple: {
				maxBlendedCost: r2(percentile(costs, 0.35)),
				minIntelligence: r2(percentile(intels, 0.05)),
			},
			medium: {
				maxBlendedCost: r2(percentile(costs, 0.6)),
				minIntelligence: r2(percentile(intels, 0.2)),
			},
			complex: {
				maxBlendedCost: r2(percentile(costs, 0.85)),
				minIntelligence: r2(percentile(intels, 0.4)),
			},
			reasoning: {
				maxBlendedCost: r2(percentile(costs, 0.85)),
				minIntelligence: r2(percentile(intels, 0.4)),
				minMathIndex: r2(percentile(maths, 0.3)),
			},
			premium: {
				maxBlendedCost: null,
				minIntelligence: r2(percentile(intels, 0.7)),
			},
		},
	};
}

/** Convert a scatter point to a TrackedModel */
export function toTrackedModel(point: ScatterPoint, tiers: number[], onPareto: boolean): TrackedModel {
	return {
		provider: point.provider,
		pricing: {
			inputPer1M: point.inputPer1M,
			outputPer1M: point.outputPer1M,
		},
		blendedCostPer1M: point.blendedCost,
		intelligence: {
			index: point.intelligenceIndex,
			codingIndex: point.codingIndex,
			mathIndex: point.mathIndex,
			mmluPro: null,
			gpqa: null,
		},
		performance: {
			outputTokensPerSec: point.speed,
			ttftSeconds: point.latency,
		},
		contextWindow: null,
		maxOutput: null,
		tiers,
		onPareto,
		status: "active",
	};
}

/** Format scatter data as a printable table for --explore mode */
export function formatScatterTable(points: ScatterPoint[], frontier: ScatterPoint[]): string {
	const frontierSlugs = new Set(frontier.map((f) => f.slug));
	const lines: string[] = [];

	const header = [
		"Model".padEnd(35),
		"Provider".padEnd(15),
		"Blended$/M".padStart(11),
		"Intel".padStart(6),
		"Code".padStart(6),
		"Math".padStart(6),
		"Tok/s".padStart(7),
		"Pareto",
	].join(" | ");

	lines.push(header);
	lines.push("-".repeat(header.length));

	for (const p of points) {
		const row = [
			p.slug.padEnd(35),
			p.provider.padEnd(15),
			`$${p.blendedCost.toFixed(3)}`.padStart(11),
			(p.intelligenceIndex?.toString() ?? "-").padStart(6),
			(p.codingIndex?.toString() ?? "-").padStart(6),
			(p.mathIndex?.toString() ?? "-").padStart(6),
			(p.speed?.toFixed(0) ?? "-").padStart(7),
			frontierSlugs.has(p.slug) ? "  ***" : "",
		].join(" | ");
		lines.push(row);
	}

	return lines.join("\n");
}
