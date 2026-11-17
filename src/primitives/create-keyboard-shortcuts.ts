import { onCleanup, onMount } from "solid-js";
import type { FileSystemItem, ViewMode } from "~/types/explorer";
import type { SelectFn } from "./create-selection";

interface KeyboardShortcutsOptions {
	items: () => FileSystemItem[];
	viewMode: () => ViewMode;
	selectedIds: () => string[];
	lastFocusedId: () => string | null;
	isAtTrash: () => boolean;
	select: SelectFn;
	onCopy: (ids: string[]) => void;
	onCut: (ids: string[]) => void;
	onPaste: () => void;
	onDelete: () => void;
	onRename: (id: string) => void;
	onOpen: (item: FileSystemItem) => void;
}

/** Grid column count per Tailwind breakpoint (mirrors FileList's grid classes). */
const gridColumns = () => {
	const width = window.innerWidth;
	if (width >= 1280) return 8;
	if (width >= 1024) return 6;
	if (width >= 768) return 5;
	if (width >= 640) return 4;
	return 3;
};

const NAV_KEYS = [
	"ArrowUp",
	"ArrowDown",
	"ArrowLeft",
	"ArrowRight",
	"Home",
	"End",
];

export function createKeyboardShortcuts(options: KeyboardShortcutsOptions) {
	const handleKeyDown = (e: KeyboardEvent) => {
		const target = e.target as HTMLElement;
		if (
			target.tagName === "INPUT" ||
			target.tagName === "TEXTAREA" ||
			target.isContentEditable
		)
			return;

		const items = options.items();
		const selectedIds = options.selectedIds();
		const cmdCtrl = e.metaKey || e.ctrlKey;
		const key = e.key.toLowerCase();

		if (cmdCtrl && key === "a") {
			if (items.length > 0) {
				e.preventDefault();
				options.select(
					items.map((i) => i.id),
					"set",
				);
			}
			return;
		}

		if (cmdCtrl && key === "c") {
			if (selectedIds.length > 0) {
				e.preventDefault();
				options.onCopy(selectedIds);
			}
			return;
		}

		if (cmdCtrl && key === "x") {
			if (selectedIds.length > 0) {
				e.preventDefault();
				options.onCut(selectedIds);
			}
			return;
		}

		if (cmdCtrl && key === "v") {
			e.preventDefault();
			options.onPaste();
			return;
		}

		if (e.key === "Delete") {
			if (selectedIds.length > 0) {
				e.preventDefault();
				options.onDelete();
			}
			return;
		}

		if (e.key === "F2") {
			if (!options.isAtTrash() && selectedIds.length === 1) {
				e.preventDefault();
				options.onRename(selectedIds[0]);
			}
			return;
		}

		if (e.key === "Enter") {
			if (selectedIds.length === 1) {
				const item = items.find((i) => i.id === selectedIds[0]);
				if (item) {
					e.preventDefault();
					options.onOpen(item);
				}
			}
			return;
		}

		if (!NAV_KEYS.includes(e.key) || items.length === 0) return;
		e.preventDefault();

		const cols = options.viewMode() === "grid" ? gridColumns() : 1;
		const lastFocusedId = options.lastFocusedId();
		const currentIndex = lastFocusedId
			? items.findIndex((i) => i.id === lastFocusedId)
			: e.key === "ArrowUp" || e.key === "End"
				? items.length
				: -1;

		let nextIndex = -1;
		switch (e.key) {
			case "ArrowDown":
				nextIndex = currentIndex + cols;
				if (nextIndex >= items.length && currentIndex < items.length - 1)
					nextIndex = items.length - 1;
				break;
			case "ArrowUp":
				nextIndex = currentIndex - cols;
				if (nextIndex < 0 && currentIndex > 0) nextIndex = 0;
				break;
			case "ArrowRight":
				nextIndex = currentIndex + 1;
				break;
			case "ArrowLeft":
				nextIndex = currentIndex - 1;
				break;
			case "Home":
				nextIndex = 0;
				break;
			case "End":
				nextIndex = items.length - 1;
				break;
		}

		if (nextIndex >= 0 && nextIndex < items.length) {
			options.select(items[nextIndex].id, e.shiftKey ? "range" : "set");
		} else if (currentIndex === -1) {
			options.select(items[0].id, "set");
		}
	};

	onMount(() => {
		window.addEventListener("keydown", handleKeyDown);
		onCleanup(() => window.removeEventListener("keydown", handleKeyDown));
	});
}
