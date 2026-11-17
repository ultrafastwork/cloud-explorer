import { fileService } from "~/services/file-service";
import { FileType, type FileSystemItem } from "~/types/explorer";

interface ExplorerActionsOptions {
	currentPathId: () => string;
	selectedIds: () => string[];
	loadFolder: (id: string) => Promise<void>;
	setSelectedIds: (ids: string[]) => void;
	navigate: (id: string) => void;
	setPreviewItem: (item: FileSystemItem | null) => void;
	setRenamingId: (id: string | null) => void;
	deleteItems: (ids: string[]) => Promise<void>;
	restoreItems: (ids: string[]) => Promise<void>;
}

export function createExplorerActions(options: ExplorerActionsOptions) {
	const isAtTrash = () => options.currentPathId() === "trash";
	const reload = () => options.loadFolder(options.currentPathId());

	const handleOpen = (item: FileSystemItem) => {
		if (item.type === FileType.FOLDER) {
			options.navigate(item.id);
			options.setSelectedIds([]);
		} else if (!isAtTrash()) {
			void fileService.trackActivity(item.id);
			options.setPreviewItem(item);
		}
	};

	const handleDelete = () => {
		const ids = options.selectedIds();
		if (ids.length === 0) return;
		void options.deleteItems(ids);
		options.setSelectedIds([]);
	};

	const handlePermanentDelete = async (ids?: string[]) => {
		const targetIds = ids?.length ? ids : options.selectedIds();
		if (targetIds.length === 0) return;
		await fileService.deletePermanently(targetIds);
		await reload();
		options.setSelectedIds([]);
	};

	const handleRestore = () => {
		const ids = options.selectedIds();
		if (ids.length === 0) return;
		void options.restoreItems(ids);
		options.setSelectedIds([]);
	};

	const handleZip = async () => {
		const ids = options.selectedIds();
		if (ids.length === 0) return;
		await fileService.zipItems(ids);
		await reload();
		options.setSelectedIds([]);
	};

	const handleUnzip = async (id: string) => {
		await fileService.unzipItem(id);
		await reload();
		options.setSelectedIds([]);
	};

	const togglePin = async (id: string) => {
		if (fileService.isPinned(id)) await fileService.unpinItem(id);
		else await fileService.pinItem(id);
	};

	const startRenaming = (id: string) => options.setRenamingId(id);

	return {
		handleOpen,
		handleDelete,
		handlePermanentDelete,
		handleRestore,
		handleZip,
		handleUnzip,
		togglePin,
		startRenaming,
	};
}
