import { createSignal, onSettled, type Accessor } from "solid-js";
import { fileService } from "~/services/file-service";
import { notify, notifyError } from "~/services/notify";
import type { Breadcrumb, FileSystemItem } from "~/types/explorer";

interface FileSystemOptions {
	/** The current folder was (re)loaded with these items. */
	onLoaded: (items: FileSystemItem[]) => void;
	/** An item was renamed, which changes its id. */
	onRenamed: (oldId: string, newId: string) => void;
}

export function createFileSystem(
	currentPathId: Accessor<string>,
	options: FileSystemOptions,
) {
	const [items, setItems] = createSignal<FileSystemItem[]>([]);
	const [breadcrumbs, setBreadcrumbs] = createSignal<Breadcrumb[]>([]);
	// Starts as loading so SSR renders the spinner instead of a flash of "Empty folder".
	const [isLoading, setIsLoading] = createSignal(true);
	const [renamingId, setRenamingId] = createSignal<string | null>(null);

	// Only the latest request may write results (fast navigation can resolve out of order).
	let loadToken = 0;

	const loadFolder = async (id: string) => {
		const token = ++loadToken;
		setIsLoading(true);
		try {
			const [folderItems, pathItems] = await Promise.all([
				fileService.getItems(id),
				fileService.getPath(id),
				// Pins can change through deletes, moves, renames — keep the sidebar in sync.
				fileService.refreshPinned(),
			]);
			if (token !== loadToken) return;
			setItems(folderItems);
			options.onLoaded(folderItems);
			setBreadcrumbs(pathItems.map((i) => ({ id: i.id, name: i.name })));
		} catch (error) {
			if (token !== loadToken) return;
			setItems([]);
			options.onLoaded([]);
			notifyError(error, "Failed to open the folder.");
		} finally {
			if (token === loadToken) setIsLoading(false);
		}
	};

	/** Open a newly navigated-to folder. Call this whenever the path changes. */
	const openFolder = (id: string) => {
		setRenamingId(null);
		void loadFolder(id);
	};

	// onSettled runs on the client only — the first folder is fetched after hydration.
	onSettled(() => openFolder(currentPathId()));

	const reloadCurrent = () => loadFolder(currentPathId());

	/** Run a mutation, then reload the current folder (spinner shown meanwhile). */
	const mutate = async (label: string, run: () => Promise<unknown>) => {
		setIsLoading(true);
		try {
			await run();
		} catch (error) {
			notifyError(error, `Failed to ${label}.`);
		}
		await reloadCurrent();
	};

	const create = async (
		parentId: string,
		run: () => Promise<FileSystemItem>,
	) => {
		try {
			const newItem = await run();
			await loadFolder(parentId);
			setRenamingId(newItem.id);
			return newItem;
		} catch (error) {
			notifyError(error);
			return null;
		}
	};

	const renameItem = async (id: string, newName: string) => {
		const name = newName.trim();
		const item = items().find((i) => i.id === id);
		if (!name || item?.name === name) {
			setRenamingId(null);
			return;
		}

		try {
			// The id is the path, so it changes with the name.
			const updated = await fileService.renameItem(id, name);
			setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
			options.onRenamed(id, updated.id);
			if (fileService.isPinned(id)) void fileService.refreshPinned();
		} catch (error) {
			notifyError(error, "Failed to rename.");
		} finally {
			setRenamingId(null);
		}
	};

	return {
		items,
		setItems,
		breadcrumbs,
		isLoading,
		loadFolder,
		openFolder,
		reloadCurrent,
		mutate,
		createFolder: (parentId: string, name = "New Folder") =>
			create(parentId, () => fileService.createFolder(parentId, name)),
		createFile: (
			parentId: string,
			name = "New Text Document.txt",
			content = "",
		) =>
			create(parentId, () => fileService.createFile(parentId, name, content)),
		renameItem,
		moveItems: (sourceIds: string[], targetId: string) =>
			mutate("move items", () =>
				fileService.pasteItems(sourceIds, targetId, "move"),
			),
		deleteItems: (ids: string[]) =>
			mutate("delete items", () => fileService.deleteItems(ids)),
		restoreItems: (ids: string[]) =>
			mutate("restore items", () => fileService.restoreItems(ids)),
		emptyTrash: () => mutate("empty the Trash", () => fileService.emptyTrash()),
		uploadFiles: (files: FileList | File[]) => {
			const count = files.length;
			const target = currentPathId();
			return mutate("upload", async () => {
				await fileService.uploadFiles(target, files);
				notify(`Uploaded ${count} file${count === 1 ? "" : "s"}.`);
			});
		},
		renamingId,
		setRenamingId,
	};
}
