import { createMemo, createSignal, onMount, Show } from "solid-js";
import { createStore } from "solid-js/store";
import ConfirmModal from "~/components/modals/ConfirmModal";
import FilePreviewModal from "~/components/modals/FilePreviewModal";
import { createClipboard } from "~/primitives/create-clipboard";
import { createExplorerActions } from "~/primitives/create-explorer-actions";
import { createExplorerContextMenu } from "~/primitives/create-explorer-context-menu";
import { createFileFilter } from "~/primitives/create-file-filter";
import { createFileSystem } from "~/primitives/create-file-system";
import { createIsMobile } from "~/primitives/create-is-mobile";
import { createKeyboardShortcuts } from "~/primitives/create-keyboard-shortcuts";
import { createNavigation } from "~/primitives/create-navigation";
import { createSelection } from "~/primitives/create-selection";
import { fileService } from "~/services/file-service";
import { initTheme } from "~/services/theme";
import type {
	Breadcrumb,
	FileSystemItem,
	SortField,
	ViewMode,
} from "~/types/explorer";
import AddressBar from "./AddressBar";
import ContextMenu from "./ContextMenu";
import { buildContextMenuItems } from "./context-menu-builder";
import MainContent from "./MainContent";
import MultiSelectOverlay from "./MultiSelectOverlay";
import PreviewPane from "./PreviewPane";
import Sidebar from "./Sidebar";
import Toolbar from "./Toolbar";

interface ConfirmConfig {
	isOpen: boolean;
	title: string;
	message: string;
	confirmLabel?: string;
	danger?: boolean;
	action: () => void | Promise<void>;
}

/** Breadcrumbs for virtual locations that are not part of the folder tree. */
const VIRTUAL_CRUMBS: Record<string, Breadcrumb[]> = {
	trash: [{ id: "trash", name: "Trash" }],
	recent: [{ id: "recent", name: "Recent" }],
	system_stats: [{ id: "system_stats", name: "System Performance" }],
};

export default function ExplorerScreen() {
	const nav = createNavigation();
	const fs = createFileSystem(nav.currentPathId);
	const filter = createFileFilter(fs.items);
	// Range selection follows the visible (filtered + sorted) order.
	const { selectedIds, select, setSelectedIds, lastFocusedId } =
		createSelection(filter.filteredItems);
	const { clipboard, copy, cut, paste } = createClipboard(
		() => void fs.reloadCurrent(),
	);
	const { contextMenu, openContextMenu, closeContextMenu } =
		createExplorerContextMenu(fs.items);

	const [viewMode, setViewMode] = createSignal<ViewMode>("grid");
	const [isMobileMenuOpen, setIsMobileMenuOpen] = createSignal(false);
	const [isSelectMode, setIsSelectMode] = createSignal(false);
	const [previewItem, setPreviewItem] = createSignal<FileSystemItem | null>(
		null,
	);
	const [isPreviewPanelOpen, setIsPreviewPanelOpen] = createSignal(false);
	const [confirmConfig, setConfirmConfig] = createStore<ConfirmConfig>({
		isOpen: false,
		title: "",
		message: "",
		action: () => {},
	});

	const isMobile = createIsMobile();
	const currentPathId = nav.currentPathId;
	const isAtTrash = () => currentPathId() === "trash";
	const isAtSystem = () => currentPathId() === "system_stats";

	onMount(initTheme);

	const actions = createExplorerActions({
		currentPathId,
		selectedIds,
		loadFolder: fs.loadFolder,
		setSelectedIds,
		navigate: nav.navigate,
		setPreviewItem,
		setRenamingId: fs.setRenamingId,
		deleteItems: fs.deleteItems,
		restoreItems: fs.restoreItems,
	});

	const askConfirm = (config: Omit<ConfirmConfig, "isOpen">) =>
		setConfirmConfig({
			confirmLabel: undefined,
			danger: false,
			...config,
			isOpen: true,
		});
	const closeConfirm = () => setConfirmConfig("isOpen", false);

	const activePreviewItem = createMemo(() => {
		const ids = selectedIds();
		return ids.length === 1
			? (fs.items().find((i) => i.id === ids[0]) ?? null)
			: null;
	});

	const handleNavigate = (id: string) => {
		nav.navigate(id);
		setSelectedIds([]);
	};

	const handleSortChange = (field: SortField) => {
		if (filter.sortField() === field) {
			filter.setSortOrder(filter.sortOrder() === "asc" ? "desc" : "asc");
		} else {
			filter.setSortField(field);
			filter.setSortOrder("asc");
		}
	};

	const handleSeedData = async () => {
		await fileService.seedDemoData();
		await fs.reloadCurrent();
	};

	const handleReset = () =>
		askConfirm({
			title: "Reset File System",
			message:
				"Are you sure you want to delete all user files and reset to empty state?",
			confirmLabel: "Reset Everything",
			danger: true,
			action: async () => {
				await fileService.resetToEmpty();
				await fs.reloadCurrent();
				setSelectedIds([]);
			},
		});

	const confirmDeleteItems = () => {
		const ids = selectedIds();
		if (ids.length === 0) return;
		if (!isAtTrash()) return actions.handleDelete();
		askConfirm({
			title: "Delete Permanently",
			message: `Permanently delete ${ids.length} item(s)? This cannot be undone.`,
			confirmLabel: "Delete Permanently",
			danger: true,
			action: () => actions.handlePermanentDelete(ids),
		});
	};

	const pasteHere = () => void paste(currentPathId());
	const newFolder = () => void fs.createFolder(currentPathId());
	const newFile = () => void fs.createFile(currentPathId());
	const togglePreview = () => setIsPreviewPanelOpen((open) => !open);

	createKeyboardShortcuts({
		items: filter.filteredItems,
		viewMode,
		selectedIds,
		lastFocusedId,
		isAtTrash,
		select,
		onCopy: copy,
		onCut: cut,
		onPaste: pasteHere,
		onDelete: confirmDeleteItems,
		onRename: actions.startRenaming,
		onOpen: actions.handleOpen,
	});

	const contextMenuItems = createMemo(() =>
		buildContextMenuItems({
			item: contextMenu.item,
			isAtTrash: isAtTrash(),
			selectedIds: selectedIds(),
			hasClipboard: !!clipboard()?.itemIds.length,
			onOpen: actions.handleOpen,
			onCut: cut,
			onCopy: copy,
			onPaste: pasteHere,
			onDelete: actions.handleDelete,
			onPermanentDelete: (item) =>
				askConfirm({
					title: "Delete Permanently",
					message: `Permanently delete "${item.name}"? This cannot be undone.`,
					confirmLabel: "Delete",
					danger: true,
					action: () => actions.handlePermanentDelete([item.id]),
				}),
			onRestore: actions.handleRestore,
			onRename: actions.startRenaming,
			onOpenProperties: () => setIsPreviewPanelOpen(true),
			onZip: actions.handleZip,
			onUnzip: actions.handleUnzip,
			onTogglePin: actions.togglePin,
			onNewFolder: newFolder,
			onNewFile: newFile,
			onUpload: fs.uploadFiles,
			onSeedDemo: handleSeedData,
			onResetSystem: handleReset,
			onEmptyTrash: () =>
				askConfirm({
					title: "Empty Trash",
					message:
						"Are you sure you want to permanently delete all items in Trash?",
					confirmLabel: "Empty Trash",
					danger: true,
					action: () => fs.emptyTrash(),
				}),
		}),
	);

	const breadcrumbs = () => VIRTUAL_CRUMBS[currentPathId()] ?? fs.breadcrumbs();

	// Shared by the desktop (top) and mobile (bottom) toolbars; getters keep props reactive.
	const toolbarProps = {
		onNewFolder: newFolder,
		onNewFile: newFile,
		get viewMode() {
			return viewMode();
		},
		onViewModeChange: setViewMode,
		get sortField() {
			return filter.sortField();
		},
		get sortOrder() {
			return filter.sortOrder();
		},
		onSortChange: handleSortChange,
		onOrderChange: filter.setSortOrder,
		get selectedCount() {
			return selectedIds().length;
		},
		onMobileMenuToggle: () => setIsMobileMenuOpen((open) => !open),
		onCopy: () => copy(selectedIds()),
		onCut: () => cut(selectedIds()),
		onPaste: pasteHere,
		onDelete: confirmDeleteItems,
		get canPaste() {
			return !!clipboard() && !isAtTrash();
		},
		get isPreviewOpen() {
			return isPreviewPanelOpen();
		},
		onTogglePreview: togglePreview,
		get isSelectMode() {
			return isSelectMode();
		},
		onToggleSelectMode: () => setIsSelectMode((on) => !on),
	};

	return (
		<div
			data-component="ExplorerScreen"
			class="flex h-dvh w-screen flex-col overflow-hidden bg-app text-primary"
		>
			<AddressBar
				breadcrumbs={breadcrumbs()}
				canGoBack={nav.canGoBack()}
				canGoForward={nav.canGoForward()}
				onBack={nav.goBack}
				onForward={nav.goForward}
				onUp={() => void nav.goUp()}
				onNavigate={nav.navigate}
				onNavigateToPath={nav.navigateToPath}
				onRefresh={() => void fs.reloadCurrent()}
				searchQuery={filter.searchQuery()}
				onSearch={filter.setSearchQuery}
				isPreviewOpen={isPreviewPanelOpen()}
				onTogglePreview={togglePreview}
			/>

			<div class="hidden md:block">
				<Toolbar variant="desktop" {...toolbarProps} />
			</div>

			<div class="relative flex flex-1 overflow-hidden">
				<Sidebar
					currentPathId={currentPathId()}
					pathIds={fs.breadcrumbs().map((b) => b.id)}
					selectedIds={selectedIds()}
					onNavigate={handleNavigate}
					onSelect={select}
					isOpenMobile={isMobileMenuOpen()}
					onCloseMobile={() => setIsMobileMenuOpen(false)}
					onContextMenu={openContextMenu}
				/>
				<main class="relative flex min-w-0 flex-1 flex-col bg-main">
					<MainContent
						isAtSystem={isAtSystem()}
						items={filter.filteredItems()}
						viewMode={viewMode()}
						sortField={filter.sortField()}
						sortOrder={filter.sortOrder()}
						onSortChange={handleSortChange}
						selectedIds={selectedIds()}
						lastFocusedId={lastFocusedId()}
						onSelect={select}
						onOpen={actions.handleOpen}
						onContextMenu={openContextMenu}
						isLoading={fs.isLoading()}
						renamingId={fs.renamingId()}
						onRename={(id, name) => void fs.renameItem(id, name)}
						onRenameCancel={() => fs.setRenamingId(null)}
						cutItemIds={
							clipboard()?.operation === "move" ? clipboard()!.itemIds : []
						}
						onMove={(sourceIds, targetId) =>
							void fs.moveItems(sourceIds, targetId)
						}
						onUpload={(files) => void fs.uploadFiles(files)}
						onSeedDemo={() => void handleSeedData()}
						searchQuery={filter.searchQuery()}
						isSelectMode={isSelectMode()}
					/>
				</main>

				{/* Mobile backdrop for the preview pane */}
				<Show when={isPreviewPanelOpen()}>
					<div
						class="fixed inset-0 z-30 bg-black/40 backdrop-blur-xs md:hidden"
						onClick={() => setIsPreviewPanelOpen(false)}
					/>
				</Show>
				<PreviewPane
					isOpen={isPreviewPanelOpen()}
					item={activePreviewItem()}
					selectedCount={selectedIds().length}
					onClose={() => setIsPreviewPanelOpen(false)}
				/>
			</div>

			<div class="border-t border-base-border md:hidden">
				<Toolbar variant="mobile" {...toolbarProps} />
			</div>

			<MultiSelectOverlay
				selectedCount={selectedIds().length}
				onClear={() => {
					setSelectedIds([]);
					setIsSelectMode(false);
				}}
				onSelectAll={() =>
					select(
						filter.filteredItems().map((i) => i.id),
						"set",
					)
				}
				onCopy={() => copy(selectedIds())}
				onCut={() => cut(selectedIds())}
				onDelete={confirmDeleteItems}
				onShare={() =>
					void navigator.clipboard?.writeText(selectedIds().join(", "))
				}
			/>

			<FilePreviewModal
				item={previewItem()}
				onClose={(refresh) => {
					setPreviewItem(null);
					if (refresh) void fs.reloadCurrent();
				}}
			/>

			<ContextMenu
				isOpen={contextMenu.isOpen}
				position={{ x: contextMenu.x, y: contextMenu.y }}
				items={contextMenuItems()}
				onClose={closeContextMenu}
				title={contextMenu.item?.name}
				isMobile={isMobile()}
			/>

			<ConfirmModal
				isOpen={confirmConfig.isOpen}
				title={confirmConfig.title}
				message={confirmConfig.message}
				confirmLabel={confirmConfig.confirmLabel}
				danger={confirmConfig.danger}
				onConfirm={() => {
					void confirmConfig.action();
					closeConfirm();
				}}
				onCancel={closeConfirm}
			/>
		</div>
	);
}
