import { createWriteStream } from "node:fs";
import { lstat, mkdir, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import yauzl from "yauzl";
import yazl from "yazl";
import { LIMITS } from "./config";
import { FsError } from "./errors";
import { isInside } from "./paths";

const MB = 1024 * 1024;

type Plan = { entries: { name: string; abs: string | null }[]; bytes: number };

/** List everything to archive. Symlinks are skipped (never followed); so is `skip` (the zip itself). */
async function planArchive(sources: string[], skip: string): Promise<Plan> {
	const plan: Plan = { entries: [], bytes: 0 };
	const taken = new Set<string>();

	const add = (name: string, abs: string | null, size = 0) => {
		plan.entries.push({ name, abs });
		plan.bytes += size;
		if (plan.entries.length > LIMITS.maxArchiveEntries)
			throw new FsError(
				"archive_too_many_entries",
				`The archive would have more than ${LIMITS.maxArchiveEntries} entries.`,
				413,
			);
		if (plan.bytes > LIMITS.maxArchiveBytes)
			throw new FsError(
				"archive_too_large",
				`The files to compress exceed ${Math.round(LIMITS.maxArchiveBytes / MB)} MB.`,
				413,
			);
	};

	const walk = async (dir: string, prefix: string) => {
		for (const dirent of await readdir(dir, { withFileTypes: true })) {
			const abs = path.join(dir, dirent.name);
			const name = `${prefix}/${dirent.name}`;
			if (dirent.isSymbolicLink() || isInside(abs, skip)) continue;
			if (dirent.isDirectory()) {
				add(`${name}/`, null);
				await walk(abs, name);
			} else if (dirent.isFile()) {
				add(name, abs, (await lstat(abs)).size);
			}
		}
	};

	for (const source of sources) {
		const stats = await lstat(source);
		if (stats.isSymbolicLink())
			throw new FsError(
				"is_symlink",
				"Symbolic links cannot be compressed.",
				422,
			);
		// Two sources with the same name (case-insensitively) get "name (2)" inside the zip.
		let top = path.basename(source);
		for (let n = 2; taken.has(top.toLowerCase()); n++) {
			const ext = stats.isDirectory() ? "" : path.extname(source);
			top = `${path.basename(source, ext)} (${n})${ext}`;
		}
		taken.add(top.toLowerCase());
		if (stats.isDirectory()) {
			add(`${top}/`, null);
			await walk(source, top);
		} else {
			add(top, source, stats.size);
		}
	}
	return plan;
}

/** Create `destination` (must not exist) from files and folders. A failed archive is removed. */
export async function createZip(
	sources: string[],
	destination: string,
): Promise<void> {
	const plan = await planArchive(sources, destination);
	const partial = `${destination}.partial`;
	const zip = new yazl.ZipFile();
	for (const { name, abs } of plan.entries) {
		if (abs === null) zip.addEmptyDirectory(name);
		else zip.addFile(abs, name);
	}
	zip.end();
	try {
		await pipeline(
			zip.outputStream,
			createWriteStream(partial, { flags: "wx" }),
		);
		await rename(partial, destination);
	} catch (error) {
		await rm(partial, { force: true });
		throw error;
	}
}

const openZip = (file: string) =>
	new Promise<yauzl.ZipFile>((resolve, reject) =>
		yauzl.open(
			file,
			{
				lazyEntries: true,
				autoClose: true,
				strictFileNames: false,
				validateEntrySizes: true,
			},
			(error, zip) => (error ? reject(error) : resolve(zip)),
		),
	);

const openEntry = (zip: yauzl.ZipFile, entry: yauzl.Entry) =>
	new Promise<NodeJS.ReadableStream>((resolve, reject) =>
		zip.openReadStream(entry, (error, stream) =>
			error ? reject(error) : resolve(stream),
		),
	);

/** Iterate entries one at a time (lazyEntries). */
async function* entriesOf(zip: yauzl.ZipFile): AsyncGenerator<yauzl.Entry> {
	for (;;) {
		const entry = await new Promise<yauzl.Entry | null>((resolve, reject) => {
			const cleanup = () => {
				zip.off("entry", onEntry);
				zip.off("end", onEnd);
				zip.off("error", onError);
			};
			const onEntry = (e: yauzl.Entry) => (cleanup(), resolve(e));
			const onEnd = () => (cleanup(), resolve(null));
			const onError = (e: Error) => (cleanup(), reject(e));
			zip.on("entry", onEntry);
			zip.on("end", onEnd);
			zip.on("error", onError);
			zip.readEntry();
		});
		if (!entry) return;
		yield entry;
	}
}

const S_IFMT = 0o170000;
const S_IFLNK = 0o120000;

/** Safe relative path of an entry, or null (absolute, `..`, drive letters, empty). */
function safeEntryPath(fileName: string): string | null {
	const parts: string[] = [];
	for (const segment of fileName.replace(/\\/g, "/").split("/")) {
		if (!segment || segment === ".") continue;
		if (
			segment === ".." ||
			/^[a-z]:$/i.test(segment) ||
			/[\x00-\x1f]/.test(segment)
		)
			return null;
		parts.push(segment);
	}
	return parts.length ? parts.join("/") : null;
}

/**
 * Extract a zip into `destination` (a new folder). Entries escaping the folder or that are symlinks
 * are refused; entry count, total size and compression ratio are limited. On failure the folder
 * is removed.
 */
export async function extractZip(
	zipFile: string,
	destination: string,
): Promise<void> {
	try {
		await validateZip(zipFile);
	} catch (error) {
		if (error instanceof FsError) throw error;
		throw new FsError(
			"invalid_archive",
			"The archive is invalid or corrupted.",
			422,
		);
	}

	await mkdir(destination);
	try {
		const zip = await openZip(zipFile);
		for await (const entry of entriesOf(zip)) {
			const rel = safeEntryPath(entry.fileName)!;
			const target = path.join(destination, ...rel.split("/"));
			if (!isInside(target, destination) || target === destination) continue;
			const mode = (entry.externalFileAttributes >>> 16) & S_IFMT;
			if (mode === S_IFLNK) continue; // Never create symlinks from an archive.
			if (entry.fileName.endsWith("/")) {
				await mkdir(target, { recursive: true });
				continue;
			}
			await mkdir(path.dirname(target), { recursive: true });
			let written = 0;
			const guard = new Transform({
				transform(chunk: Buffer, _encoding, callback) {
					written += chunk.length;
					callback(
						written > entry.uncompressedSize
							? new FsError(
									"unsafe_archive",
									"An archive entry is larger than declared.",
									422,
								)
							: null,
						chunk,
					);
				},
			});
			// The folder is new and no symlinks are ever created in it, so overwriting a duplicate
			// entry is safe.
			await pipeline(
				await openEntry(zip, entry),
				guard,
				createWriteStream(target),
			);
		}
	} catch (error) {
		await rm(destination, { recursive: true, force: true });
		if (error instanceof FsError || (error as NodeJS.ErrnoException).code)
			throw error;
		throw new FsError(
			"invalid_archive",
			"The archive is invalid or corrupted.",
			422,
		);
	}
}

/** Pass 1 of extraction: check every entry and the limits before writing anything. */
async function validateZip(zipFile: string): Promise<void> {
	let entries = 0;
	let bytes = 0;
	let compressed = 0;
	for await (const entry of entriesOf(await openZip(zipFile))) {
		if (safeEntryPath(entry.fileName) === null)
			throw new FsError(
				"unsafe_archive",
				`The archive contains an unsafe path: ${entry.fileName}`,
				422,
			);
		entries++;
		bytes += entry.uncompressedSize;
		compressed += entry.compressedSize;
		if (entries > LIMITS.maxExtractEntries)
			throw new FsError(
				"archive_too_many_entries",
				`The archive has more than ${LIMITS.maxExtractEntries} entries.`,
				413,
			);
		if (bytes > LIMITS.maxExtractBytes)
			throw new FsError(
				"archive_too_large",
				`The archive expands to more than ${Math.round(LIMITS.maxExtractBytes / MB)} MB.`,
				413,
			);
	}
	if (
		bytes > 10 * MB &&
		bytes / Math.max(compressed, 1) > LIMITS.maxExtractRatio
	)
		throw new FsError(
			"archive_suspicious",
			"The archive's compression ratio is suspiciously high (possible zip bomb).",
			422,
		);
}
