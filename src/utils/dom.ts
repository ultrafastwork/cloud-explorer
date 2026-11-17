/**
 * `ref` helper: focus (and optionally select) an input once it is attached to the document.
 * Solid calls refs before insertion, so the work is deferred to a microtask.
 */
export const focusOnMount =
	(select = true) =>
	(el: HTMLInputElement | HTMLTextAreaElement) =>
		queueMicrotask(() => {
			el.focus();
			if (select) el.select();
		});

/** Open the native file picker and pass the chosen files to `onFiles`. */
export const pickFiles = (onFiles: (files: FileList) => void) => {
	const input = document.createElement("input");
	input.type = "file";
	input.multiple = true;
	input.onchange = () => {
		if (input.files?.length) onFiles(input.files);
	};
	input.click();
};

/** Download text content as a file. */
export const downloadText = (name: string, content: string) => {
	const url = URL.createObjectURL(
		new Blob([content], { type: "application/octet-stream" }),
	);
	const link = document.createElement("a");
	link.href = url;
	link.download = name;
	document.body.appendChild(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(url);
};
