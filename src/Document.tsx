import { HydrationScript } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import { THEME_STORAGE_KEY } from "~/services/theme";

const TITLE = "Cloud Explorer";
const DESCRIPTION =
	"A Windows 11-styled file manager optimized for VPS file management with mobile responsiveness.";

/** Apply the saved theme before first paint so there is no light/dark flash. */
const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

/** The HTML shell. The Vite plugin's generated entries render <App /> into it and add the assets. */
export default function Document(props: ParentProps) {
	return (
		<html lang="en">
			<head>
				<meta charset="utf-8" />
				<meta
					name="viewport"
					content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
				/>
				<title>{TITLE}</title>
				<meta name="description" content={DESCRIPTION} />
				<meta property="og:title" content={TITLE} />
				<meta property="og:description" content={DESCRIPTION} />
				<script innerHTML={THEME_INIT_SCRIPT} />
				<HydrationScript />
			</head>
			<body>{props.children}</body>
		</html>
	);
}
