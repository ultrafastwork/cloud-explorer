"use server";

// Login / logout RPCs. Every export is a public server function.

import { getRequestEvent } from "@solidjs/web";
import type { StartRequestEvent } from "@solidjs/vite-plugin";
import {
	checkPassword,
	clearLoginFailures,
	createSessionValue,
	isLoginThrottled,
	isPasswordConfigured,
	isRequestAuthenticated,
	isSecureRequest,
	recordLoginFailure,
	serializeSessionCookie,
} from "./auth";

export interface AuthStatus {
	configured: boolean;
	authenticated: boolean;
}

export async function getAuthStatus(): Promise<AuthStatus> {
	const request = getRequestEvent()?.request;
	return {
		configured: isPasswordConfigured(),
		authenticated: !!request && (await isRequestAuthenticated(request)),
	};
}

const startEvent = () => getRequestEvent() as StartRequestEvent | undefined;

export async function login(
	password: string,
): Promise<{ ok: boolean; error?: string }> {
	const event = startEvent();
	if (!event) return { ok: false, error: "No request." };
	if (!isPasswordConfigured())
		return {
			ok: false,
			error:
				"Login is disabled: set EXPLORER_PASSWORD on the server and restart it.",
		};

	const client = event.locals.clientAddress ?? "unknown";
	if (isLoginThrottled(client))
		return {
			ok: false,
			error: "Too many failed attempts. Try again in 15 minutes.",
		};

	if (!checkPassword(password)) {
		recordLoginFailure(client);
		await new Promise((r) => setTimeout(r, 500)); // Slow down guessing.
		return { ok: false, error: "Incorrect password." };
	}

	clearLoginFailures(client);
	const { value, maxAge } = await createSessionValue();
	event.response.headers.append(
		"Set-Cookie",
		serializeSessionCookie(value, maxAge, isSecureRequest(event.request)),
	);
	return { ok: true };
}

export async function logout(): Promise<void> {
	const event = startEvent();
	event?.response.headers.append(
		"Set-Cookie",
		serializeSessionCookie("", 0, isSecureRequest(event.request)),
	);
}
