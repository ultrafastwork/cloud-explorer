import { Calendar, Folder, HardDrive, Link, Lock } from "@lucide/solid";
import {
	createMemo,
	dynamicComponent,
	Loading,
	Match,
	Show,
	Switch,
} from "solid-js";
import { fileService } from "~/services/file-service";
import { FileType, type FileSystemItem } from "~/types/explorer";
import { formatDateLong, formatSize } from "~/utils/format";
import { fileIconFor } from "../FileIcon";
import PermissionsEditor from "./PermissionsEditor";
import PropertyRow from "./PropertyRow";

interface PreviewContentProps {
	item: FileSystemItem | null;
	selectedCount: number;
	onItemChanged: () => void;
}

const THUMBNAIL_MAX_BYTES = 20 * 1024 * 1024;
const SNIPPET_MAX_BYTES = 256 * 1024;

const isTrashItem = (item: FileSystemItem) => item.id.startsWith("trash:");

const showsThumbnail = (item: FileSystemItem) =>
	item.type === FileType.IMAGE &&
	!isTrashItem(item) &&
	(item.size ?? 0) <= THUMBNAIL_MAX_BYTES;

const locationLabel = (item: FileSystemItem) =>
	isTrashItem(item)
		? `Trash (from ${item.originalParentId ?? "/"})`
		: (item.parentId ?? "/");

/** First lines of a small text file, loaded on demand. */
function TextSnippet(props: { item: FileSystemItem }) {
	// A preview that can't be read is simply not shown.
	const snippet = createMemo(() =>
		fileService.readTextFile(props.item.id).then(
			({ content }) => content?.slice(0, 1000) ?? null,
			() => null,
		),
	);
	return (
		<Loading>
			<Show when={snippet()}>
				{(text) => (
					<div class="space-y-2">
						<span class="text-xs font-semibold text-secondary uppercase">
							Preview
						</span>
						<div class="line-clamp-6 rounded-md border border-base-border bg-address p-2.5 font-mono text-xs break-all whitespace-pre-wrap text-secondary select-text">
							{text()}
						</div>
					</div>
				)}
			</Show>
		</Loading>
	);
}

/** Large type icon shown when there is no thumbnail. */
function LargeIcon(props: { type: FileType }) {
	const Icon = dynamicComponent(() => fileIconFor(props.type).icon);
	return (
		<Icon
			class={`h-14 w-14 sm:h-16 sm:w-16 ${
				props.type === FileType.TEXT
					? "text-accent"
					: fileIconFor(props.type).color
			}`}
		/>
	);
}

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
			<Match when={props.selectedCount === 1 && props.item} keyed>
				{(item) => (
					<div
						data-component="PreviewContent"
						class="animate-in space-y-6 duration-300 fade-in"
					>
						<div class="flex flex-col items-center gap-3">
							<div class="flex h-28 w-28 items-center justify-center overflow-hidden rounded-lg border border-base-border bg-sidebar shadow-xs sm:h-32 sm:w-32">
								<Show
									when={showsThumbnail(item)}
									fallback={<LargeIcon type={item.type} />}
								>
									<img
										src={fileService.fileUrl(item.id)}
										alt={item.name}
										loading="lazy"
										class="h-full w-full object-cover"
									/>
								</Show>
							</div>
							<div class="w-full min-w-0 px-2 text-center">
								<h3 class="text-sm font-semibold wrap-anywhere text-primary select-text sm:text-base">
									{item.name}
								</h3>
								<p class="mt-0.5 text-xs text-secondary uppercase">
									{item.type}
								</p>
							</div>
						</div>

						<div class="h-px w-full bg-base-border" />

						<div class="space-y-3.5">
							<Show when={item.type !== FileType.FOLDER}>
								<PropertyRow icon={<HardDrive class="h-4 w-4" />} label="Size">
									<span class="font-mono tabular-nums">
										{formatSize(item.size)}
									</span>
								</PropertyRow>
							</Show>
							<PropertyRow
								icon={<Calendar class="h-4 w-4" />}
								label={isTrashItem(item) ? "Date Deleted" : "Date Modified"}
							>
								<span class="font-mono tabular-nums">
									{formatDateLong(item.updatedAt)}
								</span>
							</PropertyRow>
							<PropertyRow icon={<Folder class="h-4 w-4" />} label="Location">
								<span title={locationLabel(item)}>{locationLabel(item)}</span>
							</PropertyRow>
							<Show when={item.isSymlink}>
								<PropertyRow icon={<Link class="h-4 w-4" />} label="Type">
									Symbolic link
								</PropertyRow>
							</Show>
							<Show when={!isTrashItem(item) && item.mode}>
								<PropertyRow
									icon={<Lock class="h-4 w-4" />}
									label="Permissions"
								>
									<PermissionsEditor
										item={item}
										onChanged={props.onItemChanged}
									/>
								</PropertyRow>
							</Show>
						</div>

						<Show
							when={
								(item.type === FileType.TEXT || item.type === FileType.CODE) &&
								!isTrashItem(item) &&
								(item.size ?? 0) > 0 &&
								(item.size ?? 0) <= SNIPPET_MAX_BYTES
							}
						>
							<TextSnippet item={item} />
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
