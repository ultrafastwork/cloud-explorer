import { batch, createEffect, createSignal, on, type Accessor } from "solid-js";
import { fileService } from "~/services/file-service";
import type { Breadcrumb, FileSystemItem } from "~/types/explorer";

export function createFileSystem(currentPathId: Accessor<string>) {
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
				// Pins can change through deletes, resets, renames — keep the sidebar in sync.
				fileService.refreshPinned(),
			]);
			if (token !== loadToken) return;
			batch(() => {
				setItems(folderItems);
				setBreadcrumbs(pathItems.map((i) => ({ id: i.id, name: i.name })));
			});
		} catch (error) {
			console.error("Failed to load folder", error);
		} finally {
			if (token === loadToken) setIsLoading(false);
		}
	};

	// Effects run on the client only — the folder is fetched after hydration.
	createEffect(
		on(currentPathId, (id) => {
			setRenamingId(null);
			void loadFolder(id);
		}),
	);

	const reloadCurrent = () => loadFolder(currentPathId());

	/** Run a mutation, then reload the current folder (spinner shown meanwhile). */
	const mutate = async (label: string, run: () => Promise<unknown>) => {
		try {
			setIsLoading(true);
			await run();
			await reloadCurrent();
		} catch (error) {
			console.error(`Failed to ${label}`, error);
			setIsLoading(false);
		}
	};

	const createFolder = async (parentId: string, name = "New Folder") => {
		const newItem = await fileService.createFolder(parentId, name);
		await loadFolder(parentId);
		setRenamingId(newItem.id);
		return newItem;
	};

	const createFile = async (
		parentId: string,
		name = "New Document.txt",
		content = "",
	) => {
		const newItem = await fileService.createFile(parentId, name, content);
		await loadFolder(parentId);
		setRenamingId(newItem.id);
		return newItem;
	};

	const renameItem = async (id: string, newName: string) => {
		const name = newName.trim();
		const item = items().find((i) => i.id === id);
		if (!name || item?.name === name) {
			setRenamingId(null);
			return;
		}

		try {
			const updated = await fileService.renameItem(id, name);
			if (updated) {
				setItems((prev) =>
					prev.map((i) =>
						i.id === id
							? { ...i, name: updated.name, updatedAt: updated.updatedAt }
							: i,
					),
				);
				if (fileService.isPinned(id)) void fileService.refreshPinned();
			}
		} catch (error) {
			console.error("Failed to rename", error);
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
		reloadCurrent,
		createFolder,
		createFile,
		renameItem,
		moveItems: (sourceIds: string[], targetId: string) =>
			mutate("move items", () =>
				fileService.pasteItems(sourceIds, targetId, "move"),
			),
		deleteItems: (ids: string[]) =>
			mutate("delete items", () => fileService.deleteItems(ids)),
		restoreItems: (ids: string[]) =>
			mutate("restore items", () => fileService.restoreItems(ids)),
		emptyTrash: () => mutate("empty trash", () => fileService.emptyTrash()),
		uploadFiles: (files: FileList | File[]) =>
			mutate("upload", () => fileService.uploadFiles(currentPathId(), files)),
		renamingId,
		setRenamingId,
	};
}
