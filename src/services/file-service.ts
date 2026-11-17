import { createSignal } from "solid-js";
import {
	chmodItem,
	createFile,
	createFolder,
	deleteItems,
	deletePermanently,
	emptyTrash,
	getFolderChildren,
	getItems,
	getPath,
	getPinnedItems,
	getRootInfo,
	pasteItems,
	pinItem,
	readTextFile,
	renameItem,
	resolvePath,
	restoreItems,
	trackActivity,
	unpinItem,
	unzipItem,
	writeTextFile,
	zipItems,
} from "~/server/files";
import { SESSION_EXPIRED_MESSAGE, type FileSystemItem } from "~/types/explorer";

// Client-facing file API. Most calls are SolidStart server functions (RPC) from ~/server/files;
// uploads and downloads go through the streaming API routes in ~/routes/api/files.

/** Quick Access pins, shared by the sidebar and context menu. Loaded on the client. */
const [pinnedItems, setPinnedItems] = createSignal<FileSystemItem[]>([]);

/** URL that streams a file: inline (previews) or as a download. */
const fileUrl = (id: string, download = false) =>
	`/api/files/download?id=${encodeURIComponent(id)}${download ? "&dl=1" : ""}`;

async function uploadOne(
	parentId: string,
	file: File,
): Promise<FileSystemItem> {
	const query = new URLSearchParams({ dir: parentId, name: file.name });
	const response = await fetch(`/api/files/upload?${query}`, {
		method: "PUT",
		body: file,
		headers: { "Content-Type": "application/octet-stream" },
	});
	if (response.ok) return (await response.json()) as FileSystemItem;
	if (response.status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
	const data = (await response.json().catch(() => null)) as {
		error?: string;
	} | null;
	throw new Error(
		data?.error ?? `Uploading "${file.name}" failed (HTTP ${response.status}).`,
	);
}

/** Upload files one by one; the others still go up when one fails. */
async function uploadFiles(parentId: string, files: FileList | File[]) {
	const list = Array.from(files);
	const errors: string[] = [];
	const uploaded: FileSystemItem[] = [];
	for (const file of list) {
		try {
			uploaded.push(await uploadOne(parentId, file));
		} catch (error) {
			const message = (error as Error).message;
			if (message === SESSION_EXPIRED_MESSAGE) throw error;
			errors.push(message);
		}
	}
	if (errors.length)
		throw new Error(
			list.length === 1
				? errors[0]
				: `${errors.length} of ${list.length} uploads failed: ${errors[0]}`,
		);
	return uploaded;
}

/** Start a browser download of a file (the session cookie goes along: same origin). */
function download(item: FileSystemItem) {
	const link = document.createElement("a");
	link.href = fileUrl(item.id, true);
	link.download = item.name;
	document.body.appendChild(link);
	link.click();
	link.remove();
}

export const fileService = {
	getRootInfo,
	getItems,
	getPath,
	resolvePath,
	getFolderChildren,
	createFolder,
	createFile,
	renameItem,
	readTextFile,
	writeTextFile,
	pasteItems,
	deleteItems,
	deletePermanently,
	restoreItems,
	emptyTrash,
	zipItems,
	unzipItem,
	chmodItem,
	trackActivity,
	uploadFiles,
	download,
	fileUrl,

	pinnedItems,
	isPinned: (id: string) => pinnedItems().some((item) => item.id === id),
	refreshPinned: async () => setPinnedItems(await getPinnedItems()),
	pinItem: async (id: string) => setPinnedItems(await pinItem(id)),
	unpinItem: async (id: string) => setPinnedItems(await unpinItem(id)),
};
