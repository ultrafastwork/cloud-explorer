import { createMiddleware } from "@solidjs/start/middleware";
import { isRequestAuthenticated } from "./server/auth";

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

export default createMiddleware([
	async (event) => {
		const request = event.req;
		if (request.method !== "GET") return;
		const url = new URL(request.url);
		if (!isPageRequest(url.pathname)) return;

		const authenticated = await isRequestAuthenticated(request);
		if (url.pathname === "/login") {
			if (authenticated) return redirect(new URL("/", url));
		} else if (!authenticated) return redirect(new URL("/login", url));

		event.res.headers.set("Cache-Control", NO_STORE);
	},
]);
