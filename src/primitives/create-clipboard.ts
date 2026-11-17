import { createSignal } from "solid-js";
import { fileService } from "~/services/file-service";
import { notifyError } from "~/services/notify";
import type { ClipboardOperation } from "~/types/explorer";

export type ClipboardState = {
	itemIds: string[];
	operation: ClipboardOperation;
};

export function createClipboard(onRefresh: () => void) {
	const [clipboard, setClipboard] = createSignal<ClipboardState | null>(null);

	const copy = (ids: string[]) => {
		if (ids.length > 0) setClipboard({ itemIds: [...ids], operation: "copy" });
	};

	const cut = (ids: string[]) => {
		if (ids.length > 0) setClipboard({ itemIds: [...ids], operation: "move" });
	};

	const paste = async (targetParentId: string) => {
		const current = clipboard();
		if (!current || current.itemIds.length === 0) return;

		try {
			await fileService.pasteItems(
				current.itemIds,
				targetParentId,
				current.operation,
			);
			if (current.operation === "move") setClipboard(null);
		} catch (error) {
			// Some items may have been pasted: still refresh.
			notifyError(error, "Paste failed.");
		}
		onRefresh();
	};

	return { clipboard, copy, cut, paste, setClipboard };
}
