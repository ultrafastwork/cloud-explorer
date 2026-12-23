import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { fileRoutes } from "filesystem-routing/vite";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { nitro } from "nitro/vite";
import { defineConfig, type Plugin } from "vite";

/** Strip `data-component="…"` debugging markers from production builds. */
const stripDataComponent = (): Plugin => ({
	name: "strip-data-component",
	apply: "build",
	enforce: "pre",
	transform(code, id) {
		if (!/[\\/]src[\\/].*\.tsx$/.test(id) || !code.includes("data-component"))
			return;
		return {
			code: code.replace(/\s+data-component="[^"]*"/g, ""),
			map: null,
		};
	},
});

/**
 * Rewrite `import { Icon } from "@lucide/solid"` into per-icon imports (`@lucide/solid/icons/<name>`).
 * The @lucide/solid barrel holds ~1,900 JSX files; in SSR dev every one of them gets transformed,
 * which makes the first request extremely slow.
 */
const LUCIDE_ICONS_DIR = fileURLToPath(
	new URL("./node_modules/@lucide/solid/dist/source/icons/", import.meta.url),
);
const lucideIconFile = (name: string) =>
	name
		.replace(/([a-z0-9])([A-Z])/g, "$1-$2")
		.replace(/([a-zA-Z])(\d)/g, "$1-$2")
		.toLowerCase();
const lucidePerIconImports = (): Plugin => ({
	name: "lucide-per-icon-imports",
	enforce: "pre",
	transform(code, id) {
		if (!/[\\/]src[\\/].*\.tsx?$/.test(id) || !code.includes("@lucide/solid"))
			return;
		const next = code.replace(
			/import\s*\{([^}]+)\}\s*from\s*["']@lucide\/solid["'];?/g,
			(statement, specifiers: string) => {
				const rest: string[] = [];
				const perIcon: string[] = [];
				for (const raw of specifiers.split(",")) {
					const spec = raw.trim();
					if (!spec) continue;
					const [name, alias = name] = spec.split(/\s+as\s+/);
					const file = lucideIconFile(name);
					if (
						!spec.startsWith("type ") &&
						existsSync(`${LUCIDE_ICONS_DIR}${file}.jsx`)
					)
						perIcon.push(`import ${alias} from "@lucide/solid/icons/${file}";`);
					else rest.push(spec);
				}
				if (!perIcon.length) return statement;
				if (rest.length)
					perIcon.push(`import { ${rest.join(", ")} } from "@lucide/solid";`);
				return perIcon.join("\n");
			},
		);
		return next === code ? undefined : { code: next, map: null };
	},
});

const SECURITY_HEADERS = {
	"X-Content-Type-Options": "nosniff",
	"X-Frame-Options": "DENY",
	"Referrer-Policy": "strict-origin-when-cross-origin",
	"Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

export default defineConfig({
	plugins: [
		stripDataComponent(),
		lucidePerIconImports(),
		solid({
			ssr: true,
			extensions: [".jsx", ".tsx"],
			start: { middleware: "./src/middleware.ts" },
			serverFunctions: { serverSetup: "./src/server/setup.ts" },
		}),
		fileRoutes({ httpMethods: true }),
		// Nitro only hosts the app: the Solid plugin's handler answers every request.
		nitro({ serverEntry: false }),
		tailwindcss(),
	],
	nitro: {
		preset: process.env.DEPLOYMENT_PLATFORM || undefined,
		prerender: {
			crawlLinks: false,
		},
		routeRules: {
			"/**": { headers: SECURITY_HEADERS },
		},
	},
	resolve: {
		alias: { "~": fileURLToPath(new URL("./src", import.meta.url)) },
	},
	server: {
		port: 3000,
		host: "0.0.0.0",
	},
});
