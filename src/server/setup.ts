import { configureServerFunctionsServer } from "@solidjs/web/server-functions/server";
import { LIMITS } from "./fs/config";

// Runs before any server function is dispatched (see `serverSetup` in vite.config.ts).

// Saving a text file sends its content as a JSON argument, and the default body limit (1 MiB) is
// below EXPLORER_MAX_TEXT_MB. JSON escapes a byte to at most 6 characters; the file service
// checks the real size.
configureServerFunctionsServer({
	bodySizeLimit: LIMITS.maxTextBytes * 6 + 64 * 1024,
});
