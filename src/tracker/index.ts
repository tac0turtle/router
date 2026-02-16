import { fetchModels, filterViableModels } from "./api.js";
import { compareModels } from "./compare.js";
import { parseArgs } from "./config.js";
import { autoCalibrate, buildScatter, computePareto, formatScatterTable, thresholdsCalibrated } from "./frontier.js";
import { generateModelsSummary, generateReport, saveChangelog, saveModelsSummary } from "./report.js";
import { applyChanges, buildRegistry, generateProfiles, generateRoutingConfig } from "./rules.js";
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

async function resolveThresholds(scatter: ReturnType<typeof buildScatter>, mode: string): Promise<Thresholds> {
	const stored = await loadThresholds();
	const isManual = stored.calibration?.method === "manual";
	const isCalibrated = thresholdsCalibrated(stored);

	// Manual overrides are always respected
	if (isManual && isCalibrated) {
		console.log("[tracker] Using manual thresholds");
		return stored;
	}

	// Auto-calibrate from data
	console.log("[tracker] Auto-calibrating thresholds from data distribution...");
	const thresholds = autoCalibrate(scatter);
	console.log(formatThresholdsSummary(thresholds));

	// Persist auto-calibrated thresholds on save
	if (mode === "save") {
		await saveThresholds(thresholds);
		console.log("[tracker] Saved auto-calibrated thresholds to config/thresholds.json");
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

		const auto = autoCalibrate(scatter);
		console.log("\n=== Auto-Calibrated Thresholds ===\n");
		console.log(formatThresholdsSummary(auto));
		console.log(`\nTotal models: ${scatter.length}, Pareto frontier: ${pareto.length}`);
		console.log('\nTo override, set "calibration.method": "manual" in config/thresholds.json.');
		return;
	}

	// --- Resolve thresholds (auto or manual) ---
	const thresholds = await resolveThresholds(scatter, mode);

	// --- Build or diff the registry ---
	const currentRegistry = await loadRegistry();
	const hasModels = Object.keys(currentRegistry.models).length > 0;

	const { registry, changes } = hasModels
		? (() => {
				console.log("[tracker] Comparing against existing registry...");
				const changes = compareModels(currentRegistry, scatter, pareto);
				return { registry: applyChanges(currentRegistry, scatter, pareto, changes, thresholds), changes };
			})()
		: (() => {
				console.log("[tracker] No existing models — building registry from scratch");
				const registry = buildRegistry(scatter, pareto, thresholds);
				const changes = Object.keys(registry.models).map((slug) => ({
					kind: "new_model" as const,
					model: slug,
					details: "Initial import",
				}));
				return { registry, changes };
			})();

	// --- Generate profiles + routing config ---
	const profiles = generateProfiles(scatter, pareto, thresholds);
	const autoProfile = profiles.find((p) => p.name === "auto");
	if (!autoProfile) throw new Error("auto profile not generated");
	const routing = generateRoutingConfig(autoProfile);

	// --- Report ---
	const report = generateReport(today, changes, pareto, profiles);
	const modelsSummary = generateModelsSummary(today, scatter, pareto, thresholds);

	console.log(`\n[tracker] ${changes.length} changes detected`);

	if (mode === "dry-run") {
		console.log("\n=== Dry Run Report ===\n");
		console.log(report);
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
