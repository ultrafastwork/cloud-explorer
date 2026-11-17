// @refresh reload
import { Router } from "@solidjs/router";
import { FileRoutes } from "@solidjs/start/router";
import { ErrorBoundary, Suspense } from "solid-js";
import "./app.css";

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
