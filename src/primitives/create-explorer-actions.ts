import { fileService } from "~/services/file-service";
import { notifyError } from "~/services/notify";
import { FileType, type FileSystemItem } from "~/types/explorer";

interface ExplorerActionsOptions {
	currentPathId: () => string;
	selectedIds: () => string[];
	setSelectedIds: (ids: string[]) => void;
	navigate: (id: string) => void;
	setPreviewItem: (item: FileSystemItem | null) => void;
	setRenamingId: (id: string | null) => void;
	mutate: (label: string, run: () => Promise<unknown>) => Promise<void>;
	deleteItems: (ids: string[]) => Promise<void>;
	restoreItems: (ids: string[]) => Promise<void>;
}

export function createExplorerActions(options: ExplorerActionsOptions) {
	const isAtTrash = () => options.currentPathId() === "trash";

	const handleOpen = (item: FileSystemItem) => {
		if (item.type === FileType.FOLDER) {
			if (isAtTrash()) return;
			options.navigate(item.id);
			options.setSelectedIds([]);
		} else if (!isAtTrash()) {
			void fileService.trackActivity(item.id).catch(() => {});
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
		options.setSelectedIds([]);
		await options.mutate("delete permanently", () =>
			fileService.deletePermanently(targetIds),
		);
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
		options.setSelectedIds([]);
		await options.mutate("compress", () => fileService.zipItems(ids));
	};

	const handleUnzip = async (id: string) => {
		options.setSelectedIds([]);
		await options.mutate("extract", () => fileService.unzipItem(id));
	};

	const togglePin = async (id: string) => {
		try {
			if (fileService.isPinned(id)) await fileService.unpinItem(id);
			else await fileService.pinItem(id);
		} catch (error) {
			notifyError(error);
		}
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
