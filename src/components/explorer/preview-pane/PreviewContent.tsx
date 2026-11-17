import { Calendar, Folder, HardDrive } from "lucide-solid";
import { Match, Show, Switch } from "solid-js";
import { Dynamic } from "solid-js/web";
import { FileType, type FileSystemItem } from "~/types/explorer";
import { formatDateLong, formatSize } from "~/utils/format";
import { fileIconFor } from "../FileIcon";
import PropertyRow from "./PropertyRow";

interface PreviewContentProps {
	item: FileSystemItem | null;
	selectedCount: number;
}

const isInlineImage = (item: FileSystemItem) =>
	item.type === FileType.IMAGE &&
	!!item.content &&
	(item.content.startsWith("data:") || item.content.startsWith("http"));

const locationLabel = (parentId: string | null) => {
	if (!parentId || parentId === "root") return "/";
	if (parentId === "active_user") return "~/clouduser";
	return parentId;
};

export default function PreviewContent(props: PreviewContentProps) {
	return (
		<Switch>
			<Match when={props.selectedCount > 1}>
				<div
					data-component="PreviewContent"
					class="flex h-48 flex-col items-center justify-center text-secondary"
				>
					<div class="relative h-12 w-12">
						<div class="absolute top-0 left-0 z-0 h-10 w-8 -rotate-6 rounded border border-accent bg-item-selected" />
						<div class="absolute top-1 left-2 z-10 h-10 w-8 rotate-3 rounded border border-accent bg-item-selected" />
					</div>
					<span class="mt-3 font-medium text-primary">
						{props.selectedCount} items selected
					</span>
					<span class="text-xs">Select a single item to view details</span>
				</div>
			</Match>
			<Match when={props.selectedCount === 1 && props.item}>
				{(item) => (
					<div
						data-component="PreviewContent"
						class="animate-in space-y-6 duration-300 fade-in"
					>
						<div class="flex flex-col items-center gap-3">
							<div class="flex h-28 w-28 items-center justify-center overflow-hidden rounded-lg border border-base-border bg-sidebar shadow-xs sm:h-32 sm:w-32">
								<Show
									when={isInlineImage(item())}
									fallback={
										<Dynamic
											component={fileIconFor(item().type).icon}
											class={`h-14 w-14 sm:h-16 sm:w-16 ${
												item().type === FileType.TEXT
													? "text-accent"
													: fileIconFor(item().type).color
											}`}
										/>
									}
								>
									<img
										src={item().content}
										alt={item().name}
										class="h-full w-full object-cover"
									/>
								</Show>
							</div>
							<div class="px-2 text-center">
								<h3 class="text-sm font-semibold break-words text-primary sm:text-base">
									{item().name}
								</h3>
								<p class="mt-0.5 text-xs text-secondary uppercase">
									{item().type}
								</p>
							</div>
						</div>

						<div class="h-px w-full bg-base-border" />

						<div class="space-y-3.5">
							<PropertyRow icon={<HardDrive class="h-4 w-4" />} label="Size">
								<span class="font-mono tabular-nums">
									{formatSize(item().size)}
								</span>
							</PropertyRow>
							<PropertyRow
								icon={<Calendar class="h-4 w-4" />}
								label="Date Modified"
							>
								<span class="font-mono tabular-nums">
									{formatDateLong(item().updatedAt)}
								</span>
							</PropertyRow>
							<PropertyRow icon={<Folder class="h-4 w-4" />} label="Location">
								{locationLabel(item().parentId)}
							</PropertyRow>
						</div>

						<Show
							when={
								(item().type === FileType.TEXT ||
									item().type === FileType.CODE) &&
								item().content
							}
						>
							<div class="space-y-2">
								<span class="text-xs font-semibold text-secondary uppercase">
									Preview
								</span>
								<div class="line-clamp-6 rounded-md border border-base-border bg-address p-2.5 font-mono text-xs break-all text-secondary select-text">
									{item().content}
								</div>
							</div>
						</Show>
					</div>
				)}
			</Match>
			<Match when={true}>
				<div
					data-component="PreviewContent"
					class="flex h-48 flex-col items-center justify-center text-secondary"
				>
					<div class="flex h-16 w-16 items-center justify-center rounded-full bg-item-hover">
						<div class="mb-1 h-2 w-2 rounded-full bg-secondary" />
					</div>
					<span class="mt-2 text-sm">Select an item to see details</span>
				</div>
			</Match>
		</Switch>
	);
}
