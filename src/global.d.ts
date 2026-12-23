/// <reference types="filesystem-routing/types" />

import type {} from "@solidjs/web";

declare module "@solidjs/web" {
	interface RequestEventLocals {
		/** IP address of the connecting client, set by the middleware. */
		clientAddress?: string;
	}
}
