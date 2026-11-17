export enum FileType {
	FOLDER = "folder",
	IMAGE = "image",
	TEXT = "text",
	CODE = "code",
	VIDEO = "video",
	AUDIO = "audio",
	UNKNOWN = "unknown",
}

export interface FileSystemItem {
	id: string;
	parentId: string | null;
	/** Used for restoring from trash. */
	originalParentId?: string | null;
	name: string;
	type: FileType;
	/** In bytes. */
	size?: number;
	updatedAt: string;
	/** For mock preview purposes. */
	content?: string;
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

export interface UploadPayload {
	name: string;
	type?: string;
	size?: number;
	content?: string;
}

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
