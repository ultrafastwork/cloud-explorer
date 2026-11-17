import { Show, splitProps } from "solid-js";
import FileList, { type FileListProps } from "./file-list/FileList";
import SystemDashboard from "./SystemDashboard";

type MainContentProps = FileListProps & { isAtSystem: boolean };

export default function MainContent(props: MainContentProps) {
	const [local, listProps] = splitProps(props, ["isAtSystem"]);

	return (
		<div
			data-component="MainContent"
			class="flex h-full flex-1 flex-col overflow-hidden"
		>
			<Show when={local.isAtSystem} fallback={<FileList {...listProps} />}>
				<SystemDashboard />
			</Show>
		</div>
	);
}
