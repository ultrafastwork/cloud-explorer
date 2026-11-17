import { createSignal } from "solid-js";
import { SESSION_EXPIRED_MESSAGE } from "~/types/explorer";

// App-wide toast notifications.

export interface Toast {
	id: number;
	message: string;
	kind: "error" | "info";
}

const [toasts, setToasts] = createSignal<Toast[]>([]);
let nextId = 1;

export { toasts };

export const dismissToast = (id: number) =>
	setToasts((list) => list.filter((t) => t.id !== id));

export function notify(message: string, kind: Toast["kind"] = "info") {
	const id = nextId++;
	setToasts((list) => [...list.slice(-3), { id, message, kind }]);
	setTimeout(() => dismissToast(id), kind === "error" ? 7000 : 3500);
}

/** Show a failed operation; an expired session sends the user to the login page. */
export function notifyError(
	error: unknown,
	fallback = "Something went wrong.",
) {
	const message =
		error instanceof Error && error.message ? error.message : fallback;
	if (message === SESSION_EXPIRED_MESSAGE) {
		window.location.replace("/login");
		return;
	}
	console.error(error);
	notify(message, "error");
}
