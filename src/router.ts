import { createRouter } from "@solidjs/router";
import { fileRoutes } from "@solidjs/router/fs";
import { pageRoutes } from "virtual:file-routes";

export const Router = createRouter({
	routes: fileRoutes(pageRoutes),
	// The app doesn't use router queries, so server function calls have nothing to revalidate.
	singleFlight: false,
});
