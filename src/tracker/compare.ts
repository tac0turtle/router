import { PRICE_INCREASE_WARN_PCT } from "./config.js";
import type { Change, ModelRegistry, ScatterPoint, TrackedModel } from "./types.js";

function detectPriceChanges(slug: string, model: TrackedModel, fresh: ScatterPoint): Change[] {
	const oldBlended = model.blendedCostPer1M;
	const newBlended = fresh.blendedCost;
	if (oldBlended <= 0) return [];

	const pctChange = (newBlended - oldBlended) / oldBlended;
	if (pctChange < -0.01) {
		return [
			{
				kind: "price_decrease",
				model: slug,
				details: `Blended cost: $${oldBlended.toFixed(3)} -> $${newBlended.toFixed(3)} (${(pctChange * 100).toFixed(1)}%)`,
				delta: pctChange,
			},
		];
	}
	if (pctChange > PRICE_INCREASE_WARN_PCT) {
		return [
			{
				kind: "price_increase",
				model: slug,
				details: `Blended cost: $${oldBlended.toFixed(3)} -> $${newBlended.toFixed(3)} (+${(pctChange * 100).toFixed(1)}%)`,
				delta: pctChange,
			},
		];
	}
	return [];
}

function detectIntelligenceChanges(slug: string, model: TrackedModel, fresh: ScatterPoint): Change[] {
	const oldIntel = model.intelligence.index;
	const newIntel = fresh.intelligenceIndex;
	if (oldIntel != null && newIntel !== oldIntel) {
		return [
			{
				kind: "intelligence_change",
				model: slug,
				details: `Intelligence index: ${oldIntel} -> ${newIntel}`,
				delta: newIntel - oldIntel,
			},
		];
	}
	return [];
}

function detectFrontierShifts(slug: string, model: TrackedModel, paretoSlugs: Set<string>): Change[] {
	const wasOnPareto = model.onPareto;
	const nowOnPareto = paretoSlugs.has(slug);
	if (wasOnPareto && !nowOnPareto)
		return [{ kind: "frontier_shift", model: slug, details: "Dropped off Pareto frontier" }];
	if (!wasOnPareto && nowOnPareto) return [{ kind: "frontier_shift", model: slug, details: "Joined Pareto frontier" }];
	return [];
}

/**
 * Compare current registry against fresh API data to produce a list of changes.
 */
export function compareModels(
	current: ModelRegistry,
	freshPoints: ScatterPoint[],
	freshPareto: ScatterPoint[],
): Change[] {
	const changes: Change[] = [];
	const freshBySlug = new Map(freshPoints.map((p) => [p.slug, p]));
	const currentSlugs = new Set(Object.keys(current.models));
	const paretoSlugs = new Set(freshPareto.map((p) => p.slug));

	for (const [slug, model] of Object.entries(current.models)) {
		const fresh = freshBySlug.get(slug);
		if (!fresh) {
			changes.push({ kind: "model_unavailable", model: slug, details: `Model ${slug} no longer in AA API data` });
			continue;
		}
		changes.push(...detectPriceChanges(slug, model, fresh));
		changes.push(...detectIntelligenceChanges(slug, model, fresh));
		changes.push(...detectFrontierShifts(slug, model, paretoSlugs));
	}

	for (const point of freshPoints) {
		if (currentSlugs.has(point.slug)) continue;
		if (current.excluded[point.slug]) continue;

		const onPareto = paretoSlugs.has(point.slug);
		changes.push({
			kind: onPareto ? "new_frontier_model" : "new_model",
			model: point.slug,
			details: `${point.name} (${point.provider}) - Intel: ${point.intelligenceIndex}, Blended: $${point.blendedCost.toFixed(3)}${onPareto ? " [ON PARETO]" : ""}`,
		});
	}

	return changes;
}
