import type { APIEvent } from "filesystem-routing/api";
import { FsError } from "~/server/fs/errors";
import { mimeTypeOf } from "~/server/fs/items";
import { openDownload } from "~/server/fs/service";
import { apiHandler, contentDisposition } from "~/server/http";

// GET /api/files/download?id=/path/file[&dl=1]
// Streams a file. Supports a single byte range (video/audio seeking). Only media, PDF and plain
// text are served inline; everything else is an attachment, and a sandbox CSP stops HTML or SVG
// from running scripts if opened directly.

const INLINE_TYPES =
	/^(image\/(?!svg)|video\/|audio\/|application\/pdf$|text\/plain)/;

export async function GET({ request }: APIEvent) {
	return apiHandler(request, async () => {
		const url = new URL(request.url);
		const file = await openDownload(url.searchParams.get("id") ?? "");
		const type = mimeTypeOf(file.name);
		const inline =
			url.searchParams.get("dl") !== "1" &&
			(INLINE_TYPES.test(type) || type === "image/svg+xml");

		const headers = new Headers({
			"Content-Type": type,
			"Content-Disposition": contentDisposition(
				inline ? "inline" : "attachment",
				file.name,
			),
			"Accept-Ranges": "bytes",
			"Last-Modified": file.mtime.toUTCString(),
			"Cache-Control": "private, no-cache",
			"Content-Security-Policy":
				"sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'",
			"X-Content-Type-Options": "nosniff",
		});

		let start = 0;
		let end = file.size - 1;
		let status = 200;
		const range = request.headers.get("range");
		const match = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
		if (match && file.size > 0) {
			if (match[1]) {
				start = Number(match[1]);
				if (match[2]) end = Math.min(Number(match[2]), file.size - 1);
			} else if (match[2]) {
				start = Math.max(0, file.size - Number(match[2]));
			}
			if (start > end || start >= file.size)
				throw new FsError("range_not_satisfiable", "Invalid range.", 416);
			status = 206;
			headers.set("Content-Range", `bytes ${start}-${end}/${file.size}`);
		}

		headers.set(
			"Content-Length",
			String(file.size === 0 ? 0 : end - start + 1),
		);
		if (request.method === "HEAD" || file.size === 0)
			return new Response(null, { status, headers });
		return new Response(await file.open(start, end), { status, headers });
	});
}
