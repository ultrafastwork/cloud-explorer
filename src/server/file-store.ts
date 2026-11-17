import {
	FileType,
	type ClipboardOperation,
	type FileSystemItem,
	type UploadPayload,
} from "~/types/explorer";
import { createInitialData, DEFAULT_PINNED_IDS, DEMO_DATA } from "./mock-data";

// In-memory virtual file system. Server-only: imported by the "use server" modules in this folder.

const MAX_RECENT = 20;

const newId = () => Math.random().toString(36).substring(2, 11);
const now = () => new Date().toISOString();

const virtualFolder = (id: string, name: string): FileSystemItem => ({
	id,
	name,
	type: FileType.FOLDER,
	updatedAt: now(),
	parentId: null,
});

export class FileStore {
	private items: FileSystemItem[] = createInitialData();
	private recentItemIds: string[] = [];
	private pinnedIds: string[] = [...DEFAULT_PINNED_IDS];

	getItems(parentId: string): FileSystemItem[] {
		if (parentId === "recent") {
			return this.recentItemIds
				.map((id) => this.items.find((item) => item.id === id))
				.filter(
					(item): item is FileSystemItem => !!item && item.parentId !== "trash",
				);
		}

		return this.items
			.filter((item) => item.parentId === parentId)
			.sort((a, b) => {
				if (a.type === FileType.FOLDER && b.type !== FileType.FOLDER) return -1;
				if (a.type !== FileType.FOLDER && b.type === FileType.FOLDER) return 1;
				return a.name.localeCompare(b.name, undefined, {
					numeric: true,
					sensitivity: "base",
				});
			});
	}

	getItem(id: string): FileSystemItem | undefined {
		return this.items.find((i) => i.id === id);
	}

	getPath(id: string): FileSystemItem[] {
		if (id === "recent") return [virtualFolder("recent", "Recent")];
		if (id === "root") return [virtualFolder("root", "/")];
		if (id === "system_stats")
			return [virtualFolder("system_stats", "System Dashboard")];

		const path: FileSystemItem[] = [];
		let currentId: string | null = id;
		let depth = 0;
		while (currentId && depth < 20) {
			const item = this.items.find((i) => i.id === currentId);
			if (!item) break;
			path.unshift(item);
			if (item.id === "root") break;
			currentId = item.parentId;
			depth++;
		}
		return path;
	}

	isDescendantOf(targetId: string, ancestorId: string): boolean {
		if (targetId === ancestorId) return true;
		let curr: string | null = targetId;
		let depth = 0;
		while (curr && depth < 25) {
			const parent = this.items.find((i) => i.id === curr);
			if (!parent || !parent.parentId) break;
			if (parent.parentId === ancestorId) return true;
			curr = parent.parentId;
			depth++;
		}
		return false;
	}

	resolvePath(pathString: string): string | null {
		const normalized = pathString.trim().replace(/\\/g, "/");
		const lower = normalized.toLowerCase();
		if (
			!normalized ||
			normalized === "/" ||
			lower === "root" ||
			lower === "this pc"
		)
			return "root";
		if (lower === "system" || lower === "system_stats") return "system_stats";

		let parts = normalized.split("/").filter((p) => p.length > 0);
		if (parts.length === 0) return "root";

		const first = parts[0].toLowerCase();
		if (first === "root" || first === "this pc") parts = parts.slice(1);
		if (parts.length === 0) return "root";

		if (parts[0].toLowerCase() === "trash") return "trash";
		if (parts[0].toLowerCase() === "recent") return "recent";

		let currentId = "root";
		for (const part of parts) {
			const target = this.items.find(
				(i) =>
					i.parentId === currentId &&
					i.name.toLowerCase() === part.toLowerCase(),
			);
			if (!target) return null;
			currentId = target.id;
		}
		return currentId;
	}

	createFolder(parentId: string, name = "New Folder"): FileSystemItem {
		const siblings = this.items.filter((i) => i.parentId === parentId);
		let finalName = name;
		let counter = 1;
		while (
			siblings.some((s) => s.name.toLowerCase() === finalName.toLowerCase())
		) {
			finalName = `${name} (${counter})`;
			counter++;
		}

		const newItem: FileSystemItem = {
			id: newId(),
			parentId,
			name: finalName,
			type: FileType.FOLDER,
			updatedAt: now(),
		};
		this.items.push(newItem);
		return newItem;
	}

	createFile(
		parentId: string,
		name = "New Document.txt",
		content = "",
	): FileSystemItem {
		const siblings = this.items.filter((i) => i.parentId === parentId);
		let finalName = name;
		let counter = 1;
		while (
			siblings.some((s) => s.name.toLowerCase() === finalName.toLowerCase())
		) {
			const dotIndex = name.lastIndexOf(".");
			finalName =
				dotIndex > 0
					? `${name.substring(0, dotIndex)} (${counter})${name.substring(dotIndex)}`
					: `${name} (${counter})`;
			counter++;
		}

		const newItem: FileSystemItem = {
			id: newId(),
			parentId,
			name: finalName,
			type: FileType.TEXT,
			size: Buffer.byteLength(content, "utf8"),
			content,
			updatedAt: now(),
		};
		this.items.push(newItem);
		return newItem;
	}

	renameItem(id: string, name: string): FileSystemItem | null {
		const item = this.items.find((i) => i.id === id);
		if (!item) return null;
		item.name = name;
		item.updatedAt = now();
		return item;
	}

	updateContent(id: string, content: string): FileSystemItem | null {
		const item = this.items.find((i) => i.id === id);
		if (!item) return null;
		item.content = content;
		item.size = Buffer.byteLength(content, "utf8");
		item.updatedAt = now();
		this.trackActivity(id);
		return item;
	}

	deleteItems(ids: string[]): void {
		for (const id of ids) {
			const item = this.items.find((i) => i.id === id);
			if (item && item.id !== "root" && item.id !== "trash") {
				item.originalParentId = item.parentId;
				item.parentId = "trash";
				item.updatedAt = now();
				this.recentItemIds = this.recentItemIds.filter((rid) => rid !== id);
			}
		}
	}

	deletePermanently(ids: string[]): void {
		const idsToDelete = new Set<string>();
		const collectIds = (id: string) => {
			idsToDelete.add(id);
			for (const child of this.items.filter((i) => i.parentId === id))
				collectIds(child.id);
		};
		ids.forEach(collectIds);

		this.items = this.items.filter((i) => !idsToDelete.has(i.id));
		this.recentItemIds = this.recentItemIds.filter(
			(rid) => !idsToDelete.has(rid),
		);
		this.pinnedIds = this.pinnedIds.filter((pid) => !idsToDelete.has(pid));
	}

	restoreItems(ids: string[]): void {
		for (const id of ids) {
			const item = this.items.find((i) => i.id === id);
			if (item && item.parentId === "trash") {
				item.parentId = item.originalParentId || "root";
				item.updatedAt = now();
			}
		}
	}

	emptyTrash(): void {
		this.deletePermanently(
			this.items.filter((i) => i.parentId === "trash").map((i) => i.id),
		);
	}

	pasteItems(
		sourceIds: string[],
		targetParentId: string,
		operation: ClipboardOperation,
	): void {
		const sourceItems = this.items.filter((i) => sourceIds.includes(i.id));
		for (const item of sourceItems) {
			if (operation === "move") {
				if (
					item.id === targetParentId ||
					this.isDescendantOf(targetParentId, item.id)
				)
					continue;
				if (targetParentId === "trash") {
					this.deleteItems([item.id]);
					continue;
				}
				item.parentId = targetParentId;
				item.updatedAt = now();
				continue;
			}

			const siblings = this.items.filter((i) => i.parentId === targetParentId);
			let name = item.name;
			let counter = 1;
			while (siblings.some((s) => s.name === name)) {
				const dotIndex = item.name.lastIndexOf(".");
				name =
					dotIndex > 0 && item.type !== FileType.FOLDER
						? `${item.name.substring(0, dotIndex)} (Copy ${counter})${item.name.substring(dotIndex)}`
						: `${item.name} (Copy ${counter})`;
				counter++;
			}
			this.items.push({
				...item,
				id: newId(),
				name,
				parentId: targetParentId,
				updatedAt: now(),
			});
		}
	}

	uploadFiles(parentId: string, files: UploadPayload[]): FileSystemItem[] {
		const created: FileSystemItem[] = [];
		for (const file of files) {
			const mime = file.type || "";
			let fileType = FileType.UNKNOWN;
			if (mime.startsWith("image/")) fileType = FileType.IMAGE;
			else if (mime.startsWith("text/")) fileType = FileType.TEXT;
			else if (mime.startsWith("video/")) fileType = FileType.VIDEO;
			else if (mime.startsWith("audio/")) fileType = FileType.AUDIO;
			else if (/\.(ts|js|json)$/.test(file.name)) fileType = FileType.CODE;

			const newItem: FileSystemItem = {
				id: newId(),
				parentId,
				name: file.name,
				type: fileType,
				size:
					file.size ||
					(file.content ? Buffer.byteLength(file.content, "utf8") : 0),
				content: file.content || "",
				updatedAt: now(),
			};
			this.items.push(newItem);
			this.trackActivity(newItem.id);
			created.push(newItem);
		}
		return created;
	}

	zipItems(ids: string[]): FileSystemItem | null {
		const sourceItems = this.items.filter((i) => ids.includes(i.id));
		if (sourceItems.length === 0) return null;
		const zipItem: FileSystemItem = {
			id: newId(),
			parentId: sourceItems[0].parentId,
			name:
				sourceItems.length === 1 ? `${sourceItems[0].name}.zip` : "archive.zip",
			type: FileType.UNKNOWN,
			size: Math.round(
				sourceItems.reduce((acc, curr) => acc + (curr.size || 0), 0) * 0.7,
			),
			updatedAt: now(),
			content: "Compressed Archive Data",
		};
		this.items.push(zipItem);
		return zipItem;
	}

	unzipItem(id: string): FileSystemItem | null {
		const zipFile = this.items.find((i) => i.id === id);
		if (!zipFile || !zipFile.parentId) return null;
		const folderName = zipFile.name.replace(/\.zip$/i, "") || "unzipped";
		const folder = this.createFolder(zipFile.parentId, folderName);
		this.items.push({
			id: newId(),
			parentId: folder.id,
			name: "extracted_content.txt",
			type: FileType.TEXT,
			size: 1024,
			updatedAt: now(),
			content: "Extracted content from archive.",
		});
		return folder;
	}

	trackActivity(id: string): void {
		const item = this.items.find((i) => i.id === id);
		if (!item || item.type === FileType.FOLDER) return;
		this.recentItemIds = [
			id,
			...this.recentItemIds.filter((rid) => rid !== id),
		].slice(0, MAX_RECENT);
	}

	getPinnedItems(): FileSystemItem[] {
		return this.pinnedIds
			.map((id) => this.items.find((i) => i.id === id))
			.filter((i): i is FileSystemItem => !!i);
	}

	pinItem(id: string): void {
		if (!this.pinnedIds.includes(id)) this.pinnedIds.push(id);
	}

	unpinItem(id: string): void {
		this.pinnedIds = this.pinnedIds.filter((pid) => pid !== id);
	}

	seedDemoData(): void {
		for (const item of DEMO_DATA) {
			if (
				!this.items.some(
					(i) => i.name === item.name && i.parentId === item.parentId,
				)
			)
				this.items.push({ ...item, updatedAt: now() });
		}
	}

	resetToEmpty(): void {
		this.items = createInitialData();
		this.recentItemIds = [];
		this.pinnedIds = [...DEFAULT_PINNED_IDS];
	}

	getFolderChildren(parentId: string): FileSystemItem[] {
		return this.items.filter(
			(i) => i.parentId === parentId && i.type === FileType.FOLDER,
		);
	}
}

// Keep one store per process, surviving Vite HMR module reloads in dev.
const globalStore = globalThis as typeof globalThis & {
	__cloudExplorerFileStore?: FileStore;
};

export const fileStore = (globalStore.__cloudExplorerFileStore ??=
	new FileStore());
