import { Moon, Sun } from "@lucide/solid";
import { Show } from "solid-js";
import { isDark, toggleTheme } from "~/services/theme";
import ToolbarButton from "./ToolbarButton";

export default function ThemeToggle(props: { compact?: boolean }) {
	const title = () => `Switch to ${isDark() ? "Light" : "Dark"} mode`;

	return (
		<Show
			when={props.compact}
			fallback={
				<div data-component="ThemeToggle">
					<ToolbarButton
						icon={isDark() ? Sun : Moon}
						iconClass={isDark() ? "text-amber-400" : "text-indigo-400"}
						onClick={toggleTheme}
						title={title()}
					/>
				</div>
			}
		>
			<button
				type="button"
				data-component="ThemeToggle"
				onClick={toggleTheme}
				class="flex items-center gap-2 rounded-lg border border-base-border bg-toolbar px-3 py-2 text-xs font-medium text-primary transition-colors hover:bg-item-hover"
				title={title()}
			>
				<Show
					when={isDark()}
					fallback={<Moon class="h-4 w-4 text-indigo-400" />}
				>
					<Sun class="h-4 w-4 text-amber-400" />
				</Show>
				<span>{isDark() ? "Switch to Light" : "Switch to Dark"}</span>
			</button>
		</Show>
	);
}
