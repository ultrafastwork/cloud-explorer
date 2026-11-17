import type { Stats } from "node:fs";
import { lstat, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { FileType, ROOT_ID, type FileSystemItem } from "~/types/explorer";
import { ROOT_DIR } from "./config";
import { isInside, parentIdOf, realRoot } from "./paths";

const EXTENSION_TYPES: Record<string, FileType> = {};
const register = (type: FileType, extensions: string) => {
	for (const ext of extensions.split(" ")) EXTENSION_TYPES[ext] = type;
};
register(
	FileType.IMAGE,
	"png jpg jpeg gif webp svg bmp ico avif tif tiff heic",
);
register(FileType.VIDEO, "mp4 webm mov mkv avi m4v ogv wmv flv");
register(FileType.AUDIO, "mp3 wav ogg oga flac m4a aac opus wma");
register(
	FileType.CODE,
	"js mjs cjs ts mts cts jsx tsx json jsonc py rb php go rs java kt c h cc cpp hpp cs swift sh bash zsh fish ps1 bat cmd yml yaml toml xml html htm css scss sass less sql ini conf cfg env vue svelte lua pl r dart gradle dockerfile makefile lock properties service",
);
register(FileType.TEXT, "txt md markdown log csv tsv rst rtf text");

const NAME_TYPES: Record<string, FileType> = {
	dockerfile: FileType.CODE,
	makefile: FileType.CODE,
	readme: FileType.TEXT,
	license: FileType.TEXT,
	".bashrc": FileType.CODE,
	".profile": FileType.CODE,
	".gitignore": FileType.CODE,
	".env": FileType.CODE,
	hosts: FileType.TEXT,
	fstab: FileType.TEXT,
	passwd: FileType.TEXT,
};

export function detectType(name: string): FileType {
	const lower = name.toLowerCase();
	const byName = NAME_TYPES[lower];
	if (byName) return byName;
	const ext = path.extname(lower).slice(1);
	return (ext && EXTENSION_TYPES[ext]) || FileType.UNKNOWN;
}

const MIME_TYPES: Record<string, string> = {
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	gif: "image/gif",
	webp: "image/webp",
	svg: "image/svg+xml",
	bmp: "image/bmp",
	ico: "image/x-icon",
	avif: "image/avif",
	mp4: "video/mp4",
	m4v: "video/mp4",
	webm: "video/webm",
	ogv: "video/ogg",
	mov: "video/quicktime",
	mp3: "audio/mpeg",
	wav: "audio/wav",
	ogg: "audio/ogg",
	oga: "audio/ogg",
	opus: "audio/ogg",
	flac: "audio/flac",
	m4a: "audio/mp4",
	aac: "audio/aac",
	pdf: "application/pdf",
	txt: "text/plain; charset=utf-8",
	json: "application/json",
	zip: "application/zip",
};

export const mimeTypeOf = (name: string) =>
	MIME_TYPES[path.extname(name).slice(1).toLowerCase()] ??
	"application/octet-stream";

/** Display name of the root folder. */
export const rootName = () => path.basename(ROOT_DIR) || ROOT_DIR;

export const formatMode = (mode: number) =>
	(mode & 0o777).toString(8).padStart(3, "0");

/**
 * Build an item from disk. A symlink is described by its target when the target stays inside the
 * root (so a link to a folder can be opened); otherwise by the link itself.
 */
export async function statItem(
	abs: string,
	id: string,
): Promise<FileSystemItem> {
	const link = await lstat(abs);
	let stats: Stats = link;
	const isSymlink = link.isSymbolicLink();
	if (isSymlink) {
		try {
			if (isInside(await realpath(abs), await realRoot()))
				stats = await stat(abs);
		} catch {
			// Dangling link: describe the link itself.
		}
	}
	const name = id === ROOT_ID ? rootName() : path.basename(abs);
	const isDir = stats.isDirectory();
	return {
		id,
		parentId: parentIdOf(id),
		name,
		type: isDir ? FileType.FOLDER : detectType(name),
		size: isDir ? undefined : stats.size,
		updatedAt: stats.mtime.toISOString(),
		mode: formatMode(stats.mode),
		...(isSymlink && { isSymlink: true }),
	};
}

/** `Promise.all` over `items` with at most `limit` calls in flight. */
export async function mapLimit<T, R>(
	items: readonly T[],
	limit: number,
	fn: (item: T) => Promise<R>,
): Promise<R[]> {
	const results = new Array<R>(items.length);
	let next = 0;
	const worker = async () => {
		while (next < items.length) {
			const index = next++;
			results[index] = await fn(items[index]);
		}
	};
	await Promise.all(
		Array.from({ length: Math.min(limit, items.length) }, worker),
	);
	return results;
}

export const compareItems = (a: FileSystemItem, b: FileSystemItem) => {
	const aDir = a.type === FileType.FOLDER;
	const bDir = b.type === FileType.FOLDER;
	if (aDir !== bDir) return aDir ? -1 : 1;
	return a.name.localeCompare(b.name, undefined, {
		numeric: true,
		sensitivity: "base",
	});
};
