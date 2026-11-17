import { createMiddleware } from "@solidjs/start/middleware";
import { isRequestAuthenticated } from "./server/auth";

// Page-level auth: signed-out visitors are sent to /login, signed-in ones away from it.
// Server functions (/_server) and API routes (/api) check the session themselves.

const isPageRequest = (pathname: string) =>
	!pathname.startsWith("/_") &&
	!pathname.startsWith("/api/") &&
	!pathname.startsWith("/@") &&
	!/\.[a-z0-9]+$/i.test(pathname);

export default createMiddleware([
	async (event) => {
		const request = event.req;
		if (request.method !== "GET") return;
		const url = new URL(request.url);
		if (!isPageRequest(url.pathname)) return;

		const authenticated = await isRequestAuthenticated(request);
		if (url.pathname === "/login") {
			if (authenticated) return Response.redirect(new URL("/", url), 302);
			return;
		}
		if (!authenticated) return Response.redirect(new URL("/login", url), 302);
	},
]);
