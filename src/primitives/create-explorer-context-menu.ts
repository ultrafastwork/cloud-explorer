import { type Accessor } from "solid-js";
import { createStore } from "solid-js/store";
import type { FileSystemItem } from "~/types/explorer";

interface ContextMenuState {
	isOpen: boolean;
	x: number;
	y: number;
	item: FileSystemItem | null;
}

export function createExplorerContextMenu(items: Accessor<FileSystemItem[]>) {
	const [contextMenu, setContextMenu] = createStore<ContextMenuState>({
		isOpen: false,
		x: 0,
		y: 0,
		item: null,
	});

	const openContextMenu = (id: string | null, x: number, y: number) => {
		const item = id ? (items().find((i) => i.id === id) ?? null) : null;
		setContextMenu({ isOpen: true, x, y, item });
	};

	const closeContextMenu = () => setContextMenu("isOpen", false);

	return { contextMenu, openContextMenu, closeContextMenu };
}
