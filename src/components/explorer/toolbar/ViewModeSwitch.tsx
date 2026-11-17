import type { LucideIcon } from "lucide-solid";
import { AlignJustify, LayoutGrid, List } from "lucide-solid";
import { For } from "solid-js";
import { Dynamic } from "solid-js/web";
import type { ViewMode } from "~/types/explorer";

export const VIEW_MODES: { mode: ViewMode; label: string; icon: LucideIcon }[] =
	[
		{ mode: "grid", label: "Grid", icon: LayoutGrid },
		{ mode: "list", label: "List", icon: List },
		{ mode: "details", label: "Details", icon: AlignJustify },
	];

interface ViewModeSwitchProps {
	viewMode: ViewMode;
	onViewModeChange: (mode: ViewMode) => void;
}

export default function ViewModeSwitch(props: ViewModeSwitchProps) {
	return (
		<div
			data-component="ViewModeSwitch"
			class="flex items-center gap-0.5 rounded-lg border border-base-border/60 bg-address p-0.5"
		>
			<For each={VIEW_MODES}>
				{({ mode, label, icon }) => (
					<button
						type="button"
						onClick={() => props.onViewModeChange(mode)}
						class={`flex items-center justify-center rounded-md p-1.5 transition-all ${
							props.viewMode === mode
								? "bg-main font-semibold text-accent shadow-xs"
								: "text-secondary hover:bg-item-hover hover:text-primary"
						}`}
						title={`${label} view`}
					>
						<Dynamic component={icon} class="h-4 w-4" />
					</button>
				)}
			</For>
		</div>
	);
}
