import type { LucideIcon } from "lucide-solid";
import {
	Activity,
	Clock,
	Cloud,
	House,
	Search,
	Star,
	Trash2,
	X,
} from "lucide-solid";
import { createSignal, For, Show } from "solid-js";
import { Dynamic } from "solid-js/web";
import type { SelectFn } from "~/primitives/create-selection";
import { fileService } from "~/services/file-service";
import { FileType } from "~/types/explorer";
import FileTreeItem from "./sidebar/FileTreeItem";

interface SidebarProps {
	currentPathId: string;
	pathIds: string[];
	selectedIds: string[];
	onNavigate: (id: string) => void;
	onSelect: SelectFn;
	isOpenMobile: boolean;
	onCloseMobile: () => void;
	onContextMenu: (id: string, x: number, y: number) => void;
}

function SidebarItem(props: {
	icon: LucideIcon;
	iconClass?: string;
	label: string;
	active?: boolean;
	onClick: () => void;
	onContextMenu?: (e: MouseEvent) => void;
}) {
	return (
		<button
			type="button"
			data-component="SidebarItem"
			onClick={() => props.onClick()}
			onContextMenu={(e) => props.onContextMenu?.(e)}
			class={`group mb-0.5 flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm select-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:outline-none focus-visible:ring-inset ${
				props.active
					? "bg-item-selected font-medium text-accent"
					: "text-primary hover:bg-item-hover"
			}`}
		>
			<span
				class={
					props.active
						? "text-accent"
						: "text-secondary group-hover:text-primary"
				}
			>
				<Dynamic
					component={props.icon}
					class={`h-4 w-4 ${props.iconClass ?? ""}`}
				/>
			</span>
			<span class="flex-1 truncate text-left">{props.label}</span>
		</button>
	);
}

function SectionLabel(props: { label: string }) {
	return (
		<div
			data-component="SectionLabel"
			class="px-3 pt-4 pb-2 text-[11px] font-bold tracking-wider text-secondary uppercase opacity-70 select-none"
		>
			{props.label}
		</div>
	);
}

const TREE_ROOTS = [
	{
		id: "root",
		name: "File System (/)",
		type: FileType.FOLDER,
		updatedAt: "",
		parentId: null,
	},
	{
		id: "opt",
		name: "Data Partition",
		type: FileType.FOLDER,
		updatedAt: "",
		parentId: "root",
	},
];

export default function Sidebar(props: SidebarProps) {
	const [filterQuery, setFilterQuery] = createSignal("");

	const handleNav = (id: string) => {
		props.onNavigate(id);
		props.onCloseMobile();
	};

	return (
		<>
			{/* Mobile backdrop */}
			<Show when={props.isOpenMobile}>
				<div
					class="fixed inset-0 z-40 animate-in bg-black/50 backdrop-blur-xs duration-200 fade-in md:hidden"
					onClick={() => props.onCloseMobile()}
				/>
			</Show>

			<aside
				data-component="Sidebar"
				class={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-base-border bg-sidebar shadow-xl transition-transform duration-200 ease-in-out md:static md:shadow-none ${
					props.isOpenMobile
						? "translate-x-0"
						: "-translate-x-full md:translate-x-0"
				}`}
			>
				{/* Mobile header */}
				<div class="flex items-center justify-between border-b border-base-border p-3 md:hidden">
					<span class="text-sm font-semibold text-primary">
						Folders & Storage
					</span>
					<button
						type="button"
						onClick={() => props.onCloseMobile()}
						class="rounded-md p-1 text-secondary hover:bg-item-hover"
						title="Close sidebar"
					>
						<X class="h-5 w-5" />
					</button>
				</div>

				{/* Folder filter */}
				<div class="border-b border-base-border/50 p-3">
					<div class="group relative">
						<Search class="absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-secondary transition-colors group-focus-within:text-accent" />
						<input
							type="text"
							placeholder="Filter folders..."
							value={filterQuery()}
							onInput={(e) => setFilterQuery(e.currentTarget.value)}
							class="w-full rounded-md border border-base-border/50 bg-address py-1.5 pr-8 pl-8 text-xs text-primary transition-all outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20"
						/>
						<Show when={filterQuery()}>
							<button
								type="button"
								onClick={() => setFilterQuery("")}
								class="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-secondary hover:bg-item-hover"
								title="Clear filter"
							>
								<X class="h-3 w-3" />
							</button>
						</Show>
					</div>
				</div>

				<div class="flex-1 custom-scrollbar overflow-y-auto p-2">
					<SectionLabel label="Quick Access" />
					<SidebarItem
						icon={House}
						label="Home"
						active={props.currentPathId === "active_user"}
						onClick={() => handleNav("active_user")}
					/>
					<For each={fileService.pinnedItems()}>
						{(item) => (
							<SidebarItem
								icon={Star}
								iconClass="text-accent/80"
								label={item.name}
								active={props.currentPathId === item.id}
								onClick={() => handleNav(item.id)}
								onContextMenu={(e) => {
									e.preventDefault();
									props.onContextMenu(item.id, e.clientX, e.clientY);
								}}
							/>
						)}
					</For>
					<SidebarItem
						icon={Clock}
						label="Recent"
						active={props.currentPathId === "recent"}
						onClick={() => handleNav("recent")}
					/>
					<SidebarItem
						icon={Trash2}
						label="Trash"
						active={props.currentPathId === "trash"}
						onClick={() => handleNav("trash")}
					/>

					<SectionLabel label="Performance" />
					<SidebarItem
						icon={Activity}
						iconClass="text-emerald-500"
						label="System Health"
						active={props.currentPathId === "system_stats"}
						onClick={() => handleNav("system_stats")}
					/>

					<SectionLabel label="This PC" />
					<For each={TREE_ROOTS}>
						{(root) => (
							<FileTreeItem
								item={root}
								level={0}
								currentPathId={props.currentPathId}
								selectedIds={props.selectedIds}
								pathIds={props.pathIds}
								onNavigate={handleNav}
								onSelect={props.onSelect}
								onContextMenu={props.onContextMenu}
								filterQuery={filterQuery()}
							/>
						)}
					</For>

					<SectionLabel label="Network" />
					<SidebarItem
						icon={Cloud}
						iconClass="text-accent"
						label="VPS - 192.168.1.10"
						active={props.currentPathId === "network_vps"}
						onClick={() => handleNav("network_vps")}
					/>
				</div>

				{/* Storage indicator */}
				<div
					class="cursor-pointer border-t border-base-border bg-sidebar p-4 transition-colors hover:bg-item-hover/50"
					title="VPS Cloud Storage: 22.4 GB used of 50 GB. Click to view performance."
					onClick={() => handleNav("system_stats")}
				>
					<div class="mb-2 flex items-center gap-2">
						<Cloud class="h-4 w-4 text-secondary" />
						<span class="text-xs font-medium text-secondary">
							Cloud Storage
						</span>
					</div>
					<div class="mb-1.5 h-1.5 w-full overflow-hidden rounded-full bg-base-border">
						<div class="h-1.5 w-[45%] rounded-full bg-accent transition-all duration-500" />
					</div>
					<div class="flex justify-between text-[10px] text-secondary">
						<span>22.4 GB used</span>
						<span>50 GB total</span>
					</div>
				</div>
			</aside>
		</>
	);
}
