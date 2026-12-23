import { createSignal, type Accessor } from "solid-js";
import type { FileSystemItem } from "~/types/explorer";

interface ContextMenuState {
	isOpen: boolean;
	x: number;
	y: number;
	item: FileSystemItem | null;
}

export function createExplorerContextMenu(items: Accessor<FileSystemItem[]>) {
	const [contextMenu, setContextMenu] = createSignal<ContextMenuState>({
		isOpen: false,
		x: 0,
		y: 0,
		item: null,
	});

	const openContextMenu = (id: string | null, x: number, y: number) => {
		const item = id ? (items().find((i) => i.id === id) ?? null) : null;
		setContextMenu({ isOpen: true, x, y, item });
	};

	const closeContextMenu = () =>
		setContextMenu((menu) => ({ ...menu, isOpen: false }));

	return { contextMenu, openContextMenu, closeContextMenu };
}
