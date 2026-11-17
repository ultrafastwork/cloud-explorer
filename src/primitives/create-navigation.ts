import { batch, createSignal } from "solid-js";
import { fileService } from "~/services/file-service";

export function createNavigation(initialPath = "active_user") {
	const [currentPathId, setCurrentPathId] = createSignal(initialPath);
	const [history, setHistory] = createSignal<string[]>([initialPath]);
	const [historyIndex, setHistoryIndex] = createSignal(0);

	const navigate = (id: string) => {
		if (id === currentPathId()) return;
		const next = [...history().slice(0, historyIndex() + 1), id];
		batch(() => {
			setHistory(next);
			setHistoryIndex(next.length - 1);
			setCurrentPathId(id);
		});
	};

	const navigateToPath = async (pathString: string) => {
		const id = await fileService.resolvePath(pathString);
		if (!id) return false;
		navigate(id);
		return true;
	};

	const goTo = (index: number) =>
		batch(() => {
			setHistoryIndex(index);
			setCurrentPathId(history()[index]);
		});

	const goBack = () => {
		if (historyIndex() > 0) goTo(historyIndex() - 1);
	};

	const goForward = () => {
		if (historyIndex() < history().length - 1) goTo(historyIndex() + 1);
	};

	const goUp = async () => {
		const current = currentPathId();
		if (current === "root") return;
		const item = await fileService.getItem(current);
		navigate(item?.parentId || "root");
	};

	return {
		currentPathId,
		canGoBack: () => historyIndex() > 0,
		canGoForward: () => historyIndex() < history().length - 1,
		navigate,
		navigateToPath,
		goBack,
		goForward,
		goUp,
	};
}
