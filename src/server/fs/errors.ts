/** An expected failure, safe to show to the user (never contains absolute server paths). */
export class FsError extends Error {
	constructor(
		readonly code: string,
		message: string,
		readonly status = 400,
	) {
		super(message);
		this.name = "FsError";
	}
}

const NODE_ERRORS: Record<
	string,
	[code: string, message: string, status: number]
> = {
	ENOENT: ["not_found", "The file or folder does not exist.", 404],
	EEXIST: ["target_exists", "An item with that name already exists.", 409],
	EACCES: ["permission_denied", "Permission denied.", 403],
	EPERM: ["permission_denied", "Operation not permitted.", 403],
	ENOTEMPTY: ["directory_not_empty", "The folder is not empty.", 409],
	ENOTDIR: ["not_a_directory", "The path is not a folder.", 400],
	EISDIR: ["is_a_directory", "The path is a folder.", 400],
	EBUSY: ["busy", "The file or folder is in use.", 409],
	ENOSPC: ["no_space", "Not enough disk space.", 507],
	EROFS: ["read_only", "The file system is read-only.", 403],
	ENAMETOOLONG: ["invalid_name", "The name or path is too long.", 400],
	ELOOP: ["symlink_loop", "Too many levels of symbolic links.", 400],
};

/** Turn any thrown value into an FsError (Node errors by `code`; anything else is a 500). */
export function toFsError(error: unknown): FsError {
	if (error instanceof FsError) return error;
	const nodeCode = (error as NodeJS.ErrnoException | null)?.code;
	const known = nodeCode ? NODE_ERRORS[nodeCode] : undefined;
	if (known) return new FsError(...known);
	console.error("[cloud-explorer] Unexpected file system error:", error);
	return new FsError("fs_error", "The operation failed on the server.", 500);
}

export const isNodeError = (error: unknown, ...codes: string[]) =>
	codes.includes((error as NodeJS.ErrnoException | null)?.code ?? "");
