"use server";

// Every export in this file is a public RPC (SolidStart server function) — the replacement for the
// former Hono `/api/files` routes. Inputs come from the network, so they are normalized first.

import type {
	ClipboardOperation,
	FileSystemItem,
	UploadPayload,
} from "~/types/explorer";
import { fileStore } from "./file-store";

const str = (value: unknown, fallback = "") =>
	typeof value === "string" ? value : fallback;
const ids = (value: unknown): string[] =>
	Array.isArray(value)
		? value.filter((v): v is string => typeof v === "string")
		: [];

export async function getItems(parentId: string): Promise<FileSystemItem[]> {
	return fileStore.getItems(str(parentId, "root"));
}

export async function getItem(id: string): Promise<FileSystemItem | null> {
	return fileStore.getItem(str(id)) ?? null;
}

export async function getPath(id: string): Promise<FileSystemItem[]> {
	return fileStore.getPath(str(id, "root"));
}

export async function resolvePath(path: string): Promise<string | null> {
	return fileStore.resolvePath(str(path));
}

export async function getPinnedItems(): Promise<FileSystemItem[]> {
	return fileStore.getPinnedItems();
}

export async function getFolderChildren(
	parentId: string,
): Promise<FileSystemItem[]> {
	return fileStore.getFolderChildren(str(parentId, "root"));
}

export async function createFolder(
	parentId: string,
	name?: string,
): Promise<FileSystemItem> {
	return fileStore.createFolder(
		str(parentId, "root"),
		str(name) || "New Folder",
	);
}

export async function createFile(
	parentId: string,
	name?: string,
	content?: string,
): Promise<FileSystemItem> {
	return fileStore.createFile(
		str(parentId, "root"),
		str(name) || "New Document.txt",
		str(content),
	);
}

export async function renameItem(
	id: string,
	name: string,
): Promise<FileSystemItem | null> {
	const trimmed = str(name).trim();
	if (!trimmed) return null;
	return fileStore.renameItem(str(id), trimmed);
}

export async function updateContent(
	id: string,
	content: string,
): Promise<FileSystemItem | null> {
	return fileStore.updateContent(str(id), str(content));
}

export async function pasteItems(
	sourceIds: string[],
	targetParentId: string,
	operation: ClipboardOperation,
): Promise<void> {
	fileStore.pasteItems(
		ids(sourceIds),
		str(targetParentId, "root"),
		operation === "move" ? "move" : "copy",
	);
}

export async function deleteItems(itemIds: string[]): Promise<void> {
	fileStore.deleteItems(ids(itemIds));
}

export async function deletePermanently(itemIds: string[]): Promise<void> {
	fileStore.deletePermanently(ids(itemIds));
}

export async function restoreItems(itemIds: string[]): Promise<void> {
	fileStore.restoreItems(ids(itemIds));
}

export async function emptyTrash(): Promise<void> {
	fileStore.emptyTrash();
}

export async function uploadFiles(
	parentId: string,
	files: UploadPayload[],
): Promise<FileSystemItem[]> {
	const payloads = (Array.isArray(files) ? files : [])
		.filter((f) => f && typeof f.name === "string" && f.name.trim())
		.map((f) => ({
			name: f.name,
			type: str(f.type),
			size: typeof f.size === "number" && f.size >= 0 ? f.size : 0,
			content: str(f.content),
		}));
	return fileStore.uploadFiles(str(parentId, "root"), payloads);
}

export async function zipItems(
	itemIds: string[],
): Promise<FileSystemItem | null> {
	return fileStore.zipItems(ids(itemIds));
}

export async function unzipItem(id: string): Promise<FileSystemItem | null> {
	return fileStore.unzipItem(str(id));
}

export async function pinItem(id: string): Promise<FileSystemItem[]> {
	fileStore.pinItem(str(id));
	return fileStore.getPinnedItems();
}

export async function unpinItem(id: string): Promise<FileSystemItem[]> {
	fileStore.unpinItem(str(id));
	return fileStore.getPinnedItems();
}

export async function trackActivity(id: string): Promise<void> {
	fileStore.trackActivity(str(id));
}

export async function seedDemoData(): Promise<void> {
	fileStore.seedDemoData();
}

export async function resetToEmpty(): Promise<void> {
	fileStore.resetToEmpty();
}
