import { createSignal } from "solid-js";
import { focusOnMount } from "~/utils/dom";

interface RenameInputProps {
	initialValue: string;
	onCommit: (value: string) => void;
	onCancel: () => void;
	class?: string;
}

export default function RenameInput(props: RenameInputProps) {
	const [value, setValue] = createSignal(props.initialValue);
	// Enter/Escape unmount the input, which fires blur — commit only once.
	let done = false;

	const finish = (commit: boolean) => {
		if (done) return;
		done = true;
		if (commit) props.onCommit(value());
		else props.onCancel();
	};

	return (
		<input
			data-component="RenameInput"
			ref={focusOnMount()}
			type="text"
			value={value()}
			onInput={(e) => setValue(e.currentTarget.value)}
			onKeyDown={(e) => {
				e.stopPropagation();
				if (e.key === "Enter") finish(true);
				else if (e.key === "Escape") finish(false);
			}}
			onBlur={() => finish(true)}
			onClick={(e) => e.stopPropagation()}
			onDblClick={(e) => e.stopPropagation()}
			onPointerDown={(e) => e.stopPropagation()}
			class={`rounded border border-accent bg-main px-1.5 py-0.5 text-xs text-primary shadow-xs outline-none ${props.class ?? ""}`}
		/>
	);
}
