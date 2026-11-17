// Reports non-canonical Tailwind classes the same way the Tailwind CSS
// IntelliSense extension does in VSCode's Problems tab (suggestCanonicalClasses),
// using the same @tailwindcss/language-service engine under the hood.
import { glob, readFile } from "node:fs/promises";
import path from "node:path";
import {
	buildCanonicalEdits,
	createLanguageServiceState,
	createSettings,
	getDesignSystem,
	inferLanguageId,
} from "@laststance/tailwindcss-canonical-classes-core";
import { TextDocument } from "vscode-languageserver-textdocument";

const ROOT = process.cwd();
const PATTERN = "src/**/*.{ts,tsx,css}";
const CSS_ENTRY = "src/app.css";

const red = (s) => `\x1b[31m${s}\x1b[0m`;
const yellow = (s) => `\x1b[33m${s}\x1b[0m`;
const green = (s) => `\x1b[32m${s}\x1b[0m`;
const dim = (s) => `\x1b[2m${s}\x1b[0m`;
const underline = (s) => `\x1b[4m${s}\x1b[0m`;

const designSystem = await getDesignSystem(ROOT, CSS_ENTRY);
const state = createLanguageServiceState(designSystem, ROOT, createSettings(16));

const files = [];
for await (const file of glob(PATTERN, { cwd: ROOT })) files.push(file);
files.sort();

let problemCount = 0;
let fileCount = 0;

for (const relPath of files) {
	const languageId = inferLanguageId(relPath);
	if (!languageId) continue;

	const absPath = path.resolve(ROOT, relPath);
	const text = await readFile(absPath, "utf8");
	const doc = TextDocument.create(`file:///${absPath.replaceAll("\\", "/")}`, languageId, 1, text);
	const edits = await buildCanonicalEdits(state, doc);
	if (edits.length === 0) continue;

	fileCount++;
	problemCount += edits.length;
	const displayPath = relPath.replaceAll("\\", "/");
	console.log(`\n${underline(displayPath)}`);
	for (const edit of edits.sort((a, b) => a.startOffset - b.startOffset)) {
		const { line, character } = doc.positionAt(edit.startOffset);
		const location = `${displayPath}:${line + 1}:${character + 1}`;
		console.log(
			`  ${yellow("warning")}  The class \`${edit.original}\` can be written as \`${edit.replacement}\`  ${dim(location)}`,
		);
	}
}

if (problemCount > 0) {
	console.error(
		red(`\n✖ ${problemCount} non-canonical Tailwind class(es) in ${fileCount} file(s).`),
	);
	console.error(yellow("Run 'pnpm lint:tailwind:fix' to fix them automatically."));
	process.exit(1);
}

console.log(green(`✔ No non-canonical Tailwind classes in ${files.length} files.`));
