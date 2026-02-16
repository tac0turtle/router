import { fetchModels, filterViableModels } from "./api.js";
import { compareModels } from "./compare.js";
import { parseArgs } from "./config.js";
import { buildScatter, computePareto, formatScatterTable, getThresholds } from "./frontier.js";
import { generateModelsSummary, generateReport, saveChangelog, saveModelsSummary } from "./report.js";
import {
	annotateShortlist,
	applyChanges,
	buildRegistry,
	buildShortlist,
	generateProfiles,
	generateRoutingConfig,
	selectOrchestrator,
} from "./rules.js";
import type { Thresholds } from "./types.js";
import {
	loadRegistry,
	loadThresholds,
	saveProfiles,
	saveRegistry,
	saveRoutingConfig,
	saveThresholds,
} from "./updater.js";

function formatThresholdsSummary(thresholds: Thresholds): string {
	const lines: string[] = [];
	for (const [tier, t] of Object.entries(thresholds.tiers)) {
		const parts: string[] = [];
		if (t.maxBlendedCost != null) parts.push(`cost<=$${t.maxBlendedCost}`);
		if (t.minIntelligence != null) parts.push(`intel>=${t.minIntelligence}`);
		if ("minMathIndex" in t && t.minMathIndex != null) parts.push(`math>=${t.minMathIndex}`);
		lines.push(`  ${tier}: ${parts.join(", ") || "(unconstrained)"}`);
	}
	return lines.join("\n");
}

async function resolveThresholds(mode: string): Promise<Thresholds> {
	let stored: Thresholds | null = null;
	try {
		stored = await loadThresholds();
	} catch {
		// No stored thresholds — use static defaults
	}

	// Check if stored thresholds were manually overridden
	// v2: static by default, but allow manual overrides in thresholds.json
	if (stored) {
		const raw = stored as unknown as Record<string, unknown>;
		if ("calibration" in raw) {
			const cal = raw.calibration as { method?: string } | undefined;
			if (cal?.method === "manual") {
				console.log("[tracker] Using manual threshold overrides from config/thresholds.json");
				return stored;
			}
		}
	}

	// Use static thresholds (v2 default)
	const thresholds = getThresholds();
	console.log("[tracker] Using static tier thresholds (v2):");
	console.log(formatThresholdsSummary(thresholds));

	if (mode === "save") {
		await saveThresholds(thresholds);
	}

	return thresholds;
}

async function main(): Promise<void> {
	const { mode, noCache } = parseArgs(process.argv);
	const today = new Date().toISOString().slice(0, 10);

	console.log(`[tracker] mode=${mode} date=${today}${noCache ? " (no-cache)" : ""}`);

	const raw = await fetchModels(noCache);
	const viable = filterViableModels(raw);
	console.log(`[tracker] ${raw.length} total models, ${viable.length} with pricing + intelligence`);

	const scatter = buildScatter(viable);
	const pareto = computePareto(scatter);
	console.log(`[tracker] ${scatter.length} scatter points, ${pareto.length} on Pareto frontier`);

	// --- Explore mode: dump data and exit ---
	if (mode === "explore") {
		console.log("\n=== Cost vs Intelligence Scatter ===\n");
		console.log(formatScatterTable(scatter, pareto));
		console.log("\n=== Pareto Frontier ===\n");
		console.log(formatScatterTable(pareto, pareto));

		const thresholds = getThresholds();
		console.log("\n=== Static Tier Thresholds (v2) ===\n");
		console.log(formatThresholdsSummary(thresholds));
		console.log(`\nTotal models: ${scatter.length}, Pareto frontier: ${pareto.length}`);

		// Show shortlist summary
		const shortlist = buildShortlist(scatter, pareto);
		console.log(`\nShortlisted: ${shortlist.shortlisted.size} models`);
		for (const [slug, reason] of shortlist.shortlisted) {
			console.log(`  ${slug}: ${reason}`);
		}

		return;
	}

	// --- Resolve thresholds ---
	const thresholds = await resolveThresholds(mode);

	// --- Build shortlist ---
	const shortlist = buildShortlist(scatter, pareto);
	console.log(`[tracker] Shortlisted ${shortlist.shortlisted.size} models from ${scatter.length}`);

	// --- Build or diff the registry ---
	const currentRegistry = await loadRegistry();
	const hasModels = Object.keys(currentRegistry.models).length > 0;

	const { registry, changes } = hasModels
		? (() => {
				console.log("[tracker] Comparing against existing registry...");
				const changes = compareModels(currentRegistry, scatter, pareto);
				const updated = applyChanges(currentRegistry, scatter, pareto, changes, thresholds);
				return { registry: annotateShortlist(updated, shortlist), changes };
			})()
		: (() => {
				console.log("[tracker] No existing models — building registry from scratch");
				const registry = buildRegistry(scatter, pareto, thresholds, shortlist);
				const changes = Object.keys(registry.models).map((slug) => ({
					kind: "new_model" as const,
					model: slug,
					details: "Initial import",
				}));
				return { registry, changes };
			})();

	// --- Select orchestrator ---
	const orchestrator = selectOrchestrator(scatter);
	console.log(`[tracker] Orchestrator: ${orchestrator.model} (fallback: ${orchestrator.fallback})`);

	// --- Generate profiles + routing config ---
	const profiles = generateProfiles(scatter, pareto, thresholds, shortlist);
	const autoProfile = profiles.find((p) => p.name === "auto");
	if (!autoProfile) throw new Error("auto profile not generated");
	const routing = generateRoutingConfig(autoProfile, orchestrator);

	// --- Report ---
	const report = generateReport(today, changes, pareto, profiles);
	const modelsSummary = generateModelsSummary(today, scatter, pareto, thresholds, shortlist);

	console.log(`\n[tracker] ${changes.length} changes detected`);

	if (mode === "dry-run") {
		console.log("\n=== Dry Run Report ===\n");
		console.log(report);
		console.log("\n=== Orchestrator ===\n");
		console.log(`  Primary: ${orchestrator.model}`);
		console.log(`  Fallback: ${orchestrator.fallback}`);
		console.log("\n=== Routing Config ===\n");
		for (const [tier, r] of Object.entries(routing.tiers)) {
			const chain = r.primary ? [r.primary, ...r.fallback].join(" -> ") : "(empty)";
			console.log(`  ${tier}: ${chain}`);
		}
		console.log("\n=== Models by Tier ===\n");
		console.log(modelsSummary);
		return;
	}

	// --- Save mode ---
	console.log("[tracker] Writing config files...");
	await saveRegistry(registry);
	await saveRoutingConfig(routing);
	await saveProfiles(profiles);
	await saveChangelog(today, report);
	await saveModelsSummary(modelsSummary);

	console.log("[tracker] Done.");
	console.log(`  config/models.json — ${Object.keys(registry.models).length} models`);
	console.log(`  (${shortlist.shortlisted.size} shortlisted, ${shortlist.rejected.size} not selected)`);
	console.log("  config/routing.json — active routing table");
	console.log("  config/MODELS.md — models by tier");
	console.log(`  config/profiles/ — ${profiles.length} profiles`);
	console.log(`  config/changelog/${today}.md`);

	// Exit 1 if significant changes (frontier shifts, new candidates, removals)
	const significant = changes.some(
		(c) => c.kind === "new_frontier_model" || c.kind === "model_unavailable" || c.kind === "frontier_shift",
	);

	if (significant) {
		console.log("[tracker] Significant changes detected — exit 1");
		process.exit(1);
	}
}

main().catch((err) => {
	console.error("[tracker] Fatal:", err);
	process.exit(2);
});
