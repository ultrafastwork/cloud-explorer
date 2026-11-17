import { CloudUpload, Database } from "lucide-solid";
import { createSignal, For, Show } from "solid-js";
import { createDragAndDrop } from "~/primitives/create-drag-and-drop";
import { createSelectionBox } from "~/primitives/create-selection-box";
import type { SelectFn } from "~/primitives/create-selection";
import type {
	FileSystemItem,
	SortField,
	SortOrder,
	ViewMode,
} from "~/types/explorer";
import { formatDateShort, formatSize } from "~/utils/format";
import FileIcon from "../FileIcon";
import HighlightedText from "../HighlightedText";
import DragGhost from "./DragGhost";
import FileItem from "./FileItem";
import FileListHeader from "./FileListHeader";
import RenameInput from "./RenameInput";

export interface FileListProps {
	items: FileSystemItem[];
	viewMode: ViewMode;
	sortField: SortField;
	sortOrder: SortOrder;
	onSortChange: (field: SortField) => void;
	selectedIds: string[];
	lastFocusedId: string | null;
	onSelect: SelectFn;
	onOpen: (item: FileSystemItem) => void;
	onContextMenu: (id: string | null, x: number, y: number) => void;
	isLoading: boolean;
	renamingId: string | null;
	onRename: (id: string, newName: string) => void;
	onRenameCancel: () => void;
	cutItemIds: string[];
	onMove: (sourceIds: string[], targetId: string) => void;
	onUpload: (files: FileList) => void;
	onSeedDemo?: () => void;
	searchQuery: string;
	isSelectMode: boolean;
}

const CONTAINER_CLASS: Record<ViewMode, string> = {
	grid: "grid grid-cols-3 gap-2.5 p-3 sm:grid-cols-4 sm:p-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8",
	list: "flex flex-col gap-1 p-2",
	details: "flex flex-col",
};

const ITEM_CLASS: Record<ViewMode, string> = {
	grid: "flex min-h-[112px] flex-col items-center p-2.5",
	list: "flex min-h-[44px] items-center gap-3 p-2.5 text-sm",
	details: "flex min-h-[40px] items-center px-4 py-2 text-sm",
};

export default function FileList(props: FileListProps) {
	let containerRef: HTMLDivElement | undefined;
	const [isDraggingOver, setIsDraggingOver] = createSignal(false);

	const { handlePointerDown, selectionBox } = createSelectionBox(
		() => containerRef,
		() => props.selectedIds,
		(ids, mode) => props.onSelect(ids, mode),
	);
	const { dragState, handleDragStart } = createDragAndDrop(
		() => props.items,
		() => props.selectedIds,
		(id) => props.onSelect(id, "set"),
		(sourceIds, targetId) => props.onMove(sourceIds, targetId),
	);

	const openBackgroundMenu = (e: MouseEvent) => {
		e.preventDefault();
		props.onContextMenu(null, e.clientX, e.clientY);
	};

	const isGrid = () => props.viewMode === "grid";

	return (
		<Show
			when={!props.isLoading}
			fallback={
				<div
					data-component="FileList"
					class="flex flex-1 items-center justify-center bg-main"
				>
					<div class="h-8 w-8 animate-spin rounded-full border-[3px] border-accent/20 border-t-accent" />
				</div>
			}
		>
			<div
				data-component="FileList"
				class="relative flex h-full flex-1 flex-col overflow-hidden bg-main outline-none select-none"
				onDragOver={(e) => {
					e.preventDefault();
					setIsDraggingOver(true);
				}}
				onDragLeave={(e) => {
					if (!e.currentTarget.contains(e.relatedTarget as Node | null))
						setIsDraggingOver(false);
				}}
				onDrop={(e) => {
					e.preventDefault();
					setIsDraggingOver(false);
					const files = e.dataTransfer?.files;
					if (files?.length) props.onUpload(files);
				}}
				tabIndex={-1}
			>
				<Show when={isDraggingOver()}>
					<div class="pointer-events-none absolute inset-0 z-[60] m-4 flex animate-in items-center justify-center rounded-xl border-4 border-dashed border-accent/50 bg-accent/10 backdrop-blur-xs duration-200 fade-in">
						<div class="flex flex-col items-center gap-4 text-accent">
							<CloudUpload class="h-16 w-16 animate-bounce" />
							<span class="text-xl font-bold">Drop here to upload</span>
						</div>
					</div>
				</Show>

				<Show
					when={props.items.length > 0}
					fallback={
						<div
							class="flex h-full flex-1 flex-col items-center justify-center p-8 text-center text-secondary"
							onPointerDown={handlePointerDown}
							onContextMenu={openBackgroundMenu}
						>
							<div class="mb-4 text-6xl opacity-20">📂</div>
							<p class="mb-6 max-w-xs text-sm">
								Empty folder. Create or upload files.
							</p>
							<Show when={props.onSeedDemo}>
								{(seed) => (
									<button
										type="button"
										onClick={(e) => {
											e.stopPropagation();
											seed()();
										}}
										onPointerDown={(e) => e.stopPropagation()}
										class="flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 font-semibold text-accent-text shadow-md transition-all hover:bg-accent-hover active:scale-95"
									>
										<Database class="h-4 w-4" /> Seed Demo Data
									</button>
								)}
							</Show>
						</div>
					}
				>
					<Show when={props.viewMode === "details"}>
						<FileListHeader
							sortField={props.sortField}
							sortOrder={props.sortOrder}
							onSortChange={props.onSortChange}
						/>
					</Show>
					<div
						ref={containerRef}
						onPointerDown={handlePointerDown}
						onContextMenu={openBackgroundMenu}
						class="relative flex-1 touch-pan-y custom-scrollbar content-start overflow-y-auto outline-none"
					>
						<Show when={selectionBox()}>
							{(box) => (
								<div
									class="pointer-events-none absolute z-50 border border-accent bg-accent/20"
									style={{
										left: `${box().x}px`,
										top: `${box().y}px`,
										width: `${box().w}px`,
										height: `${box().h}px`,
									}}
								/>
							)}
						</Show>
						<Show when={dragState.isDragging}>
							<DragGhost
								count={dragState.sourceIds.length}
								position={dragState.cursorPos}
							/>
						</Show>
						<div class={CONTAINER_CLASS[props.viewMode]}>
							<For each={props.items}>
								{(item) => (
									<FileItem
										item={item}
										isSelected={props.selectedIds.includes(item.id)}
										isFocused={props.lastFocusedId === item.id}
										isSelectMode={props.isSelectMode}
										isCut={props.cutItemIds.includes(item.id)}
										isDropTarget={dragState.dropTargetId === item.id}
										class={ITEM_CLASS[props.viewMode]}
										onSelect={props.onSelect}
										onOpen={props.onOpen}
										onContextMenu={props.onContextMenu}
										onDragStart={handleDragStart}
									>
										<div
											class={
												isGrid()
													? "mb-1.5 flex h-12 w-14 items-center justify-center text-4xl"
													: "shrink-0"
											}
										>
											<FileIcon
												type={item.type}
												class={isGrid() ? "h-10 w-10" : "h-4 w-4"}
											/>
										</div>
										<div class="min-w-0 flex-1">
											<Show
												when={props.renamingId === item.id}
												fallback={
													<span
														class={`block truncate font-medium text-primary ${
															isGrid()
																? "px-1 text-center text-[11px] leading-tight"
																: ""
														}`}
													>
														<HighlightedText
															text={item.name}
															query={props.searchQuery}
														/>
													</span>
												}
											>
												<RenameInput
													initialValue={item.name}
													onCommit={(value) => props.onRename(item.id, value)}
													onCancel={props.onRenameCancel}
													class="w-full"
												/>
											</Show>
										</div>
										<Show when={props.viewMode === "details"}>
											<div class="ml-4 hidden flex-1 truncate font-mono text-[11px] text-secondary tabular-nums md:block">
												{formatDateShort(item.updatedAt)}
											</div>
											<div class="ml-4 hidden flex-1 text-[11px] text-secondary capitalize sm:block">
												{item.type}
											</div>
											<div class="ml-4 hidden w-24 text-right font-mono text-[11px] text-secondary tabular-nums sm:block">
												{formatSize(item.size)}
											</div>
										</Show>
									</FileItem>
								)}
							</For>
						</div>
					</div>
				</Show>
			</div>
		</Show>
	);
}
