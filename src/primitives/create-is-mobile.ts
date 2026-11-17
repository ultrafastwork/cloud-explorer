import { createSignal, onCleanup, onMount } from "solid-js";

const MOBILE_QUERY = "(max-width: 767.98px)";

/** `true` below Tailwind's `md` breakpoint. Always `false` during SSR. */
export function createIsMobile() {
	const [isMobile, setIsMobile] = createSignal(false);

	onMount(() => {
		const query = window.matchMedia(MOBILE_QUERY);
		const update = () => setIsMobile(query.matches);
		update();
		query.addEventListener("change", update);
		onCleanup(() => query.removeEventListener("change", update));
	});

	return isMobile;
}
