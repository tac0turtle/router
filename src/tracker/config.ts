import type { RunMode, Thresholds } from "./types.js";

export const AA_API_URL = "https://artificialanalysis.ai/api/v2/data/llms/models";

export const CONFIG_DIR = "config";
export const MODELS_PATH = `${CONFIG_DIR}/models.json`;
export const THRESHOLDS_PATH = `${CONFIG_DIR}/thresholds.json`;
export const PROFILES_DIR = `${CONFIG_DIR}/profiles`;
export const CHANGELOG_DIR = `${CONFIG_DIR}/changelog`;
export const ROUTING_PATH = `${CONFIG_DIR}/routing.json`;
export const MODELS_MD_PATH = `${CONFIG_DIR}/MODELS.md`;
export const CACHE_PATH = `${CONFIG_DIR}/.aa-cache.json`;

/** Cache TTL: 6 hours in ms. Avoids burning API quota during dev iterations. */
export const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export const PROFILE_NAMES = ["auto", "eco", "premium", "agentic", "free"] as const;

/** 3:1 input:output weighting for blended cost */
export const INPUT_WEIGHT = 3;
export const OUTPUT_WEIGHT = 1;

/** Minimum intelligence index to include a model in the registry at all */
export const MIN_INTELLIGENCE_FLOOR = 15;

/** Maximum models per tier in a fallback chain (primary + 4 fallback = 5 total) */
export const MAX_CHAIN_LENGTH = 5;

/** Price increase threshold that triggers a warning (20%) */
export const PRICE_INCREASE_WARN_PCT = 0.2;

/** Minimum intelligence index for free models to be considered */
export const FREE_MODEL_MIN_INTELLIGENCE = 30;

// --- Shortlist pipeline constants ---

/** Number of top models by intelligence to always shortlist (Stage 2) */
export const FRONTIER_TOP_N = 15;

/** Maximum blended cost for cheap utility models (Stage 3) */
export const CHEAP_UTILITY_MAX_COST = 0.5;

/** Minimum intelligence for cheap utility models (Stage 3) */
export const CHEAP_UTILITY_MIN_INTEL = 20;

/** Maximum variants to keep per model family after dedup (Stage 5) */
export const MAX_VARIANTS_PER_FAMILY = 3;

/** Maximum models per provider in the shortlist (Stage 6) */
export const MAX_MODELS_PER_PROVIDER = 5;

// --- Static tier thresholds (v2: fixed, not auto-calibrated) ---

/**
 * Fixed tier thresholds based on semantic intent.
 * These don't shift with the data distribution. Bump manually if the market moves.
 */
export const STATIC_THRESHOLDS: Thresholds = {
	tiers: {
		simple: { maxBlendedCost: 0.5, minIntelligence: 15 },
		medium: { maxBlendedCost: 2.0, minIntelligence: 35 },
		complex: { maxBlendedCost: 5.0, minIntelligence: 40 },
		reasoning: { maxBlendedCost: 5.0, minIntelligence: 40, minMathIndex: 50 },
		premium: { maxBlendedCost: null, minIntelligence: 45 },
	},
};

/** Premium tier additionally requires top N by intelligence */
export const PREMIUM_TOP_N = 15;

export function getApiKey(): string {
	const key = process.env.AA_API_KEY;
	if (!key) {
		throw new Error("AA_API_KEY environment variable is required");
	}
	return key;
}

export interface CLIArgs {
	mode: RunMode;
	noCache: boolean;
}

export function parseArgs(argv: string[]): CLIArgs {
	const noCache = argv.includes("--no-cache");
	if (argv.includes("--explore")) return { mode: "explore", noCache };
	if (argv.includes("--save")) return { mode: "save", noCache };
	return { mode: "dry-run", noCache };
}
