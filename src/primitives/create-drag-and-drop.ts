import { batch, onCleanup, type Accessor } from "solid-js";
import { createStore } from "solid-js/store";
import { isServer } from "solid-js/web";
import { FileType, type FileSystemItem } from "~/types/explorer";

interface DragState {
	isDragging: boolean;
	sourceIds: string[];
	cursorPos: { x: number; y: number };
	dropTargetId: string | null;
}

const IDLE: DragState = {
	isDragging: false,
	sourceIds: [],
	cursorPos: { x: 0, y: 0 },
	dropTargetId: null,
};

/** Internal (mouse) drag of items onto folders. */
export function createDragAndDrop(
	items: Accessor<FileSystemItem[]>,
	selectedIds: Accessor<string[]>,
	onSelect: (id: string, mode: "set") => void,
	onMove: (sourceIds: string[], targetId: string) => void,
) {
	const [dragState, setDragState] = createStore<DragState>({ ...IDLE });
	let sourceIds: string[] = [];
	let dropTargetId: string | null = null;

	const move = (e: PointerEvent | TouchEvent) => {
		let x = 0;
		let y = 0;
		if (window.TouchEvent && e instanceof TouchEvent) {
			x = e.touches[0].clientX;
			y = e.touches[0].clientY;
		} else if (e instanceof PointerEvent) {
			x = e.clientX;
			y = e.clientY;
		}

		const targetId =
			document
				.elementsFromPoint(x, y)
				.find((el) => el.hasAttribute("data-item-id"))
				?.getAttribute("data-item-id") ?? null;
		const targetItem = targetId ? items().find((i) => i.id === targetId) : null;
		const validDrop =
			targetItem?.type === FileType.FOLDER &&
			!sourceIds.includes(targetItem.id);
		dropTargetId = validDrop ? targetId : null;

		batch(() => {
			setDragState("cursorPos", { x, y });
			setDragState("dropTargetId", dropTargetId);
		});
	};

	const detach = () => {
		window.removeEventListener("pointermove", move);
		window.removeEventListener("pointerup", end);
		window.removeEventListener("touchmove", move);
		window.removeEventListener("touchend", end);
	};

	function end() {
		detach();
		if (dropTargetId && sourceIds.length > 0) onMove(sourceIds, dropTargetId);
		dropTargetId = null;
		sourceIds = [];
		setDragState({ ...IDLE, cursorPos: { x: 0, y: 0 } });
	}

	const handleDragStart = (
		id: string,
		startPoint: { x: number; y: number },
	) => {
		const selected = selectedIds();
		const ids = selected.includes(id) ? [...selected] : [id];
		if (!selected.includes(id)) onSelect(id, "set");
		sourceIds = ids;
		dropTargetId = null;
		setDragState({
			isDragging: true,
			sourceIds: ids,
			cursorPos: startPoint,
			dropTargetId: null,
		});

		detach();
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", end);
		window.addEventListener("touchmove", move, { passive: false });
		window.addEventListener("touchend", end);
	};

	// Cleanups also run during SSR, where there is no window.
	if (!isServer) onCleanup(detach);

	return { dragState, handleDragStart };
}
