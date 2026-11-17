export enum FileType {
	FOLDER = "folder",
	IMAGE = "image",
	TEXT = "text",
	CODE = "code",
	VIDEO = "video",
	AUDIO = "audio",
	UNKNOWN = "unknown",
}

/** Id of the explorer root (the directory set by `EXPLORER_ROOT`). */
export const ROOT_ID = "/";

/** Locations that are not directories on disk. */
export const VIRTUAL_IDS = ["recent", "trash", "system_stats"] as const;

/** Message of the error every RPC throws when the session is missing or expired. */
export const SESSION_EXPIRED_MESSAGE =
	"Your session has expired. Please sign in again.";

/**
 * A file or directory.
 *
 * `id` is the item's path relative to the explorer root, POSIX style (`/`, `/var/log`, `/a.txt`).
 * Items in the Trash use `trash:<entry>` ids instead.
 */
export interface FileSystemItem {
	id: string;
	parentId: string | null;
	/** For Trash items: the directory the item is restored to. */
	originalParentId?: string | null;
	name: string;
	type: FileType;
	/** In bytes (files only). */
	size?: number;
	updatedAt: string;
	/** Permission bits in octal, e.g. "755". */
	mode?: string;
	isSymlink?: boolean;
}

export interface TextFileContent {
	/** Null when the file is binary. */
	content: string | null;
	binary: boolean;
}

export interface RootInfo {
	name: string;
	path: string;
}

export interface Breadcrumb {
	id: string;
	name: string;
}

export type ViewMode = "grid" | "list" | "details";

export type SortField = "name" | "date" | "size" | "type";
export type SortOrder = "asc" | "desc";

export type SelectMode = "set" | "toggle" | "range";

export type ClipboardOperation = "copy" | "move";

export interface SystemStats {
	cpu: number;
	ram: number;
	uptime: string;
	os: string;
	storage: { used: number; total: number };
	backend: string;
	nodeVersion?: string;
	port?: string;
	memoryUsageMb?: number;
}
