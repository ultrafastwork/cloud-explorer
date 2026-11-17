import { createSignal } from "solid-js";
import {
	createFile,
	createFolder,
	deleteItems,
	deletePermanently,
	emptyTrash,
	getFolderChildren,
	getItem,
	getItems,
	getPath,
	getPinnedItems,
	pasteItems,
	pinItem,
	renameItem,
	resetToEmpty,
	resolvePath,
	restoreItems,
	seedDemoData,
	trackActivity,
	unpinItem,
	unzipItem,
	updateContent,
	uploadFiles,
	zipItems,
} from "~/server/files";
import type { FileSystemItem, UploadPayload } from "~/types/explorer";

// Client-facing file API. Each call is a SolidStart server function (RPC) defined in ~/server/files.

const TEXT_FILE = /\.(txt|md|json)$/i;

/** Quick Access pins, shared by the sidebar and context menu. Loaded on the client. */
const [pinnedItems, setPinnedItems] = createSignal<FileSystemItem[]>([]);

async function toUploadPayloads(
	files: FileList | File[],
): Promise<UploadPayload[]> {
	return Promise.all(
		Array.from(files, async (file) => {
			let content = "";
			if (file.type.startsWith("text/") || TEXT_FILE.test(file.name)) {
				content = await file.text().catch(() => "");
			}
			return { name: file.name, type: file.type, size: file.size, content };
		}),
	);
}

export const fileService = {
	getItems,
	getItem: async (id: string) => (await getItem(id)) ?? undefined,
	getPath,
	resolvePath,
	getFolderChildren,
	createFolder,
	createFile,
	renameItem,
	updateContent,
	pasteItems,
	deleteItems,
	deletePermanently,
	restoreItems,
	emptyTrash,
	zipItems,
	unzipItem,
	trackActivity,
	seedDemoData,
	resetToEmpty,

	uploadFiles: async (parentId: string, files: FileList | File[]) =>
		uploadFiles(parentId, await toUploadPayloads(files)),

	pinnedItems,
	isPinned: (id: string) => pinnedItems().some((item) => item.id === id),
	refreshPinned: async () => setPinnedItems(await getPinnedItems()),
	pinItem: async (id: string) => setPinnedItems(await pinItem(id)),
	unpinItem: async (id: string) => setPinnedItems(await unpinItem(id)),
};
