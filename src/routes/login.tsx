import { HardDrive, LockKeyhole } from "lucide-solid";
import { createResource, createSignal, Show } from "solid-js";
import { getAuthStatus, login } from "~/server/session";

export default function Login() {
	const [status] = createResource(() => getAuthStatus().catch(() => null));
	const [password, setPassword] = createSignal("");
	const [error, setError] = createSignal<string | null>(null);
	const [isSubmitting, setIsSubmitting] = createSignal(false);

	const notConfigured = () => status()?.configured === false;

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		if (!password() || isSubmitting()) return;
		setIsSubmitting(true);
		setError(null);
		try {
			const result = await login(password());
			if (result.ok) {
				window.location.href = "/";
				return;
			}
			setError(result.error ?? "Sign-in failed.");
		} catch {
			setError("Could not reach the server.");
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<main
			data-component="Login"
			class="grid min-h-dvh place-items-center bg-app px-4 text-primary"
		>
			<form
				onSubmit={handleSubmit}
				class="w-full max-w-sm rounded-xl border border-base-border bg-main p-6 shadow-xl sm:p-8"
			>
				<div class="mb-6 flex flex-col items-center gap-3 text-center">
					<div class="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent">
						<HardDrive class="h-6 w-6" />
					</div>
					<div>
						<h1 class="text-lg font-semibold">Cloud Explorer</h1>
						<p class="text-sm text-secondary">
							Sign in to manage your server's files.
						</p>
					</div>
				</div>

				<Show
					when={!notConfigured()}
					fallback={
						<p class="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-primary">
							Sign-in is disabled until a password is set. Add{" "}
							<code class="font-mono text-xs">EXPLORER_PASSWORD=…</code> to the
							server's environment (or{" "}
							<code class="font-mono text-xs">.env</code>) and restart it.
						</p>
					}
				>
					<label
						class="mb-1.5 block text-xs font-medium text-secondary"
						for="password"
					>
						Password
					</label>
					<div class="relative">
						<LockKeyhole class="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary" />
						<input
							id="password"
							type="password"
							autocomplete="current-password"
							autofocus
							value={password()}
							onInput={(e) => setPassword(e.currentTarget.value)}
							class="w-full rounded-md border border-base-border bg-address py-2 pr-3 pl-9 text-sm text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
						/>
					</div>
					<Show when={error()}>
						<p class="mt-2 text-xs font-medium text-red-500" role="alert">
							{error()}
						</p>
					</Show>
					<button
						type="submit"
						disabled={!password() || isSubmitting()}
						class="mt-5 min-h-10 w-full rounded-lg bg-accent px-4 text-sm font-semibold text-accent-text transition-colors hover:bg-accent-hover disabled:opacity-50"
					>
						{isSubmitting() ? "Signing in..." : "Sign in"}
					</button>
				</Show>
			</form>
		</main>
	);
}
