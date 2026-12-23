import {
	Eye,
	EyeOff,
	HardDrive,
	LoaderCircle,
	LockKeyhole,
} from "@lucide/solid";
import { createMemo, createSignal, onSettled, Show } from "solid-js";
import { getAuthStatus, login } from "~/server/session";

export default function Login() {
	const status = createMemo(() => getAuthStatus().catch(() => null));
	const [error, setError] = createSignal<string | null>(null);
	const [isSubmitting, setIsSubmitting] = createSignal(false);
	const [showPassword, setShowPassword] = createSignal(false);
	// Until hydration the form has no handler, and submitting it would just reload the page.
	const [ready, setReady] = createSignal(false);
	let input: HTMLInputElement | undefined;

	const notConfigured = () => status()?.configured === false;

	const focusInput = () => {
		input?.focus();
		input?.select();
	};

	onSettled(() => {
		// A stale copy of this page (e.g. from history) while already signed in.
		if (status()?.authenticated) {
			window.location.replace("/");
			return;
		}
		setReady(true);
		if (document.activeElement === document.body) input?.focus();
	});

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		if (isSubmitting()) return;
		// Read the field itself: browser autofill doesn't always fire input events.
		const password = input?.value ?? "";
		if (!password) {
			setError("Enter your password.");
			focusInput();
			return;
		}
		setIsSubmitting(true);
		setError(null);
		let success = false;
		try {
			const result = await login(password);
			if (result.ok) {
				success = true;
				// Stay in the busy state while the explorer loads.
				window.location.replace("/");
				return;
			}
			setError(result.error ?? "Sign-in failed.");
		} catch {
			setError(
				"Could not reach the server. Check your connection and try again.",
			);
		} finally {
			if (!success) {
				setIsSubmitting(false);
				focusInput();
			}
		}
	};

	return (
		<main
			data-component="Login"
			class="grid min-h-dvh place-items-center bg-app px-4 text-primary"
		>
			<form
				onSubmit={handleSubmit}
				aria-busy={isSubmitting() ? "true" : "false"}
				novalidate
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
						<LockKeyhole class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary" />
						<input
							ref={input}
							id="password"
							name="password"
							type={showPassword() ? "text" : "password"}
							autocomplete="current-password"
							autocapitalize="off"
							spellcheck="false"
							required
							autofocus
							readonly={isSubmitting()}
							aria-invalid={error() ? "true" : "false"}
							aria-describedby={error() ? "login-error" : undefined}
							onInput={() => error() && setError(null)}
							class={`w-full rounded-md border bg-address py-2 pr-10 pl-9 text-sm text-primary outline-none read-only:opacity-70 focus:ring-1 ${
								error()
									? "border-red-500/70 focus:border-red-500 focus:ring-red-500/30"
									: "border-base-border focus:border-accent focus:ring-accent/30"
							}`}
						/>
						<button
							type="button"
							onClick={() => {
								setShowPassword((v) => !v);
								input?.focus();
							}}
							aria-label={showPassword() ? "Hide password" : "Show password"}
							aria-pressed={showPassword() ? "true" : "false"}
							class="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-secondary hover:text-primary focus-visible:ring-1 focus-visible:ring-accent/50 focus-visible:outline-none"
						>
							<Show when={showPassword()} fallback={<Eye class="h-4 w-4" />}>
								<EyeOff class="h-4 w-4" />
							</Show>
						</button>
					</div>
					<Show when={error()}>
						<p
							id="login-error"
							class="mt-2 text-xs font-medium text-red-500"
							role="alert"
						>
							{error()}
						</p>
					</Show>
					<button
						type="submit"
						disabled={!ready() || isSubmitting()}
						class="mt-5 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-text transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-accent"
					>
						<Show when={isSubmitting()}>
							<LoaderCircle class="h-4 w-4 animate-spin" aria-hidden="true" />
						</Show>
						{isSubmitting() ? "Signing in…" : "Sign in"}
					</button>
				</Show>
			</form>
		</main>
	);
}
