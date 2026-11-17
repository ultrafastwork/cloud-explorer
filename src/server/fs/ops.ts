import { cp, lstat, rename, rm } from "node:fs/promises";
import path from "node:path";
import { isNodeError } from "./errors";
import { MAX_NAME_BYTES } from "./paths";

/** Whether anything (including a dangling symlink) exists at `abs`. */
export async function exists(abs: string): Promise<boolean> {
	try {
		await lstat(abs);
		return true;
	} catch (error) {
		if (isNodeError(error, "ENOENT", "ENOTDIR")) return false;
		throw error;
	}
}

/**
 * Copy a file or directory tree. Symlinks are copied as links (never followed); an existing
 * destination is an error.
 */
export const copyTree = (src: string, dest: string) =>
	cp(src, dest, {
		recursive: true,
		errorOnExist: true,
		force: false,
		verbatimSymlinks: true,
		preserveTimestamps: true,
	});

/** Remove a file or directory tree. Symlinks are removed, never followed. */
export const removeTree = (abs: string) =>
	rm(abs, { recursive: true, force: true, maxRetries: 2 });

/** Move with `rename`, falling back to copy + delete across file systems. */
export async function moveTree(src: string, dest: string): Promise<void> {
	try {
		await rename(src, dest);
	} catch (error) {
		if (!isNodeError(error, "EXDEV")) throw error;
		await copyTree(src, dest);
		await removeTree(src);
	}
}

/** Longer "extensions" (e.g. `notes.from the meeting with...`) are treated as part of the stem. */
const MAX_EXT_BYTES = 32;

/** Split `name.ext` into stem and extension (folders and dotfiles keep the whole name). */
function splitName(name: string, isDir: boolean): [stem: string, ext: string] {
	const ext = isDir ? "" : path.extname(name);
	return ext && ext !== name && Buffer.byteLength(ext) <= MAX_EXT_BYTES
		? [name.slice(0, -ext.length), ext]
		: [name, ""];
}

/**
 * `stem + suffix`, with `stem` shortened (at a character boundary) so the result fits in
 * MAX_NAME_BYTES. Keeps generated names such as `<long name> (2).txt` or `<long name>.zip` valid.
 */
function fitName(stem: string, suffix: string): string {
	const budget = MAX_NAME_BYTES - Buffer.byteLength(suffix);
	if (Buffer.byteLength(stem) <= budget) return stem + suffix;
	let kept = "";
	let bytes = 0;
	for (const char of stem) {
		bytes += Buffer.byteLength(char);
		if (bytes > budget) break;
		kept += char;
	}
	// No trailing spaces/dots before the suffix: Windows strips them from names.
	return kept.replace(/[ .]+$/, "") + suffix;
}

/**
 * First free name in `dir`: `name`, then `name (2)`, `name (3)`... With `copySuffix`, a taken name
 * becomes `name - Copy`, `name - Copy (2)`... (Windows Explorer style). Names that would exceed
 * MAX_NAME_BYTES are shortened, keeping the extension and the suffix.
 */
export async function uniqueName(
	dir: string,
	name: string,
	{ isDir = false, copySuffix = false } = {},
): Promise<string> {
	const [stem, ext] = splitName(name, isDir);
	const first = fitName(stem, ext);
	if (!(await exists(path.join(dir, first)))) return first;
	const copy = copySuffix ? " - Copy" : "";
	for (let n = copySuffix ? 1 : 2; n < 10_000; n++) {
		const candidate = fitName(stem, `${copy}${n === 1 ? "" : ` (${n})`}${ext}`);
		if (!(await exists(path.join(dir, candidate)))) return candidate;
	}
	throw new Error("No free name found");
}
