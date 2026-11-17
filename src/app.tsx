// @refresh reload
import { Router } from "@solidjs/router";
import { FileRoutes } from "@solidjs/start/router";
import { ErrorBoundary, onCleanup, onMount, Suspense } from "solid-js";
import { getAuthStatus } from "~/server/session";
import "./app.css";

/**
 * A page restored from the back/forward cache skips the server (and its auth redirects), so
 * re-check the session: the login page must not show to a signed-in user, nor the explorer
 * to a signed-out one.
 */
function useAuthOnRestore() {
	onMount(() => {
		const onPageShow = async (e: PageTransitionEvent) => {
			if (!e.persisted) return;
			const status = await getAuthStatus().catch(() => null);
			if (!status) return;
			const onLogin = window.location.pathname === "/login";
			if (onLogin && status.authenticated) window.location.replace("/");
			else if (!onLogin && !status.authenticated)
				window.location.replace("/login");
		};
		window.addEventListener("pageshow", onPageShow);
		onCleanup(() => window.removeEventListener("pageshow", onPageShow));
	});
}

const ErrorFallback = (props: { reset: () => void }) => (
	<div
		class="grid h-screen place-items-center bg-app px-4 text-center"
		role="alert"
	>
		<div>
			<h1 class="text-2xl font-bold text-primary">Something went wrong</h1>
			<p class="mt-2 text-sm text-secondary">
				The explorer failed to load. Please try again.
			</p>
			<button
				type="button"
				class="mt-6 min-h-10 rounded-lg bg-accent px-5 text-sm font-semibold text-accent-text hover:bg-accent-hover"
				onClick={props.reset}
			>
				Try again
			</button>
		</div>
	</div>
);

export default function App() {
	useAuthOnRestore();
	return (
		<Router
			root={(props) => (
				<ErrorBoundary
					fallback={(error, reset) => {
						console.error(error);
						return <ErrorFallback reset={reset} />;
					}}
				>
					<Suspense>{props.children}</Suspense>
				</ErrorBoundary>
			)}
		>
			<FileRoutes />
		</Router>
	);
}
