import type { StartMiddleware } from "@solidjs/vite-plugin";
import { createAPIHandler } from "filesystem-routing/api";
import type { IncomingMessage } from "node:http";
import routes from "virtual:file-routes";
import { isRequestAuthenticated } from "./server/auth";

/** Record the client's address for server functions, which only see a copy of the request. */
const clientAddress: StartMiddleware = (event, next) => {
	// Nitro puts the address on the request; Vite's dev server passes Node's own request along.
	const { ip } = event.request as Request & { ip?: string };
	const native = event.nativeEvent as IncomingMessage | undefined;
	event.locals.clientAddress = ip ?? native?.socket?.remoteAddress;
	return next();
};

// Page-level auth: signed-out visitors are sent to /login, signed-in ones away from it.
// Server functions (/_server) and API routes (/api) check the session themselves.

const isPageRequest = (pathname: string) =>
	!pathname.startsWith("/_") &&
	!pathname.startsWith("/api/") &&
	!pathname.startsWith("/@") &&
	!/\.[a-z0-9]+$/i.test(pathname);

// Pages depend on the session, so the browser must not reuse a stored copy (including on
// back/forward navigation): every visit goes through the redirects below.
const NO_STORE = "no-store";

const redirect = (to: URL) =>
	new Response(null, {
		status: 302,
		headers: { Location: to.href, "Cache-Control": NO_STORE },
	});

const pageAuth: StartMiddleware = async (event, next) => {
	const { request } = event;
	if (request.method !== "GET" && request.method !== "HEAD") return next();
	const url = new URL(request.url);
	if (!isPageRequest(url.pathname)) return next();

	const authenticated = await isRequestAuthenticated(request);
	if (url.pathname === "/login") {
		if (authenticated) return redirect(new URL("/", url));
	} else if (!authenticated) return redirect(new URL("/login", url));

	event.response.headers.set("Cache-Control", NO_STORE);
	return next();
};

export default [clientAddress, pageAuth, createAPIHandler(routes)];
