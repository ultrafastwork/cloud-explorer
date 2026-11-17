import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import {
	chmod,
	lstat,
	mkdir,
	open,
	readdir,
	readFile,
	rename,
	rm,
	stat,
	writeFile,
} from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
	FileType,
	ROOT_ID,
	type ClipboardOperation,
	type FileSystemItem,
	type RootInfo,
	type TextFileContent,
} from "~/types/explorer";
import { createZip, extractZip } from "./archive";
import { LIMITS, ROOT_DIR } from "./config";
import { FsError, toFsError } from "./errors";
import { compareItems, mapLimit, rootName, statItem } from "./items";
import { copyTree, exists, moveTree, removeTree, uniqueName } from "./ops";
import {
	assertNotRoot,
	isDataPath,
	isInside,
	joinId,
	normalizeId,
	parentIdOf,
	resolve,
	toId,
	type Resolved,
	validateName,
} from "./paths";
import * as state from "./state";
import * as trash from "./trash";

// Every file operation of the explorer. Ids come from the network: always go through `resolve()`.

const MB = 1024 * 1024;

const virtualFolder = (id: string, name: string): FileSystemItem => ({
	id,
	parentId: null,
	name,
	type: FileType.FOLDER,
	updatedAt: new Date().toISOString(),
});

/** Run `fn` for each id; keep going on failure and report the failures together. */
async function forEach(
	ids: string[],
	verb: string,
	fn: (id: string) => Promise<void>,
): Promise<void> {
	const failures: FsError[] = [];
	for (const id of ids) {
		try {
			await fn(id);
		} catch (error) {
			failures.push(toFsError(error));
		}
	}
	if (failures.length === 0) return;
	if (ids.length === 1) throw failures[0];
	throw new FsError(
		failures[0].code,
		`Could not ${verb} ${failures.length} of ${ids.length} items: ${failures[0].message}`,
		failures[0].status,
	);
}

async function requireDirectory(id: unknown): Promise<Resolved> {
	const resolved = await resolve(id, { follow: true });
	if (!(await stat(resolved.abs)).isDirectory())
		throw new FsError("not_a_directory", "The path is not a folder.", 400);
	return resolved;
}

async function requireFile(id: unknown): Promise<Resolved & { size: number }> {
	const resolved = await resolve(id, { follow: true });
	const stats = await stat(resolved.abs);
	if (!stats.isFile())
		throw new FsError("not_a_file", "The path is not a file.", 400);
	return { ...resolved, size: stats.size };
}

// --- Reading ---------------------------------------------------------------------------------

export const getRootInfo = (): RootInfo => ({
	name: rootName(),
	path: ROOT_DIR,
});

async function listDirectory(
	id: string,
	foldersOnly = false,
): Promise<FileSystemItem[]> {
	const dir = await requireDirectory(id);
	const dirents = await readdir(dir.abs, { withFileTypes: true });
	const visible = dirents.filter(
		(d) => !isDataPath(path.join(dir.abs, d.name)),
	);
	if (visible.length > LIMITS.maxListEntries)
		console.warn(
			`[cloud-explorer] ${dir.id} has ${visible.length} entries; listing the first ${LIMITS.maxListEntries}.`,
		);
	const items = await mapLimit(
		visible.slice(0, LIMITS.maxListEntries),
		32,
		async (dirent) => {
			try {
				return await statItem(
					path.join(dir.abs, dirent.name),
					joinId(dir.id, dirent.name),
				);
			} catch {
				return null; // Vanished or unreadable while listing.
			}
		},
	);
	return items
		.filter(
			(i): i is FileSystemItem =>
				!!i && (!foldersOnly || i.type === FileType.FOLDER),
		)
		.sort(compareItems);
}

/** Items that still exist, in `ids` order; missing ones are forgotten. */
async function existingItems(ids: string[]): Promise<FileSystemItem[]> {
	const missing: string[] = [];
	const items = await mapLimit(ids, 16, async (id) => {
		try {
			const { abs } = await resolve(id, { follow: false });
			return await statItem(abs, normalizeId(id));
		} catch {
			missing.push(id);
			return null;
		}
	});
	await state.dropMissing(missing);
	return items.filter((i): i is FileSystemItem => !!i);
}

export async function getItems(id: string): Promise<FileSystemItem[]> {
	if (id === "recent") return existingItems(await state.getRecent());
	if (id === "trash") return trash.listTrash();
	if (id === "system_stats") return [];
	return listDirectory(id);
}

export const getFolderChildren = (id: string) => listDirectory(id, true);

export async function getPath(id: string): Promise<FileSystemItem[]> {
	if (id === "recent") return [virtualFolder("recent", "Recent")];
	if (id === "trash") return [virtualFolder("trash", "Trash")];
	if (id === "system_stats")
		return [virtualFolder("system_stats", "System Dashboard")];
	const normalized = normalizeId(id);
	const crumbs = [virtualFolder(ROOT_ID, rootName())];
	let current = ROOT_ID;
	for (const segment of normalized.split("/").filter(Boolean)) {
		const next = joinId(current, segment);
		crumbs.push({ ...virtualFolder(next, segment), parentId: current });
		current = next;
	}
	return crumbs;
}

/**
 * Resolve what the user typed in the address bar to a folder id: a root-relative path
 * (`/var/log`), an absolute server path inside the root, `~`, or a virtual location.
 */
export async function resolvePathInput(input: string): Promise<string | null> {
	const value = input.trim();
	const lower = value.toLowerCase();
	if (!value || value === "~" || lower === "root") return ROOT_ID;
	if (lower === "recent" || lower === "trash") return lower;
	if (lower === "system" || lower === "system_stats") return "system_stats";

	const candidates: string[] = [];
	if (path.isAbsolute(value)) {
		const id = toId(path.resolve(value));
		if (id) candidates.push(id);
	}
	candidates.push(value.startsWith("~") ? value.slice(1) : value);

	for (const candidate of candidates) {
		try {
			return (await requireDirectory(candidate)).id;
		} catch {
			// Try the next interpretation.
		}
	}
	return null;
}

export async function readText(id: string): Promise<TextFileContent> {
	const file = await requireFile(id);
	if (file.size > LIMITS.maxTextBytes)
		throw new FsError(
			"file_too_large",
			`The file is too large to open here (max ${Math.round(LIMITS.maxTextBytes / MB)} MB). Download it instead.`,
			413,
		);
	const buffer = await readFile(file.abs);
	if (buffer.subarray(0, 8000).includes(0))
		return { content: null, binary: true };
	return { content: buffer.toString("utf8"), binary: false };
}

// --- Creating and editing --------------------------------------------------------------------

export async function createFolder(
	parentId: string,
	name: string,
): Promise<FileSystemItem> {
	const parent = await requireDirectory(parentId);
	const finalName = await uniqueName(parent.abs, validateName(name), {
		isDir: true,
	});
	const abs = path.join(parent.abs, finalName);
	await mkdir(abs);
	return statItem(abs, joinId(parent.id, finalName));
}

export async function createFile(
	parentId: string,
	name: string,
	content: string,
): Promise<FileSystemItem> {
	const parent = await requireDirectory(parentId);
	const finalName = await uniqueName(parent.abs, validateName(name));
	const abs = path.join(parent.abs, finalName);
	await writeFile(abs, content, { flag: "wx" });
	return statItem(abs, joinId(parent.id, finalName));
}

export async function writeText(
	id: string,
	content: string,
): Promise<FileSystemItem> {
	const file = await requireFile(id);
	if (Buffer.byteLength(content) > LIMITS.maxTextBytes)
		throw new FsError(
			"file_too_large",
			"The content is too large to save here.",
			413,
		);
	// Write in place (not temp + rename) so the file keeps its owner, mode and hard links.
	await writeFile(file.abs, content);
	await state.addRecent(file.id);
	return statItem(file.abs, file.id);
}

export async function renameItem(
	id: string,
	newName: string,
): Promise<FileSystemItem> {
	const name = validateName(newName);
	const source = await resolve(id, { follow: false });
	assertNotRoot(source, "renamed");
	const destination = path.join(path.dirname(source.abs), name);
	const destinationId = joinId(parentIdOf(source.id)!, name);
	if (destination === source.abs) return statItem(source.abs, source.id);

	// A case-only rename on a case-insensitive file system finds the source itself.
	if (await exists(destination)) {
		const [a, b] = await Promise.all([lstat(source.abs), lstat(destination)]);
		if (a.ino !== b.ino || a.dev !== b.dev)
			throw new FsError(
				"target_exists",
				`"${name}" already exists in this folder.`,
				409,
			);
	}
	await rename(source.abs, destination);
	await state.renamePaths(source.id, destinationId);
	return statItem(destination, destinationId);
}

// --- Copy, move, delete ----------------------------------------------------------------------

export async function pasteItems(
	ids: string[],
	targetId: string,
	operation: ClipboardOperation,
): Promise<void> {
	if (targetId === "trash") return trashItems(ids);
	const target = await requireDirectory(targetId);
	const verb = operation === "move" ? "move" : "copy";

	await forEach(ids, verb, async (id) => {
		const source = await resolve(id, { follow: false });
		assertNotRoot(source, verb === "move" ? "moved" : "copied");
		const sourceStats = await lstat(source.abs);
		if (isInside(target.abs, source.abs))
			throw new FsError(
				"invalid_destination",
				"A folder cannot be moved or copied into itself.",
				400,
			);

		const name = path.basename(source.abs);
		const sameFolder = path.dirname(source.abs) === target.abs;
		if (operation === "move" && sameFolder) return;

		const finalName = await uniqueName(target.abs, name, {
			isDir: sourceStats.isDirectory(),
			copySuffix: operation === "copy" && sameFolder,
		});
		const destination = path.join(target.abs, finalName);
		if (operation === "move") {
			await moveTree(source.abs, destination);
			await state.renamePaths(source.id, joinId(target.id, finalName));
		} else {
			await copyTree(source.abs, destination);
		}
	});
}

export async function trashItems(ids: string[]): Promise<void> {
	const removed: string[] = [];
	try {
		await forEach(ids, "delete", async (id) => {
			const item = await resolve(id, { follow: false });
			assertNotRoot(item, "deleted");
			await trash.moveToTrash(item.id, item.abs);
			removed.push(item.id);
		});
	} finally {
		await state.forgetPaths(removed);
	}
}

export async function restoreItems(ids: string[]): Promise<void> {
	await forEach(ids, "restore", async (id) => {
		await trash.restoreFromTrash(id);
	});
}

/** Delete for good: Trash entries, or (outside the Trash) items directly. */
export async function deletePermanently(ids: string[]): Promise<void> {
	const removed: string[] = [];
	try {
		await forEach(ids, "delete", async (id) => {
			if (trash.isTrashId(id)) return trash.deleteFromTrash(id);
			const item = await resolve(id, { follow: false });
			assertNotRoot(item, "deleted");
			if (!(await exists(item.abs)))
				throw new FsError(
					"not_found",
					"The file or folder does not exist.",
					404,
				);
			await removeTree(item.abs);
			removed.push(item.id);
		});
	} finally {
		await state.forgetPaths(removed);
	}
}

export const emptyTrash = () => trash.emptyTrash();

// --- Archives --------------------------------------------------------------------------------

/** Zip items of one folder into `<name>.zip` (one item) or `Archive.zip`, next to them. */
export async function zipItems(ids: string[]): Promise<FileSystemItem> {
	if (ids.length === 0)
		throw new FsError("invalid_paths", "Nothing to compress.", 400);
	const sources = await Promise.all(
		ids.map((id) => resolve(id, { follow: false })),
	);
	for (const source of sources) assertNotRoot(source, "compressed");
	const parentId = parentIdOf(sources[0].id)!;
	if (sources.some((s) => parentIdOf(s.id) !== parentId))
		throw new FsError(
			"invalid_paths",
			"Items to compress must be in the same folder.",
			400,
		);

	const parent = await requireDirectory(parentId);
	const baseName =
		sources.length === 1
			? `${path.basename(sources[0].abs)}.zip`
			: "Archive.zip";
	const name = await uniqueName(parent.abs, baseName);
	const destination = path.join(parent.abs, name);
	await createZip(
		sources.map((s) => s.abs),
		destination,
	);
	return statItem(destination, joinId(parent.id, name));
}

/** Extract a zip into a new folder next to it, named after the archive. */
export async function unzipItem(id: string): Promise<FileSystemItem> {
	const file = await requireFile(id);
	const parent = await requireDirectory(parentIdOf(file.id) ?? ROOT_ID);
	const base = path.basename(file.abs).replace(/\.zip$/i, "") || "Extracted";
	const name = await uniqueName(parent.abs, base, { isDir: true });
	const destination = path.join(parent.abs, name);
	await extractZip(file.abs, destination);
	return statItem(destination, joinId(parent.id, name));
}

// --- Permissions -----------------------------------------------------------------------------

function parseMode(raw: unknown, isDir: boolean): number {
	if (typeof raw !== "string" || !/^0?[0-7]{3}$/.test(raw))
		throw new FsError(
			"invalid_mode",
			"Use a 3-digit octal mode such as 755 or 644.",
			400,
		);
	const mode = Number.parseInt(raw, 8);
	if ((mode & 0o400) === 0 || (isDir && (mode & 0o100) === 0))
		throw new FsError(
			"unsafe_permission",
			isDir
				? "Folders need owner read and execute permission (e.g. 755)."
				: "Files need owner read permission (e.g. 644).",
			400,
		);
	return mode;
}

export interface ChmodOptions {
	mode: string;
	/** Folders only: also apply to everything inside (folders get `mode`, files `fileMode`). */
	recursive?: boolean;
	fileMode?: string;
}

export async function chmodItem(
	id: string,
	options: ChmodOptions,
): Promise<FileSystemItem> {
	const item = await resolve(id, { follow: false });
	const stats = await lstat(item.abs);
	if (stats.isSymbolicLink())
		throw new FsError(
			"is_symlink",
			"Permissions of symbolic links cannot be changed.",
			422,
		);
	const isDir = stats.isDirectory();
	const mode = parseMode(options.mode, isDir);

	if (isDir && options.recursive) {
		const fileMode = parseMode(options.fileMode ?? "644", false);
		const walk = async (dir: string) => {
			for (const dirent of await readdir(dir, { withFileTypes: true })) {
				const abs = path.join(dir, dirent.name);
				if (dirent.isSymbolicLink()) continue;
				if (dirent.isDirectory()) {
					await chmod(abs, mode);
					await walk(abs);
				} else if (dirent.isFile()) {
					await chmod(abs, fileMode);
				}
			}
		};
		await walk(item.abs);
	}
	await chmod(item.abs, mode);
	return statItem(item.abs, item.id);
}

// --- Pins and recent -------------------------------------------------------------------------

export const getPinnedItems = async () => existingItems(await state.getPins());

export async function pinItem(id: string): Promise<void> {
	await requireDirectory(id);
	await state.addPin(normalizeId(id));
}

export const unpinItem = async (id: string) => {
	await state.removePin(normalizeId(id));
};

export async function trackActivity(id: string): Promise<void> {
	const file = await requireFile(id);
	await state.addRecent(file.id);
}

// --- Upload and download (used by the API routes) --------------------------------------------

/**
 * Stream an upload into `dirId` as `name` (or `name (2)`... if taken). The data goes to a hidden
 * temp file first, so a failed upload never leaves a partial file under the real name.
 */
export async function saveUpload(
	dirId: string,
	rawName: string,
	body: ReadableStream<Uint8Array>,
	declaredLength: number | null,
): Promise<FileSystemItem> {
	const name = validateName(rawName);
	const dir = await requireDirectory(dirId);
	const max = LIMITS.maxUploadBytes;
	const tooLarge = () =>
		new FsError(
			"file_too_large",
			`"${name}" exceeds the upload limit of ${Math.round(max / MB)} MB.`,
			413,
		);
	if (declaredLength !== null && declaredLength > max) throw tooLarge();

	// Not derived from `name`: a name near the length limit would make the temp name too long.
	const temp = path.join(dir.abs, `.upload-${randomUUID()}.tmp`);
	let received = 0;
	const limiter = new Transform({
		transform(chunk: Buffer, _encoding, callback) {
			received += chunk.length;
			callback(received > max ? tooLarge() : null, chunk);
		},
	});
	try {
		await pipeline(
			Readable.fromWeb(body as import("node:stream/web").ReadableStream),
			limiter,
			createWriteStream(temp, { flags: "wx" }),
		);
		const finalName = await uniqueName(dir.abs, name);
		const destination = path.join(dir.abs, finalName);
		await rename(temp, destination);
		return statItem(destination, joinId(dir.id, finalName));
	} catch (error) {
		await rm(temp, { force: true });
		throw error;
	}
}

export interface DownloadTarget {
	name: string;
	size: number;
	mtime: Date;
	open: (start: number, end: number) => Promise<ReadableStream<Uint8Array>>;
}

export async function openDownload(id: string): Promise<DownloadTarget> {
	const file = await requireFile(id);
	const stats = await stat(file.abs);
	return {
		name: path.basename(file.abs),
		size: stats.size,
		mtime: stats.mtime,
		open: async (start, end) => {
			const handle = await open(file.abs, "r");
			const stream = handle.createReadStream({ start, end, autoClose: true });
			return Readable.toWeb(stream) as ReadableStream<Uint8Array>;
		},
	};
}
