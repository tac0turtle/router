import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { AA_API_URL, CACHE_PATH, CACHE_TTL_MS, getApiKey } from "./config.js";
import type { AAModel, AAResponse } from "./types.js";

interface CacheEntry {
	fetchedAt: string;
	data: AAModel[];
}

async function readCache(): Promise<AAModel[] | null> {
	try {
		const raw = await readFile(CACHE_PATH, "utf-8");
		const entry = JSON.parse(raw) as CacheEntry;
		const age = Date.now() - new Date(entry.fetchedAt).getTime();
		if (age > CACHE_TTL_MS) {
			console.log(`[tracker] Cache expired (${(age / 3600000).toFixed(1)}h old)`);
			return null;
		}
		console.log(`[tracker] Using cached API data (${(age / 3600000).toFixed(1)}h old, ${entry.data.length} models)`);
		return entry.data;
	} catch {
		return null;
	}
}

async function writeCache(data: AAModel[]): Promise<void> {
	const entry: CacheEntry = { fetchedAt: new Date().toISOString(), data };
	await mkdir(dirname(CACHE_PATH), { recursive: true });
	await writeFile(CACHE_PATH, JSON.stringify(entry), "utf-8");
}

async function fetchFromAPI(): Promise<AAModel[]> {
	const key = getApiKey();
	const res = await fetch(AA_API_URL, {
		headers: { "x-api-key": key },
	});

	if (!res.ok) {
		const body = await res.text().catch(() => "");
		throw new Error(`AA API returned ${res.status}: ${body.slice(0, 200)}`);
	}

	const json = (await res.json()) as AAResponse;

	if (!json.data || !Array.isArray(json.data)) {
		throw new Error("AA API response missing data array");
	}

	return json.data;
}

/**
 * Fetch models with local file cache (6h TTL).
 * Pass noCache=true to force a fresh fetch.
 */
export async function fetchModels(noCache = false): Promise<AAModel[]> {
	if (!noCache) {
		const cached = await readCache();
		if (cached) return cached;
	}

	console.log("[tracker] Fetching fresh data from AA API...");
	const data = await fetchFromAPI();
	await writeCache(data);
	console.log(`[tracker] Cached ${data.length} models to ${CACHE_PATH}`);
	return data;
}

/** Filter to models that have pricing and at least an intelligence score */
export function filterViableModels(models: AAModel[]): AAModel[] {
	return models.filter((m) => {
		const hasInput = m.pricing.price_1m_input_tokens != null;
		const hasOutput = m.pricing.price_1m_output_tokens != null;
		const hasIntel = m.evaluations.artificial_analysis_intelligence_index != null;
		return hasInput && hasOutput && hasIntel;
	});
}
