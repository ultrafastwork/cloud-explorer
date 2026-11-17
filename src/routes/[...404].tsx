import { A } from "@solidjs/router";
import { HttpStatusCode } from "@solidjs/start";
import { FileSearch } from "lucide-solid";

export default function NotFoundPage() {
	return (
		<div
			data-component="NotFoundPage"
			class="grid h-dvh place-items-center bg-app px-4"
		>
			<HttpStatusCode code={404} />
			<div class="text-center">
				<FileSearch class="mx-auto h-14 w-14 text-secondary opacity-40" />
				<p class="mt-4 text-sm font-bold tracking-widest text-accent uppercase">
					404
				</p>
				<h1 class="mt-2 text-2xl font-bold text-primary">Page not found</h1>
				<p class="mt-2 text-sm text-secondary">
					The page you are looking for does not exist.
				</p>
				<A
					href="/"
					class="mt-6 inline-block rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-text hover:bg-accent-hover"
				>
					Open Cloud Explorer
				</A>
			</div>
		</div>
	);
}
