import { createSignal } from "solid-js";

// Theme state: `data-theme` on <html> overrides prefers-color-scheme (see app.css).
// entry-server applies the saved mode before first paint; `initTheme` syncs the signals on mount.

export type ThemeMode = "light" | "dark" | "auto";

export const THEME_STORAGE_KEY = "cloud_explorer_theme";

const [mode, setMode] = createSignal<ThemeMode>("auto");
const [systemDark, setSystemDark] = createSignal(false);

export const themeMode = mode;
export const isDark = () =>
	mode() === "dark" || (mode() === "auto" && systemDark());

let initialized = false;

export function initTheme() {
	if (initialized || typeof window === "undefined") return;
	initialized = true;

	let saved: string | null = null;
	try {
		saved = localStorage.getItem(THEME_STORAGE_KEY);
	} catch {
		// Storage unavailable (private mode, blocked site data).
	}
	setMode(saved === "light" || saved === "dark" ? saved : "auto");

	const query = window.matchMedia("(prefers-color-scheme: dark)");
	setSystemDark(query.matches);
	query.addEventListener("change", (e) => setSystemDark(e.matches));
}

export function setThemeMode(next: ThemeMode) {
	setMode(next);
	try {
		localStorage.setItem(THEME_STORAGE_KEY, next);
	} catch {
		// Ignore: the choice still applies for this session.
	}
	const root = document.documentElement;
	if (next === "auto") root.removeAttribute("data-theme");
	else root.setAttribute("data-theme", next);
}

export const toggleTheme = () => setThemeMode(isDark() ? "light" : "dark");
