import { requireAuth } from "./auth";
import { toFsError } from "./fs/errors";

/** Run an API route handler: session check first, errors as `{ error }` JSON with their status. */
export async function apiHandler(
	request: Request,
	run: () => Promise<Response>,
): Promise<Response> {
	try {
		await requireAuth(request);
		return await run();
	} catch (error) {
		const fsError = toFsError(error);
		return Response.json(
			{ error: fsError.message, code: fsError.code },
			{ status: fsError.status, headers: { "Cache-Control": "no-store" } },
		);
	}
}

/** `Content-Disposition` value with an ASCII fallback and the UTF-8 name (RFC 6266 / 5987). */
export function contentDisposition(
	type: "inline" | "attachment",
	name: string,
) {
	const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
	return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
