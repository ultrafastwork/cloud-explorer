"use server";

// Every export in this file is a public RPC (server function). Each one checks the
// session first; ids are validated and sandboxed by the file service. Failures reach the client
// as a plain Error whose message is safe to show; it is marked as such because production builds
// replace the message of any other thrown error with "Internal Server Error".

import { markSafeError } from "@solidjs/web";
import type {
	ClipboardOperation,
	FileSystemItem,
	RootInfo,
	TextFileContent,
} from "~/types/explorer";
import { requireAuth } from "./auth";
import { toFsError } from "./fs/errors";
import * as fs from "./fs/service";

const str = (value: unknown, fallback = "") =>
	typeof value === "string" ? value : fallback;
const ids = (value: unknown): string[] =>
	Array.isArray(value)
		? value.filter((v): v is string => typeof v === "string")
		: [];

async function guarded<T>(run: () => Promise<T> | T): Promise<T> {
	try {
		await requireAuth();
		return await run();
	} catch (error) {
		throw markSafeError(new Error(toFsError(error).message));
	}
}

export async function getRootInfo(): Promise<RootInfo> {
	return guarded(() => fs.getRootInfo());
}

export async function getItems(parentId: string): Promise<FileSystemItem[]> {
	return guarded(() => fs.getItems(str(parentId, "/")));
}

export async function getPath(id: string): Promise<FileSystemItem[]> {
	return guarded(() => fs.getPath(str(id, "/")));
}

export async function resolvePath(path: string): Promise<string | null> {
	return guarded(() => fs.resolvePathInput(str(path)));
}

export async function getFolderChildren(
	parentId: string,
): Promise<FileSystemItem[]> {
	return guarded(() => fs.getFolderChildren(str(parentId, "/")));
}

export async function createFolder(
	parentId: string,
	name?: string,
): Promise<FileSystemItem> {
	return guarded(() =>
		fs.createFolder(str(parentId, "/"), str(name) || "New Folder"),
	);
}

export async function createFile(
	parentId: string,
	name?: string,
	content?: string,
): Promise<FileSystemItem> {
	return guarded(() =>
		fs.createFile(
			str(parentId, "/"),
			str(name) || "New Text Document.txt",
			str(content),
		),
	);
}

export async function renameItem(
	id: string,
	name: string,
): Promise<FileSystemItem> {
	return guarded(() => fs.renameItem(str(id), str(name)));
}

export async function readTextFile(id: string): Promise<TextFileContent> {
	return guarded(() => fs.readText(str(id)));
}

export async function writeTextFile(
	id: string,
	content: string,
): Promise<FileSystemItem> {
	return guarded(() => fs.writeText(str(id), str(content)));
}

export async function pasteItems(
	sourceIds: string[],
	targetParentId: string,
	operation: ClipboardOperation,
): Promise<void> {
	return guarded(() =>
		fs.pasteItems(
			ids(sourceIds),
			str(targetParentId, "/"),
			operation === "move" ? "move" : "copy",
		),
	);
}

export async function deleteItems(itemIds: string[]): Promise<void> {
	return guarded(() => fs.trashItems(ids(itemIds)));
}

export async function deletePermanently(itemIds: string[]): Promise<void> {
	return guarded(() => fs.deletePermanently(ids(itemIds)));
}

export async function restoreItems(itemIds: string[]): Promise<void> {
	return guarded(() => fs.restoreItems(ids(itemIds)));
}

export async function emptyTrash(): Promise<void> {
	return guarded(() => fs.emptyTrash());
}

export async function zipItems(itemIds: string[]): Promise<FileSystemItem> {
	return guarded(() => fs.zipItems(ids(itemIds)));
}

export async function unzipItem(id: string): Promise<FileSystemItem> {
	return guarded(() => fs.unzipItem(str(id)));
}

export async function chmodItem(
	id: string,
	mode: string,
	recursive?: boolean,
	fileMode?: string | null,
): Promise<FileSystemItem> {
	return guarded(() =>
		fs.chmodItem(str(id), {
			mode: str(mode),
			recursive: recursive === true,
			fileMode: fileMode == null ? undefined : str(fileMode),
		}),
	);
}

export async function getPinnedItems(): Promise<FileSystemItem[]> {
	return guarded(() => fs.getPinnedItems());
}

export async function pinItem(id: string): Promise<FileSystemItem[]> {
	return guarded(async () => {
		await fs.pinItem(str(id));
		return fs.getPinnedItems();
	});
}

export async function unpinItem(id: string): Promise<FileSystemItem[]> {
	return guarded(async () => {
		await fs.unpinItem(str(id));
		return fs.getPinnedItems();
	});
}

export async function trackActivity(id: string): Promise<void> {
	return guarded(() => fs.trackActivity(str(id)));
}
