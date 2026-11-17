import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { FileType, type FileSystemItem } from "~/types/explorer";
import { DATA_DIR } from "./config";
import { FsError, isNodeError } from "./errors";
import { detectType, statItem } from "./items";
import { exists, moveTree, removeTree, uniqueName } from "./ops";
import { joinId, parentIdOf, resolve } from "./paths";

// The Trash: DATA_DIR/trash/<entry>/<original name> plus DATA_DIR/trash/<entry>.json.

const TRASH_DIR = path.join(DATA_DIR, "trash");
const PREFIX = "trash:";

interface TrashMeta {
	originalId: string;
	name: string;
	isDir: boolean;
	size?: number;
	deletedAt: string;
}

export const isTrashId = (id: string) => id.startsWith(PREFIX);

function entryOf(id: string): string {
	const entry = id.slice(PREFIX.length);
	if (!/^[0-9a-f-]{36}$/.test(entry))
		throw new FsError("not_found", "The item is not in the Trash.", 404);
	return entry;
}

async function readMeta(entry: string): Promise<TrashMeta> {
	try {
		return JSON.parse(
			await readFile(path.join(TRASH_DIR, `${entry}.json`), "utf8"),
		) as TrashMeta;
	} catch (error) {
		if (isNodeError(error, "ENOENT"))
			throw new FsError("not_found", "The item is not in the Trash.", 404);
		throw error;
	}
}

/** Move an item (by id, already resolved with follow: false) into the Trash. */
export async function moveToTrash(id: string, abs: string): Promise<void> {
	const item = await statItem(abs, id);
	const entry = randomUUID();
	const entryDir = path.join(TRASH_DIR, entry);
	await mkdir(entryDir, { recursive: true, mode: 0o700 });
	try {
		await moveTree(abs, path.join(entryDir, item.name));
	} catch (error) {
		await rm(entryDir, { recursive: true, force: true });
		throw error;
	}
	const meta: TrashMeta = {
		originalId: id,
		name: item.name,
		isDir: item.type === FileType.FOLDER && !item.isSymlink,
		size: item.size,
		deletedAt: new Date().toISOString(),
	};
	await writeFile(path.join(TRASH_DIR, `${entry}.json`), JSON.stringify(meta));
}

export async function listTrash(): Promise<FileSystemItem[]> {
	let files: string[];
	try {
		files = await readdir(TRASH_DIR);
	} catch (error) {
		if (isNodeError(error, "ENOENT")) return [];
		throw error;
	}
	const items: FileSystemItem[] = [];
	for (const file of files) {
		if (!file.endsWith(".json")) continue;
		const entry = file.slice(0, -5);
		try {
			const meta = await readMeta(entry);
			items.push({
				id: PREFIX + entry,
				parentId: "trash",
				originalParentId: parentIdOf(meta.originalId),
				name: meta.name,
				type: meta.isDir ? FileType.FOLDER : detectType(meta.name),
				size: meta.size,
				updatedAt: meta.deletedAt,
			});
		} catch {
			// Skip unreadable entries.
		}
	}
	return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Put a Trash item back where it was (under a free name if that one is taken). Returns its new id. */
export async function restoreFromTrash(id: string): Promise<string> {
	const entry = entryOf(id);
	const meta = await readMeta(entry);
	const parentId = parentIdOf(meta.originalId) ?? "/";
	const parent = await resolve(parentId, { follow: true });
	await mkdir(parent.abs, { recursive: true });
	const name = await uniqueName(parent.abs, meta.name, { isDir: meta.isDir });
	const source = path.join(TRASH_DIR, entry, meta.name);
	if (!(await exists(source)))
		throw new FsError(
			"not_found",
			"The item's data is missing from the Trash.",
			404,
		);
	await moveTree(source, path.join(parent.abs, name));
	await purgeEntry(entry);
	return joinId(parent.id, name);
}

async function purgeEntry(entry: string) {
	await removeTree(path.join(TRASH_DIR, entry));
	await rm(path.join(TRASH_DIR, `${entry}.json`), { force: true });
}

export const deleteFromTrash = (id: string) => purgeEntry(entryOf(id));

export const emptyTrash = () => removeTree(TRASH_DIR);
