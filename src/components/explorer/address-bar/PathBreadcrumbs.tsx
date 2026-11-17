import { ChevronRight, RefreshCw } from "lucide-solid";
import { createSignal, For, Show } from "solid-js";
import { fileService } from "~/services/file-service";
import type { Breadcrumb, FileSystemItem } from "~/types/explorer";
import { focusOnMount } from "~/utils/dom";

interface PathBreadcrumbsProps {
	breadcrumbs: Breadcrumb[];
	onNavigate: (id: string) => void;
	onNavigateToPath: (path: string) => Promise<boolean>;
	onRefresh: () => void;
}

function BreadcrumbItem(props: {
	crumb: Breadcrumb;
	isLast: boolean;
	onNavigate: (id: string) => void;
}) {
	const [isOpen, setIsOpen] = createSignal(false);
	const [subFolders, setSubFolders] = createSignal<FileSystemItem[]>([]);

	const handleToggle = async (e: MouseEvent) => {
		e.stopPropagation();
		const nextOpen = !isOpen();
		setIsOpen(nextOpen);
		if (nextOpen && subFolders().length === 0) {
			setSubFolders(await fileService.getFolderChildren(props.crumb.id));
		}
	};

	return (
		<div
			data-component="BreadcrumbItem"
			class="relative flex items-center gap-0.5"
		>
			<button
				type="button"
				onClick={() => props.onNavigate(props.crumb.id)}
				class={`max-w-[90px] truncate rounded px-1 py-0.5 transition-colors hover:bg-item-hover sm:max-w-[150px] ${
					props.isLast ? "font-medium text-primary" : "text-secondary"
				}`}
			>
				{props.crumb.name}
			</button>

			<button
				type="button"
				class={`rounded p-1 text-secondary transition-colors hover:bg-item-hover ${isOpen() ? "bg-item-hover" : ""}`}
				onClick={handleToggle}
				title="View Subfolders"
			>
				<ChevronRight
					class={`h-3 w-3 transition-transform ${isOpen() ? "rotate-90" : ""}`}
				/>
			</button>

			<Show when={isOpen()}>
				<div
					class="fixed inset-0 z-40 cursor-default"
					onClick={() => setIsOpen(false)}
				/>
				<div class="absolute top-full left-0 z-50 mt-1 flex min-w-[180px] animate-in flex-col rounded-lg border border-base-border bg-main py-1.5 shadow-2xl duration-100 fade-in zoom-in-95">
					<div class="px-3 py-1 text-[10px] font-bold tracking-tight text-secondary uppercase opacity-50 select-none">
						Subfolders
					</div>
					<For
						each={subFolders()}
						fallback={
							<div class="px-3 py-2 text-[11px] text-secondary italic">
								No subfolders
							</div>
						}
					>
						{(folder) => (
							<button
								type="button"
								onClick={() => {
									props.onNavigate(folder.id);
									setIsOpen(false);
								}}
								class="w-full truncate px-3 py-1.5 text-left text-xs text-primary transition-colors hover:bg-item-hover hover:text-accent"
							>
								{folder.name}
							</button>
						)}
					</For>
				</div>
			</Show>
		</div>
	);
}

export default function PathBreadcrumbs(props: PathBreadcrumbsProps) {
	const [isEditing, setIsEditing] = createSignal(false);
	const [editValue, setEditValue] = createSignal("");
	const [hasError, setHasError] = createSignal(false);

	const fullPath = () =>
		"Root" +
		(props.breadcrumbs.length > 0
			? "/" + props.breadcrumbs.map((b) => b.name).join("/")
			: "");

	const startEdit = () => {
		setEditValue(fullPath());
		setHasError(false);
		setIsEditing(true);
	};

	const stopEdit = () => {
		setIsEditing(false);
		setHasError(false);
	};

	const handleKeyDown = async (e: KeyboardEvent) => {
		if (e.key === "Enter") {
			if (await props.onNavigateToPath(editValue())) stopEdit();
			else setHasError(true);
		} else if (e.key === "Escape") {
			stopEdit();
		}
	};

	return (
		<div
			data-component="PathBreadcrumbs"
			onClick={(e) => {
				if (e.target === e.currentTarget) startEdit();
			}}
			class={`group mx-1 flex h-8 min-w-0 flex-1 cursor-text items-center overflow-hidden rounded-md border bg-address px-2 py-1 transition-colors focus-within:bg-main hover:bg-item-hover sm:mx-2 sm:px-3 ${
				hasError()
					? "border-red-500 bg-red-500/10"
					: "border-transparent focus-within:border-accent hover:border-base-border"
			}`}
		>
			<Show
				when={isEditing()}
				fallback={
					<>
						<div
							class="scrollbar-hide flex w-full items-center gap-1 overflow-x-auto text-xs whitespace-nowrap text-secondary sm:text-sm"
							onClick={(e) => e.stopPropagation()}
						>
							<button
								type="button"
								onClick={() => props.onNavigate("root")}
								class="rounded px-1 py-0.5 font-semibold text-primary hover:bg-item-hover"
							>
								This PC
							</button>
							<ChevronRight class="h-3 w-3 shrink-0 text-secondary" />

							<For each={props.breadcrumbs}>
								{(crumb, index) => (
									<BreadcrumbItem
										crumb={crumb}
										isLast={index() === props.breadcrumbs.length - 1}
										onNavigate={props.onNavigate}
									/>
								)}
							</For>
							<div class="h-full min-w-[20px] flex-1" onClick={startEdit} />
						</div>
						<button
							type="button"
							onClick={(e) => {
								e.stopPropagation();
								props.onRefresh();
							}}
							class="ml-auto shrink-0 rounded-full p-1 hover:bg-item-hover"
							title="Refresh"
						>
							<RefreshCw class="h-3.5 w-3.5 text-secondary" />
						</button>
					</>
				}
			>
				<div class="flex min-w-0 flex-1 items-center">
					<input
						ref={focusOnMount()}
						type="text"
						value={editValue()}
						onInput={(e) => {
							setEditValue(e.currentTarget.value);
							if (hasError()) setHasError(false);
						}}
						onKeyDown={handleKeyDown}
						onBlur={stopEdit}
						class="flex-1 border-none bg-transparent text-xs text-primary outline-none sm:text-sm"
						placeholder="Type path and press Enter..."
					/>
					<Show when={hasError()}>
						<span class="ml-1.5 shrink-0 animate-in text-[10px] font-semibold text-red-500 fade-in">
							Path not found
						</span>
					</Show>
				</div>
			</Show>
		</div>
	);
}
