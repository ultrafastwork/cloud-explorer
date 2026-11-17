import {
	Code,
	FileText,
	Image as ImageIcon,
	Save,
	SquarePen,
	X,
} from "lucide-solid";
import { createSignal, Match, Show, Switch } from "solid-js";
import { fileService } from "~/services/file-service";
import { FileType, type FileSystemItem } from "~/types/explorer";
import { downloadText, focusOnMount } from "~/utils/dom";
import { formatDate } from "~/utils/format";

interface FilePreviewModalProps {
	item: FileSystemItem | null;
	onClose: (refresh?: boolean) => void;
}

const SECONDARY_BUTTON =
	"bg-item-hover hover:bg-base-border text-primary min-h-[36px] rounded-md px-3.5 py-2 font-medium transition-colors";
const PRIMARY_BUTTON =
	"bg-accent hover:bg-accent-hover text-accent-text min-h-[36px] rounded-md px-3.5 py-2 font-medium shadow-xs transition-colors";

function FilePreviewModalContent(props: {
	item: FileSystemItem;
	onClose: (refresh?: boolean) => void;
}) {
	// `props.item` is fixed for this instance: the parent re-creates it per item (keyed <Show>).
	const [isEditing, setIsEditing] = createSignal(false);
	const [editContent, setEditContent] = createSignal(props.item.content || "");
	const [isSaving, setIsSaving] = createSignal(false);
	const [saveError, setSaveError] = createSignal<string | null>(null);

	const isEditable = () =>
		props.item.type === FileType.TEXT || props.item.type === FileType.CODE;
	const hasInlineImage = () =>
		!!props.item.content &&
		(props.item.content.startsWith("data:") ||
			props.item.content.startsWith("http"));

	const handleSave = async () => {
		setIsSaving(true);
		setSaveError(null);
		try {
			await fileService.updateContent(props.item.id, editContent());
			setIsEditing(false);
			props.onClose(true);
		} catch {
			setSaveError("Failed to save changes.");
		} finally {
			setIsSaving(false);
		}
	};

	const handleDownload = () =>
		downloadText(
			props.item.name,
			props.item.content ||
				`[Content of ${props.item.name}]\nSize: ${props.item.size || 0} bytes\nModified: ${props.item.updatedAt}`,
		);

	return (
		<div
			data-component="FilePreviewModalContent"
			class="flex max-h-[92vh] w-full max-w-4xl animate-in flex-col overflow-hidden rounded-xl border border-base-border bg-main shadow-2xl duration-200 fade-in zoom-in-95"
			role="dialog"
			aria-modal="true"
			aria-label={props.item.name}
		>
			{/* Header */}
			<div class="flex items-center justify-between border-b border-base-border bg-sidebar px-3 py-2.5 sm:px-4 sm:py-3">
				<div class="flex items-center gap-2 overflow-hidden">
					<Switch fallback={<FileText class="h-5 w-5 shrink-0 text-accent" />}>
						<Match when={props.item.type === FileType.IMAGE}>
							<ImageIcon class="h-5 w-5 shrink-0 text-purple-600" />
						</Match>
						<Match when={props.item.type === FileType.CODE}>
							<Code class="h-5 w-5 shrink-0 text-green-600" />
						</Match>
					</Switch>
					<span class="truncate text-sm font-semibold text-primary sm:text-base">
						{props.item.name}
					</span>
					<Show when={isEditing()}>
						<span class="ml-1 shrink-0 rounded-sm bg-badge-warn-bg px-2 py-0.5 text-xs font-semibold text-badge-warn-text">
							Editing
						</span>
					</Show>
					<Show when={saveError()}>
						<span class="ml-2 text-xs font-medium text-red-500">
							{saveError()}
						</span>
					</Show>
				</div>
				<div class="flex items-center gap-1.5 sm:gap-2">
					<Show when={isEditable() && !isEditing()}>
						<button
							type="button"
							onClick={() => setIsEditing(true)}
							class="flex min-h-[36px] items-center gap-1 rounded-md border border-base-border bg-main px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-item-hover sm:px-3"
						>
							<SquarePen class="h-3.5 w-3.5" /> Edit
						</button>
					</Show>
					<button
						type="button"
						onClick={() => props.onClose()}
						class="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full p-1 text-secondary transition-colors hover:bg-item-hover hover:text-primary"
						title="Close"
					>
						<X class="h-5 w-5" />
					</button>
				</div>
			</div>

			{/* Content */}
			<div class="relative flex min-h-[300px] flex-1 items-stretch justify-center overflow-auto bg-app p-0 sm:min-h-[400px]">
				<Switch
					fallback={
						<div class="flex w-full flex-col items-center justify-center p-8 text-center text-secondary">
							<p class="mb-2 text-sm">
								Preview not available for this file type.
							</p>
							<span class="rounded-md bg-item-hover px-2.5 py-1 text-xs uppercase">
								{props.item.type}
							</span>
						</div>
					}
				>
					<Match when={props.item.type === FileType.IMAGE}>
						<div class="flex w-full flex-col items-center justify-center p-6 text-center">
							<Show
								when={hasInlineImage()}
								fallback={
									<div class="flex w-full max-w-sm flex-col items-center justify-center rounded-xl border border-base-border bg-main p-8 shadow-xs">
										<div class="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-purple-500/10 text-purple-500">
											<ImageIcon class="h-10 w-10" />
										</div>
										<h4 class="mb-1 text-sm font-semibold text-primary">
											{props.item.name}
										</h4>
										<p class="mb-4 text-xs text-secondary">
											Image Asset (Vector / Binary)
										</p>
										<button
											type="button"
											onClick={handleDownload}
											class="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-text shadow-xs transition-all hover:bg-accent-hover"
										>
											Download Image File
										</button>
									</div>
								}
							>
								<img
									src={props.item.content}
									alt={props.item.name}
									class="max-h-[70vh] max-w-full rounded-md object-contain shadow-md"
								/>
							</Show>
						</div>
					</Match>
					<Match when={isEditable()}>
						<div class="flex w-full flex-col">
							<Show
								when={isEditing()}
								fallback={
									<div class="w-full overflow-auto bg-main p-4 font-mono text-xs whitespace-pre-wrap text-primary select-text sm:p-6 sm:text-sm">
										{props.item.content || "No content available for preview."}
									</div>
								}
							>
								<textarea
									ref={focusOnMount(false)}
									class="flex-1 resize-none border-none bg-main p-4 font-mono text-xs text-primary outline-none focus:ring-0 sm:p-6 sm:text-sm"
									value={editContent()}
									onInput={(e) => setEditContent(e.currentTarget.value)}
									spellcheck={false}
								/>
							</Show>
						</div>
					</Match>
				</Switch>
			</div>

			{/* Footer */}
			<div class="flex items-center justify-between border-t border-base-border bg-main p-2.5 text-xs sm:p-3">
				<div class="mr-2 truncate font-mono text-secondary tabular-nums">
					Modified: {formatDate(props.item.updatedAt)}
				</div>
				<div class="flex shrink-0 gap-2">
					<Show
						when={isEditing()}
						fallback={
							<>
								<button
									type="button"
									onClick={() => props.onClose()}
									class={SECONDARY_BUTTON}
								>
									Close
								</button>
								<button
									type="button"
									class={PRIMARY_BUTTON}
									onClick={handleDownload}
								>
									Download
								</button>
							</>
						}
					>
						<button
							type="button"
							onClick={() => setIsEditing(false)}
							class={SECONDARY_BUTTON}
						>
							Cancel
						</button>
						<button
							type="button"
							onClick={handleSave}
							disabled={isSaving()}
							class={`${PRIMARY_BUTTON} flex items-center gap-1.5 disabled:opacity-50`}
						>
							<Show when={!isSaving()} fallback="Saving...">
								<Save class="h-3.5 w-3.5" /> Save Changes
							</Show>
						</button>
					</Show>
				</div>
			</div>
		</div>
	);
}

export default function FilePreviewModal(props: FilePreviewModalProps) {
	return (
		<Show when={props.item} keyed>
			{(item) => (
				<div
					data-component="FilePreviewModal"
					class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-xs sm:p-4"
				>
					<FilePreviewModalContent item={item} onClose={props.onClose} />
				</div>
			)}
		</Show>
	);
}
