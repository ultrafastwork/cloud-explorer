import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";

// Server-only configuration, read once from the environment.

// `pnpm dev` doesn't load `.env` into process.env; existing variables win over the file.
if (existsSync(".env")) {
	try {
		process.loadEnvFile(".env");
	} catch {
		// Malformed .env: fall back to the real environment.
	}
}

const env = process.env;
const MB = 1024 * 1024;

const positiveInt = (value: string | undefined, fallback: number) => {
	const n = Number(value);
	return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

const defaultDataDir = () => {
	if (process.platform === "win32")
		return path.join(
			env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"),
			"cloud-explorer",
		);
	return path.join(
		env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share"),
		"cloud-explorer",
	);
};

/** Directory the explorer is sandboxed to. Every item id is relative to it. */
export const ROOT_DIR = path.resolve(env.EXPLORER_ROOT || os.homedir());

/** Trash, pins, recent items and the session secret live here. Hidden and protected when inside the root. */
export const DATA_DIR = path.resolve(env.EXPLORER_DATA_DIR || defaultDataDir());

/** Login password. Without it every file operation is refused. */
export const PASSWORD = env.EXPLORER_PASSWORD || "";

export const LIMITS = {
	/** Entries returned by one directory listing. */
	maxListEntries: positiveInt(env.EXPLORER_MAX_LIST_ENTRIES, 5000),
	/** Largest file opened in the text viewer / editor. */
	maxTextBytes: positiveInt(env.EXPLORER_MAX_TEXT_MB, 2) * MB,
	/** Largest single upload. */
	maxUploadBytes: positiveInt(env.EXPLORER_MAX_UPLOAD_MB, 1024) * MB,
	/** Zip creation: entries and total uncompressed size. */
	maxArchiveEntries: positiveInt(env.EXPLORER_MAX_ARCHIVE_ENTRIES, 20_000),
	maxArchiveBytes: positiveInt(env.EXPLORER_MAX_ARCHIVE_MB, 2048) * MB,
	/** Zip extraction: entries, total uncompressed size and compression ratio (zip bombs). */
	maxExtractEntries: positiveInt(env.EXPLORER_MAX_EXTRACT_ENTRIES, 20_000),
	maxExtractBytes: positiveInt(env.EXPLORER_MAX_EXTRACT_MB, 4096) * MB,
	maxExtractRatio: 200,
	/** Items kept in Recent. */
	maxRecent: 20,
};
