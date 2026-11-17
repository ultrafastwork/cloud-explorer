import { realpath } from "node:fs/promises";
import path from "node:path";
import { ROOT_ID } from "~/types/explorer";
import { DATA_DIR, ROOT_DIR } from "./config";
import { FsError, isNodeError } from "./errors";

// The sandbox. Ids are POSIX paths relative to ROOT_DIR; `resolve()` is the only way to turn one
// into an absolute path, and it refuses anything that ends up outside ROOT_DIR (`..`, symlinks).

const CASE_INSENSITIVE =
	process.platform === "win32" || process.platform === "darwin";
const fold = (p: string) => (CASE_INSENSITIVE ? p.toLowerCase() : p);

/** Whether `child` is `parent` or inside it (both absolute, same form). */
export function isInside(child: string, parent: string): boolean {
	const rel = path.relative(fold(parent), fold(child));
	return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

let realRootPromise: Promise<string> | null = null;

/** Canonical ROOT_DIR (symlinks and 8.3 names resolved). */
export function realRoot(): Promise<string> {
	realRootPromise ??= realpath(ROOT_DIR).catch((error) => {
		realRootPromise = null;
		console.error(`[cloud-explorer] EXPLORER_ROOT is not usable: ${ROOT_DIR}`);
		throw isNodeError(error, "ENOENT")
			? new FsError(
					"root_missing",
					"The explorer root directory does not exist.",
					500,
				)
			: error;
	});
	return realRootPromise;
}

const CONTROL_CHARS = /[\x00-\x1f\x7f]/;

/** Validate and normalize an item id: `/a/b`, no `..`, no control characters. */
export function normalizeId(id: unknown): string {
	if (typeof id !== "string")
		throw new FsError("invalid_path", "Invalid path.", 400);
	if (CONTROL_CHARS.test(id))
		throw new FsError(
			"invalid_path",
			"The path contains invalid characters.",
			400,
		);
	const parts: string[] = [];
	for (const segment of id.replace(/\\/g, "/").split("/")) {
		if (!segment || segment === ".") continue;
		if (segment === "..")
			throw new FsError("invalid_path", 'Paths may not contain "..".', 400);
		parts.push(segment);
	}
	return ROOT_ID + parts.join("/");
}

export const parentIdOf = (id: string): string | null =>
	id === ROOT_ID ? null : path.posix.dirname(id);

export const joinId = (parentId: string, name: string) =>
	parentId === ROOT_ID ? `/${name}` : `${parentId}/${name}`;

/** Id of an absolute path inside ROOT_DIR, or null if it's outside. */
export function toId(abs: string): string | null {
	if (!isInside(abs, ROOT_DIR)) return null;
	const rel = path.relative(ROOT_DIR, abs);
	return ROOT_ID + rel.split(path.sep).filter(Boolean).join("/");
}

const WINDOWS_RESERVED = /[<>:"|?*]/;

/** Longest file or folder name, in UTF-8 bytes (the limit of ext4 and friends; NTFS allows more). */
export const MAX_NAME_BYTES = 255;

/** Validate a single file or folder name (no separators, no `.`/`..`). */
export function validateName(name: unknown): string {
	const value = typeof name === "string" ? name.trim() : "";
	if (!value)
		throw new FsError("invalid_name", "The name cannot be empty.", 400);
	if (value === "." || value === "..")
		throw new FsError("invalid_name", "That name is not allowed.", 400);
	if (/[/\\]/.test(value) || CONTROL_CHARS.test(value))
		throw new FsError(
			"invalid_name",
			'Names cannot contain "/", "\\" or control characters.',
			400,
		);
	if (process.platform === "win32" && WINDOWS_RESERVED.test(value))
		throw new FsError(
			"invalid_name",
			'Names cannot contain < > : " | ? or *.',
			400,
		);
	if (Buffer.byteLength(value) > MAX_NAME_BYTES)
		throw new FsError(
			"invalid_name",
			`The name is too long (at most ${MAX_NAME_BYTES} bytes; non-Latin characters take 2-4 bytes each).`,
			400,
		);
	return value;
}

/** Whether an absolute path is (or is inside) the app's data directory. */
export const isDataPath = (abs: string) => isInside(abs, DATA_DIR);

/** Canonical form of `abs`, or of its deepest existing ancestor plus the missing tail. */
async function canonical(abs: string): Promise<string> {
	let probe = abs;
	const tail: string[] = [];
	for (;;) {
		try {
			return path.join(await realpath(probe), ...tail);
		} catch (error) {
			if (!isNodeError(error, "ENOENT", "ENOTDIR")) throw error;
			const parent = path.dirname(probe);
			if (parent === probe) throw error;
			tail.unshift(path.basename(probe));
			probe = parent;
		}
	}
}

export interface Resolved {
	id: string;
	abs: string;
}

/**
 * Resolve an id to an absolute path inside the sandbox.
 *
 * - `follow: true` (reading, listing, writing into): the item itself may be a symlink, but its
 *   target must stay inside the root.
 * - `follow: false` (rename, move, delete, copy source): only the parent directory is checked, so a
 *   symlink is handled as the link itself, wherever it points.
 *
 * The app's data directory is refused either way.
 */
export async function resolve(
	id: unknown,
	{ follow }: { follow: boolean },
): Promise<Resolved> {
	const normalized = normalizeId(id);
	const abs = path.join(ROOT_DIR, ...normalized.split("/").filter(Boolean));
	const root = await realRoot();

	const checked =
		follow || normalized === ROOT_ID
			? await canonical(abs)
			: path.join(await canonical(path.dirname(abs)), path.basename(abs));

	if (!isInside(checked, root))
		throw new FsError(
			"outside_root",
			"The path points outside the explorer root.",
			403,
		);
	if (isDataPath(abs) || isDataPath(checked))
		throw new FsError(
			"protected_path",
			"The explorer's own data folder cannot be accessed.",
			403,
		);

	return { id: normalized, abs };
}

/** Refuse operations that would change the root itself. */
export function assertNotRoot(resolved: Resolved, action: string) {
	if (resolved.id === ROOT_ID)
		throw new FsError(
			"protected_path",
			`The root folder cannot be ${action}.`,
			403,
		);
}
