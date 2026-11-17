import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { DATA_DIR, LIMITS } from "./config";

// Quick Access pins and Recent files, persisted as item ids in DATA_DIR/state.json.

interface State {
	pins: string[];
	recent: string[];
}

const STATE_FILE = path.join(DATA_DIR, "state.json");

let loaded: Promise<State> | null = null;
let writeChain: Promise<unknown> = Promise.resolve();

const strings = (value: unknown) =>
	Array.isArray(value)
		? value.filter((v): v is string => typeof v === "string")
		: [];

function load(): Promise<State> {
	loaded ??= readFile(STATE_FILE, "utf8")
		.then((raw) => {
			const data = JSON.parse(raw) as Partial<State>;
			return { pins: strings(data.pins), recent: strings(data.recent) };
		})
		.catch(() => ({ pins: [], recent: [] }));
	return loaded;
}

/** Apply `change` to the state and persist it (writes are serialized, atomic via rename). */
async function update(change: (state: State) => void): Promise<State> {
	const state = await load();
	change(state);
	const snapshot = JSON.stringify(state);
	writeChain = writeChain
		.then(async () => {
			await mkdir(DATA_DIR, { recursive: true });
			const tmp = `${STATE_FILE}.tmp`;
			await writeFile(tmp, snapshot, { mode: 0o600 });
			await rename(tmp, STATE_FILE);
		})
		.catch((error) =>
			console.error("[cloud-explorer] Failed to save state.json:", error),
		);
	await writeChain;
	return state;
}

export const getPins = async () => [...(await load()).pins];
export const getRecent = async () => [...(await load()).recent];

export const addPin = (id: string) =>
	update((s) => {
		if (!s.pins.includes(id)) s.pins.push(id);
	});

export const removePin = (id: string) =>
	update((s) => {
		s.pins = s.pins.filter((p) => p !== id);
	});

export const addRecent = (id: string) =>
	update((s) => {
		s.recent = [id, ...s.recent.filter((r) => r !== id)].slice(
			0,
			LIMITS.maxRecent,
		);
	});

const isSameOrInside = (id: string, ancestor: string) =>
	id === ancestor || id.startsWith(ancestor === "/" ? "/" : `${ancestor}/`);

/** Keep pins and recent items pointing at an item (or anything inside it) after it moved. */
export const renamePaths = (from: string, to: string) =>
	update((s) => {
		const move = (id: string) =>
			isSameOrInside(id, from) ? to + id.slice(from.length) : id;
		s.pins = [...new Set(s.pins.map(move))];
		s.recent = [...new Set(s.recent.map(move))];
	});

/** Forget pins and recent items for a deleted item (and anything inside it). */
export const forgetPaths = (ids: string[]) =>
	update((s) => {
		const gone = (id: string) =>
			ids.some((removed) => isSameOrInside(id, removed));
		s.pins = s.pins.filter((id) => !gone(id));
		s.recent = s.recent.filter((id) => !gone(id));
	});

/** Drop ids that no longer exist (found while reading them back). */
export const dropMissing = (missing: string[]) =>
	missing.length
		? update((s) => {
				s.pins = s.pins.filter((id) => !missing.includes(id));
				s.recent = s.recent.filter((id) => !missing.includes(id));
			})
		: Promise.resolve();
