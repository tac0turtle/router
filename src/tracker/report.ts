import { mkdir, writeFile } from "node:fs/promises";
import { CHANGELOG_DIR, MODELS_MD_PATH } from "./config.js";
import { assignTiers, costEfficiency } from "./frontier.js";
import type { Change, ChangeKind, Profile, ScatterPoint, ShortlistResult, Thresholds, TierName } from "./types.js";

function filterChanges(changes: Change[], ...kinds: ChangeKind[]): Change[] {
	const kindSet = new Set(kinds);
	return changes.filter((c) => kindSet.has(c.kind));
}

function renderParetoSection(pareto: ScatterPoint[]): string[] {
	const lines = ["## Pareto Frontier", "", `${pareto.length} models on the cost-intelligence frontier:`, ""];
	for (const p of pareto) {
		lines.push(
			`- **${p.slug}** (${p.provider}) — Intel: ${p.intelligenceIndex}, Blended: $${p.blendedCost.toFixed(3)}/M`,
		);
	}
	lines.push("");
	return lines;
}

function renderTableSection(title: string, items: Change[], formatter: (c: Change) => string): string[] {
	if (items.length === 0) return [];
	const lines = [`## ${title}`, "", "| Model | Change |", "|-------|--------|"];
	for (const c of items) lines.push(formatter(c));
	lines.push("");
	return lines;
}

function renderListSection(title: string, items: Change[], formatter: (c: Change) => string): string[] {
	if (items.length === 0) return [];
	const lines = [`## ${title}`, ""];
	for (const c of items) lines.push(formatter(c));
	lines.push("");
	return lines;
}

function renderProfileSection(profiles: Profile[]): string[] {
	const lines = ["## Profile Chains", ""];
	for (const profile of profiles) {
		lines.push(`### ${profile.name}`, "");
		for (const [tier, chain] of Object.entries(profile.tiers)) {
			if (chain.length > 0) lines.push(`- **${tier}**: ${chain.join(" -> ")}`);
		}
		lines.push("");
	}
	return lines;
}

const ATTRIBUTION = "Data sourced from [Artificial Analysis](https://artificialanalysis.ai/).";

export function generateReport(date: string, changes: Change[], pareto: ScatterPoint[], profiles: Profile[]): string {
	const lines: string[] = [`# Model Tracker Update — ${date}`, "", ATTRIBUTION, "", ...renderParetoSection(pareto)];

	if (changes.length === 0) {
		lines.push("## Changes", "", "No changes detected.", "");
		return lines.join("\n");
	}

	lines.push(
		...renderTableSection("Price Changes", filterChanges(changes, "price_decrease", "price_increase"), (c) => {
			const icon = c.kind === "price_decrease" ? "↓" : "↑";
			return `| ${c.model} | ${icon} ${c.details} |`;
		}),
		...renderTableSection(
			"Intelligence Score Changes",
			filterChanges(changes, "intelligence_change"),
			(c) => `| ${c.model} | ${c.details} |`,
		),
		...renderListSection("New Models", filterChanges(changes, "new_model", "new_frontier_model"), (c) => {
			const label = c.kind === "new_frontier_model" ? "[FRONTIER]" : "[CANDIDATE]";
			return `- ${label} **${c.model}**: ${c.details}`;
		}),
		...renderListSection(
			"Unavailable Models",
			filterChanges(changes, "model_unavailable"),
			(c) => `- **${c.model}**: ${c.details}`,
		),
		...renderListSection(
			"Frontier Shifts",
			filterChanges(changes, "frontier_shift"),
			(c) => `- **${c.model}**: ${c.details}`,
		),
		...renderProfileSection(profiles),
	);

	return lines.join("\n");
}

export async function saveChangelog(date: string, content: string): Promise<void> {
	await mkdir(CHANGELOG_DIR, { recursive: true });
	await writeFile(`${CHANGELOG_DIR}/${date}.md`, content, "utf-8");
}

// --- Models summary markdown ---

const TIER_ORDER: TierName[] = ["simple", "medium", "complex", "reasoning", "premium"];

function renderTierModels(
	tierName: TierName,
	models: ScatterPoint[],
	pareto: Set<string>,
	shortlisted: Set<string>,
): string[] {
	if (models.length === 0) return [];
	const lines = [
		`### ${tierName}`,
		"",
		"| Model | Provider | Blended $/M | Intel | Code | Math | Tok/s | Pareto | Shortlisted |",
		"|-------|----------|------------|-------|------|------|-------|--------|-------------|",
	];

	for (const m of models) {
		const pFlag = pareto.has(m.slug) ? "yes" : "";
		const sFlag = shortlisted.has(m.slug) ? "yes" : "";
		lines.push(
			`| ${m.slug} | ${m.provider} | $${m.blendedCost.toFixed(3)} | ${m.intelligenceIndex} | ${m.codingIndex ?? "-"} | ${m.mathIndex ?? "-"} | ${m.speed?.toFixed(0) ?? "-"} | ${pFlag} | ${sFlag} |`,
		);
	}

	lines.push("");
	return lines;
}

/**
 * Generate a human-readable markdown summary of all models organized by tier.
 * Shows shortlisted models prominently, with all qualifying models listed.
 */
export function generateModelsSummary(
	date: string,
	scatter: ScatterPoint[],
	pareto: ScatterPoint[],
	thresholds: Thresholds,
	shortlist: ShortlistResult,
): string {
	const paretoSlugs = new Set(pareto.map((p) => p.slug));
	const shortlistedSlugs = new Set(shortlist.shortlisted.keys());
	const lines: string[] = [
		`# Model Configuration — ${date}`,
		"",
		ATTRIBUTION,
		"",
		`${scatter.length} models evaluated, ${pareto.length} on Pareto frontier, ${shortlist.shortlisted.size} shortlisted for routing.`,
		"",
		"Shortlisted models are eligible for routing chains.",
		"Fixed tier thresholds (v2): not auto-calibrated from data distribution.",
		"",
	];

	// Group by tier
	for (const tierName of TIER_ORDER) {
		const thresh = thresholds.tiers[tierName];
		if (!thresh) continue;

		const tierModels = scatter.filter((p) => assignTiers(p, thresholds).includes(tierName));
		tierModels.sort((a, b) => costEfficiency(b) - costEfficiency(a));

		const desc = tierDescription(tierName, thresh);
		lines.push(`${desc}`, "");
		lines.push(...renderTierModels(tierName, tierModels, paretoSlugs, shortlistedSlugs));
	}

	// Unassigned models (don't meet any tier threshold)
	const assigned = new Set<string>();
	for (const tierName of TIER_ORDER) {
		for (const p of scatter) {
			if (assignTiers(p, thresholds).includes(tierName)) assigned.add(p.slug);
		}
	}
	const unassigned = scatter.filter((p) => !assigned.has(p.slug));
	if (unassigned.length > 0) {
		lines.push("### unassigned", "", "Models that don't meet any tier threshold:", "");
		for (const m of unassigned) {
			const sl = shortlistedSlugs.has(m.slug) ? " [SHORTLISTED]" : "";
			lines.push(
				`- **${m.slug}** (${m.provider}) — Intel: ${m.intelligenceIndex}, Cost: $${m.blendedCost.toFixed(3)}/M${sl}`,
			);
		}
		lines.push("");
	}

	return lines.join("\n");
}

function tierDescription(
	tierName: TierName,
	thresh: { maxBlendedCost: number | null; minIntelligence: number | null; minMathIndex?: number | null },
): string {
	const parts: string[] = [];
	if (thresh.maxBlendedCost != null) parts.push(`cost <= $${thresh.maxBlendedCost}/M`);
	if (thresh.minIntelligence != null) parts.push(`intel >= ${thresh.minIntelligence}`);
	if ("minMathIndex" in thresh && thresh.minMathIndex != null) parts.push(`math >= ${thresh.minMathIndex}`);
	const constraint = parts.length > 0 ? parts.join(", ") : "unconstrained";
	return `## ${tierName} (${constraint})`;
}

export async function saveModelsSummary(content: string): Promise<void> {
	await writeFile(MODELS_MD_PATH, content, "utf-8");
}
