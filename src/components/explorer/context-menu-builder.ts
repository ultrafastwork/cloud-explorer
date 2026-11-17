import {
	Archive,
	Clipboard,
	Copy,
	Database,
	FileArchive,
	FileText,
	FolderOpen,
	FolderPlus,
	Info,
	Pencil,
	Pin,
	PinOff,
	RefreshCcw,
	RotateCcw,
	Scissors,
	Trash,
	Trash2,
	CloudUpload,
} from "lucide-solid";
import { fileService } from "~/services/file-service";
import { FileType, type FileSystemItem } from "~/types/explorer";
import { pickFiles } from "~/utils/dom";
import type { ContextMenuItem } from "./ContextMenu";

interface MenuBuilderParams {
	item: FileSystemItem | null;
	isAtTrash: boolean;
	selectedIds: string[];
	hasClipboard: boolean;
	onOpen: (item: FileSystemItem) => void;
	onCut: (ids: string[]) => void;
	onCopy: (ids: string[]) => void;
	onPaste: () => void;
	onDelete: () => void;
	onPermanentDelete: (item: FileSystemItem) => void;
	onRestore: () => void;
	onRename: (id: string) => void;
	onOpenProperties: () => void;
	onZip: () => void;
	onUnzip: (id: string) => void;
	onTogglePin: (id: string) => void;
	onNewFolder: () => void;
	onNewFile?: () => void;
	onUpload: (files: FileList) => void;
	onSeedDemo: () => void;
	onResetSystem: () => void;
	onEmptyTrash: () => void;
}

export function buildContextMenuItems(p: MenuBuilderParams): ContextMenuItem[] {
	const res: ContextMenuItem[] = [];
	const item = p.item;
	const targetIds = p.selectedIds.length
		? p.selectedIds
		: item
			? [item.id]
			: [];

	if (item && p.isAtTrash) {
		res.push(
			{ label: "Restore", icon: RotateCcw, action: p.onRestore },
			{
				label: "Delete Permanently",
				icon: Trash,
				danger: true,
				action: () => p.onPermanentDelete(item),
			},
		);
	} else if (item) {
		res.push(
			{ label: "Open", icon: FolderOpen, action: () => p.onOpen(item) },
			{ label: "Cut", icon: Scissors, action: () => p.onCut(targetIds) },
			{ label: "Copy", icon: Copy, action: () => p.onCopy(targetIds) },
			{ label: "Rename", icon: Pencil, action: () => p.onRename(item.id) },
			{ label: "Delete", icon: Trash2, danger: true, action: p.onDelete },
			{ label: "Properties", icon: Info, action: p.onOpenProperties },
		);

		if (item.type === FileType.FOLDER) {
			res.push({ label: "Compress (Zip)", icon: FileArchive, action: p.onZip });
			const isPinned = fileService.isPinned(item.id);
			res.push({
				label: isPinned ? "Unpin from Quick Access" : "Pin to Quick Access",
				icon: isPinned ? PinOff : Pin,
				action: () => p.onTogglePin(item.id),
			});
		} else if (item.name.toLowerCase().endsWith(".zip")) {
			res.push({
				label: "Extract All (Unzip)",
				icon: Archive,
				action: () => p.onUnzip(item.id),
			});
		}
	} else if (p.isAtTrash) {
		res.push({
			label: "Empty Trash",
			icon: Trash,
			danger: true,
			action: p.onEmptyTrash,
		});
	} else {
		res.push({ label: "New Folder", icon: FolderPlus, action: p.onNewFolder });
		if (p.onNewFile)
			res.push({
				label: "New Text Document",
				icon: FileText,
				action: p.onNewFile,
			});
		res.push(
			{
				label: "Upload Files",
				icon: CloudUpload,
				action: () => pickFiles(p.onUpload),
			},
			{ label: "Seed Demo Data", icon: Database, action: p.onSeedDemo },
			{
				label: "Reset System",
				icon: RefreshCcw,
				danger: true,
				action: p.onResetSystem,
			},
		);
	}

	if (p.hasClipboard && !p.isAtTrash)
		res.push({ label: "Paste", icon: Clipboard, action: p.onPaste });

	return res;
}
