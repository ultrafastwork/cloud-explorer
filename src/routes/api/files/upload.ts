import type { APIEvent } from "filesystem-routing/api";
import { FsError } from "~/server/fs/errors";
import { saveUpload } from "~/server/fs/service";
import { apiHandler } from "~/server/http";

// PUT /api/files/upload?dir=/target/folder&name=file.ext
// The request body is the raw file, streamed to disk (one request per file). Responds with the
// created item; a taken name becomes "name (2).ext".

export async function PUT({ request }: APIEvent) {
	return apiHandler(request, async () => {
		const url = new URL(request.url);
		if (!request.body)
			throw new FsError("no_file", "No file data was sent.", 400);
		const length = request.headers.get("content-length");
		const item = await saveUpload(
			url.searchParams.get("dir") ?? "/",
			url.searchParams.get("name") ?? "",
			request.body,
			length === null ? null : Number(length),
		);
		return Response.json(item, { status: 201 });
	});
}
