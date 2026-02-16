import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { MODELS_PATH, PROFILES_DIR, ROUTING_PATH, THRESHOLDS_PATH } from "./config.js";
import type { ModelRegistry, Profile, RoutingConfig, Thresholds } from "./types.js";

export async function readJSON<T>(path: string): Promise<T> {
	const raw = await readFile(path, "utf-8");
	return JSON.parse(raw) as T;
}

async function writeJSON(path: string, data: unknown): Promise<void> {
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, `${JSON.stringify(data, null, 2)}\n`, "utf-8");
}

export async function loadRegistry(): Promise<ModelRegistry> {
	return readJSON<ModelRegistry>(MODELS_PATH);
}

export async function loadThresholds(): Promise<Thresholds> {
	return readJSON<Thresholds>(THRESHOLDS_PATH);
}

export async function saveRegistry(registry: ModelRegistry): Promise<void> {
	await writeJSON(MODELS_PATH, registry);
}

export async function saveThresholds(thresholds: Thresholds): Promise<void> {
	await writeJSON(THRESHOLDS_PATH, thresholds);
}

export async function saveProfile(profile: Profile): Promise<void> {
	await writeJSON(`${PROFILES_DIR}/${profile.name}.json`, profile);
}

export async function saveProfiles(profiles: Profile[]): Promise<void> {
	for (const profile of profiles) {
		await saveProfile(profile);
	}
}

export async function saveRoutingConfig(config: RoutingConfig): Promise<void> {
	await writeJSON(ROUTING_PATH, config);
}
