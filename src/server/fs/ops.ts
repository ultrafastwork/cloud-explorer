import { cp, lstat, rename, rm } from "node:fs/promises";
import path from "node:path";
import { isNodeError } from "./errors";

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

/** Split `name.ext` into stem and extension (folders and dotfiles keep the whole name). */
function splitName(name: string, isDir: boolean): [stem: string, ext: string] {
	const ext = isDir ? "" : path.extname(name);
	return ext && ext !== name ? [name.slice(0, -ext.length), ext] : [name, ""];
}

/**
 * First free name in `dir`: `name`, then `name (2)`, `name (3)`... With `copySuffix`, a taken name
 * becomes `name - Copy`, `name - Copy (2)`... (Windows Explorer style).
 */
export async function uniqueName(
	dir: string,
	name: string,
	{ isDir = false, copySuffix = false } = {},
): Promise<string> {
	if (!(await exists(path.join(dir, name)))) return name;
	const [stem, ext] = splitName(name, isDir);
	const base = copySuffix ? `${stem} - Copy` : stem;
	for (let n = copySuffix ? 1 : 2; n < 10_000; n++) {
		const candidate = n === 1 ? `${base}${ext}` : `${base} (${n})${ext}`;
		if (!(await exists(path.join(dir, candidate)))) return candidate;
	}
	throw new Error("No free name found");
}
