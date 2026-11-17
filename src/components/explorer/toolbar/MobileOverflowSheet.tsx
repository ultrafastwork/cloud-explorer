import type { LucideIcon } from "lucide-solid";
import {
	ArrowUpDown,
	Check,
	Clipboard,
	Copy,
	FilePlus,
	FolderPlus,
	Scissors,
	SquareCheck,
	Trash2,
	X,
} from "lucide-solid";
import { For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import type { SortField, SortOrder, ViewMode } from "~/types/explorer";
import ThemeToggle from "./ThemeToggle";
import { VIEW_MODES } from "./ViewModeSwitch";

interface MobileOverflowSheetProps {
	isOpen: boolean;
	onClose: () => void;
	selectedCount: number;
	onCut: () => void;
	onCopy: () => void;
	onPaste: () => void;
	canPaste: boolean;
	onDelete: () => void;
	onNewFile?: () => void;
	onNewFolder: () => void;
	isSelectMode: boolean;
	onToggleSelectMode: () => void;
	viewMode: ViewMode;
	onViewModeChange: (mode: ViewMode) => void;
	sortField: SortField;
	sortOrder: SortOrder;
	onSortChange: (field: SortField) => void;
	onOrderChange: (order: SortOrder) => void;
}

const SORT_FIELDS: SortField[] = ["name", "date", "type", "size"];

const SECTION_LABEL =
	"text-secondary mb-2 text-xs font-semibold tracking-wider uppercase";
const CHOICE_CLASS = (active: boolean) =>
	active
		? "border-accent bg-item-selected text-accent font-semibold"
		: "border-base-border bg-toolbar text-primary hover:bg-item-hover";

export default function MobileOverflowSheet(props: MobileOverflowSheetProps) {
	const run = (action: () => void) => () => {
		action();
		props.onClose();
	};

	const editActions = (): {
		label: string;
		icon: LucideIcon;
		enabled: boolean;
		danger?: boolean;
		action: () => void;
	}[] => [
		{
			label: "Cut",
			icon: Scissors,
			enabled: props.selectedCount > 0,
			action: props.onCut,
		},
		{
			label: "Copy",
			icon: Copy,
			enabled: props.selectedCount > 0,
			action: props.onCopy,
		},
		{
			label: "Paste",
			icon: Clipboard,
			enabled: props.canPaste,
			action: props.onPaste,
		},
		{
			label: "Delete",
			icon: Trash2,
			enabled: props.selectedCount > 0,
			danger: true,
			action: props.onDelete,
		},
	];

	return (
		<Show when={props.isOpen}>
			<div
				data-component="MobileOverflowSheet"
				class="fixed inset-0 z-50 flex animate-in flex-col justify-end bg-black/60 backdrop-blur-xs duration-150 fade-in"
				onClick={() => props.onClose()}
			>
				<div
					class="max-h-[85vh] animate-in overflow-y-auto rounded-t-2xl border-t border-base-border bg-main p-4 pb-safe shadow-2xl duration-200 slide-in-from-bottom"
					onClick={(e) => e.stopPropagation()}
				>
					{/* Grab handle */}
					<div class="mx-auto mb-3 h-1 w-10 rounded-full bg-base-border" />

					{/* Header */}
					<div class="mb-3 flex items-center justify-between border-b border-base-border pb-3">
						<div class="flex items-center gap-2">
							<span class="text-sm font-semibold text-primary">
								Actions & View
							</span>
							<Show when={props.selectedCount > 0}>
								<span class="rounded-full bg-item-selected px-2 py-0.5 text-xs font-medium text-accent">
									{props.selectedCount} selected
								</span>
							</Show>
						</div>
						<button
							type="button"
							onClick={() => props.onClose()}
							class="rounded-full p-1 text-secondary hover:bg-item-hover"
							title="Close"
						>
							<X class="h-5 w-5" />
						</button>
					</div>

					{/* Multi-select mode toggle */}
					<div class="mb-4">
						<button
							type="button"
							onClick={() => props.onToggleSelectMode()}
							class={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${CHOICE_CLASS(props.isSelectMode)}`}
						>
							<div class="flex items-center gap-2.5">
								<SquareCheck class="h-4 w-4 text-accent" />
								<span>Multi-Select Touch Mode</span>
							</div>
							<span
								class={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
									props.isSelectMode
										? "bg-accent text-accent-text"
										: "bg-base-border text-secondary"
								}`}
							>
								{props.isSelectMode ? "Active" : "Off"}
							</span>
						</button>
					</div>

					{/* Create */}
					<div class="mb-4">
						<div class={SECTION_LABEL}>Create New</div>
						<div class="grid grid-cols-2 gap-2">
							<button
								type="button"
								onClick={run(props.onNewFolder)}
								class="flex items-center justify-center gap-2 rounded-lg border border-base-border bg-toolbar px-3 py-2.5 text-xs font-medium text-primary hover:bg-item-hover"
							>
								<FolderPlus class="h-4 w-4 text-accent" />
								<span>New Folder</span>
							</button>
							<Show when={props.onNewFile}>
								{(onNewFile) => (
									<button
										type="button"
										onClick={run(onNewFile())}
										class="flex items-center justify-center gap-2 rounded-lg border border-base-border bg-toolbar px-3 py-2.5 text-xs font-medium text-primary hover:bg-item-hover"
									>
										<FilePlus class="h-4 w-4 text-accent" />
										<span>New Text File</span>
									</button>
								)}
							</Show>
						</div>
					</div>

					{/* Edit operations */}
					<div class="mb-4">
						<div class={SECTION_LABEL}>Edit Operations</div>
						<div class="grid grid-cols-4 gap-2">
							<For each={editActions()}>
								{(op) => (
									<button
										type="button"
										onClick={run(op.action)}
										disabled={!op.enabled}
										class={`flex items-center justify-center gap-1.5 rounded-lg border border-base-border px-2 py-2.5 text-xs font-medium ${
											!op.enabled
												? "cursor-not-allowed text-secondary opacity-40"
												: op.danger
													? "border-red-500/20 bg-toolbar text-red-500 hover:bg-red-500/10"
													: "bg-toolbar text-primary hover:bg-item-hover"
										}`}
									>
										<Dynamic component={op.icon} class="h-3.5 w-3.5" />
										<span>{op.label}</span>
									</button>
								)}
							</For>
						</div>
					</div>

					{/* View mode */}
					<div class="mb-4">
						<div class={SECTION_LABEL}>Layout View</div>
						<div class="grid grid-cols-3 gap-2">
							<For each={VIEW_MODES}>
								{({ mode, label, icon }) => (
									<button
										type="button"
										onClick={run(() => props.onViewModeChange(mode))}
										class={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${CHOICE_CLASS(props.viewMode === mode)}`}
									>
										<Dynamic component={icon} class="h-4 w-4" />
										<span>{label}</span>
									</button>
								)}
							</For>
						</div>
					</div>

					{/* Sort */}
					<div class="mb-4">
						<div class="mb-2 flex items-center justify-between">
							<span class="text-xs font-semibold tracking-wider text-secondary uppercase">
								Sort Order
							</span>
							<button
								type="button"
								onClick={() =>
									props.onOrderChange(
										props.sortOrder === "asc" ? "desc" : "asc",
									)
								}
								class="flex items-center gap-1 text-xs font-medium text-accent hover:underline"
							>
								<ArrowUpDown class="h-3.5 w-3.5" />
								<span>
									{props.sortOrder === "asc" ? "Ascending" : "Descending"}
								</span>
							</button>
						</div>
						<div class="grid grid-cols-2 gap-2">
							<For each={SORT_FIELDS}>
								{(field) => (
									<button
										type="button"
										onClick={() => props.onSortChange(field)}
										class={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs capitalize transition-colors ${CHOICE_CLASS(props.sortField === field)}`}
									>
										<span>{field}</span>
										<Show when={props.sortField === field}>
											<Check class="h-3.5 w-3.5 text-accent" />
										</Show>
									</button>
								)}
							</For>
						</div>
					</div>

					{/* Appearance */}
					<div class="flex items-center justify-between border-t border-base-border pt-3">
						<span class="text-xs font-semibold tracking-wider text-secondary uppercase">
							Appearance
						</span>
						<ThemeToggle compact />
					</div>
				</div>
			</div>
		</Show>
	);
}
