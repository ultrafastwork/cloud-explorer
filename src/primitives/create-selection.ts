import { batch, createSignal, type Accessor } from "solid-js";
import type { FileSystemItem, SelectMode } from "~/types/explorer";

export type SelectFn = (input: string | string[], mode?: SelectMode) => void;

export function createSelection(items: Accessor<FileSystemItem[]>) {
	const [selectedIds, setSelectedIds] = createSignal<string[]>([]);
	const [lastFocusedId, setLastFocusedId] = createSignal<string | null>(null);
	let anchorId: string | null = null;

	const setSingle = (id: string | null) => {
		setSelectedIds(id ? [id] : []);
		anchorId = id;
		setLastFocusedId(id);
	};

	const select: SelectFn = (input, mode = "set") =>
		batch(() => {
			// Array input (box selection).
			if (Array.isArray(input)) {
				const last = input.at(-1) ?? null;
				setSelectedIds(input);
				setLastFocusedId(last);
				anchorId = last;
				return;
			}

			const id = input;
			if (!id || mode === "set") return setSingle(id || null);

			if (mode === "toggle") {
				setSelectedIds((prev) =>
					prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
				);
				anchorId = id;
				setLastFocusedId(id);
				return;
			}

			// mode === "range"
			const list = items();
			const startIndex = list.findIndex((i) => i.id === (anchorId || id));
			const endIndex = list.findIndex((i) => i.id === id);
			if (startIndex === -1 || endIndex === -1) return setSingle(id);

			const min = Math.min(startIndex, endIndex);
			const max = Math.max(startIndex, endIndex);
			setSelectedIds(list.slice(min, max + 1).map((i) => i.id));
			setLastFocusedId(id);
		});

	return {
		selectedIds,
		setSelectedIds,
		lastFocusedId,
		setLastFocusedId,
		select,
	};
}
