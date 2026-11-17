import {
	createHash,
	createHmac,
	randomBytes,
	timingSafeEqual,
} from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getRequestEvent } from "solid-js/web";
import { SESSION_EXPIRED_MESSAGE } from "~/types/explorer";
import { DATA_DIR, PASSWORD } from "./fs/config";
import { FsError } from "./fs/errors";

// Password login with a signed, HttpOnly session cookie (`<expiry>.<hmac>`). The signing key is
// derived from a random per-install secret and the password, so changing the password signs
// everyone out.

export const SESSION_COOKIE = "ce_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const isPasswordConfigured = () => PASSWORD.length > 0;

let keyPromise: Promise<Buffer> | null = null;

async function loadSecret(): Promise<Buffer> {
	const file = path.join(DATA_DIR, "session-secret");
	try {
		const existing = await readFile(file);
		if (existing.length >= 32) return existing;
	} catch {
		// Created below.
	}
	const secret = randomBytes(32);
	await mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
	await writeFile(file, secret, { mode: 0o600 });
	return secret;
}

function signingKey(): Promise<Buffer> {
	keyPromise ??= loadSecret()
		.then((secret) =>
			createHmac("sha256", secret).update(`session:${PASSWORD}`).digest(),
		)
		.catch((error) => {
			keyPromise = null;
			throw error;
		});
	return keyPromise;
}

const sign = async (payload: string) =>
	createHmac("sha256", await signingKey())
		.update(payload)
		.digest("base64url");

const safeEqual = (a: string, b: string) => {
	const ha = createHash("sha256").update(a).digest();
	const hb = createHash("sha256").update(b).digest();
	return timingSafeEqual(ha, hb);
};

export const checkPassword = (input: unknown) =>
	isPasswordConfigured() &&
	typeof input === "string" &&
	safeEqual(input, PASSWORD);

export async function createSessionValue(): Promise<{
	value: string;
	maxAge: number;
}> {
	const expires = Date.now() + SESSION_TTL_MS;
	return {
		value: `${expires}.${await sign(String(expires))}`,
		maxAge: SESSION_TTL_MS / 1000,
	};
}

async function verifySessionValue(value: string | undefined): Promise<boolean> {
	if (!value || !isPasswordConfigured()) return false;
	const [expires, signature] = value.split(".");
	if (
		!expires ||
		!signature ||
		!/^\d+$/.test(expires) ||
		Number(expires) < Date.now()
	)
		return false;
	return safeEqual(signature, await sign(expires));
}

export function readCookie(
	header: string | null,
	name: string,
): string | undefined {
	if (!header) return undefined;
	for (const part of header.split(";")) {
		const index = part.indexOf("=");
		if (index > 0 && part.slice(0, index).trim() === name)
			return decodeURIComponent(part.slice(index + 1).trim());
	}
	return undefined;
}

export const isRequestAuthenticated = (request: Request) =>
	verifySessionValue(readCookie(request.headers.get("cookie"), SESSION_COOKIE));

/** Whether the request came over HTTPS (directly or through a proxy). */
export const isSecureRequest = (request: Request) =>
	new URL(request.url).protocol === "https:" ||
	request.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "https";

export function serializeSessionCookie(
	value: string,
	maxAge: number,
	secure: boolean,
) {
	return [
		`${SESSION_COOKIE}=${encodeURIComponent(value)}`,
		"Path=/",
		"HttpOnly",
		"SameSite=Strict",
		`Max-Age=${maxAge}`,
		...(secure ? ["Secure"] : []),
	].join("; ");
}

/** Throw unless the current request (server function or API route) has a valid session. */
export async function requireAuth(
	request = getRequestEvent()?.request,
): Promise<void> {
	if (!request || !(await isRequestAuthenticated(request)))
		throw new FsError("unauthorized", SESSION_EXPIRED_MESSAGE, 401);
}

// Login throttling: per client address, at most MAX_FAILURES failures per window.
const MAX_FAILURES = 10;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const failures = new Map<string, { count: number; since: number }>();

export function isLoginThrottled(client: string): boolean {
	const entry = failures.get(client);
	if (!entry) return false;
	if (Date.now() - entry.since > FAILURE_WINDOW_MS) {
		failures.delete(client);
		return false;
	}
	return entry.count >= MAX_FAILURES;
}

export function recordLoginFailure(client: string) {
	const entry = failures.get(client);
	if (!entry || Date.now() - entry.since > FAILURE_WINDOW_MS)
		failures.set(client, { count: 1, since: Date.now() });
	else entry.count++;
}

export const clearLoginFailures = (client: string) => failures.delete(client);
