import { createSignal, onCleanup, onMount } from "solid-js";
import { getSystemStats } from "~/server/system";
import type { SystemStats } from "~/types/explorer";

const POLL_INTERVAL_MS = 4000;

const PLACEHOLDER: SystemStats = {
	cpu: 0,
	ram: 0,
	uptime: "Loading...",
	os: "Loading...",
	storage: { used: 0, total: 0 },
	backend: "SolidStart 2 (Nitro)",
};

/** Live host stats, polled only while the calling component is mounted. */
export function createSystemStats() {
	const [stats, setStats] = createSignal<SystemStats>(PLACEHOLDER);

	onMount(() => {
		let active = true;
		const refresh = async () => {
			try {
				const next = await getSystemStats();
				if (active) setStats(next);
			} catch {
				// Keep the last snapshot if the server is temporarily unreachable.
			}
		};

		void refresh();
		const intervalId = setInterval(refresh, POLL_INTERVAL_MS);
		onCleanup(() => {
			active = false;
			clearInterval(intervalId);
		});
	});

	return stats;
}
