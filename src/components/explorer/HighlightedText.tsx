import { For, Show } from "solid-js";

const escapeRegExp = (value: string) =>
	value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Renders `text`, wrapping case-insensitive matches of `query` in <mark>. */
export default function HighlightedText(props: {
	text: string;
	query?: string;
}) {
	const parts = () =>
		props.query
			? props.text.split(new RegExp(`(${escapeRegExp(props.query)})`, "gi"))
			: [props.text];

	return (
		<Show when={props.query} fallback={props.text}>
			{(query) => (
				<For each={parts()}>
					{(part) => (
						<Show
							when={part.toLowerCase() === query().toLowerCase()}
							fallback={part}
						>
							<mark class="rounded-xs bg-mark-bg px-0.5 text-mark-text">
								{part}
							</mark>
						</Show>
					)}
				</For>
			)}
		</Show>
	);
}
