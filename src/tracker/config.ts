import type { RunMode } from "./types.js";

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

/** Minimum intelligence index to include a model at all */
export const MIN_INTELLIGENCE_FLOOR = 15;

/** Maximum models per tier in a fallback chain */
export const MAX_CHAIN_LENGTH = 7;

/** Price increase threshold that triggers a warning (20%) */
export const PRICE_INCREASE_WARN_PCT = 0.2;

/** Minimum intelligence index for free models to be considered */
export const FREE_MODEL_MIN_INTELLIGENCE = 30;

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
