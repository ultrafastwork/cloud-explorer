# Cloud Explorer

A Windows 11-styled file manager for VPS file management, with full mobile support.
SolidStart port of `cloud-explorer-react` (React + Hono).

## Stack

- **Framework**: [SolidStart 2](https://docs.solidjs.com/solid-start/) (SSR via Nitro 3) on Vite 8
- **UI**: SolidJS 1.9, `@solidjs/router` 1.x
- **Styling**: Tailwind CSS v4 (theme tokens in `src/app.css`)
- **Icons**: `lucide-solid` (rewritten to per-icon imports by a Vite plugin)
- **Backend**: SolidStart server functions (`"use server"`) — replaces the Hono `/api/*` routes
- **Package manager**: pnpm · **Node**: ≥ 24

## Scripts

```sh
pnpm install
pnpm dev          # http://localhost:3000
pnpm type-check
pnpm build && pnpm start
```

## Layout

```
src/
  app.tsx, entry-*.tsx      app shell; entry-server applies the saved theme before paint
  routes/                   index (explorer) and 404
  components/explorer/      explorer UI (address bar, toolbar, sidebar, file list, panes, menus)
  components/modals/        confirm + file preview/editor
  primitives/               create* primitives (ported from the React hooks)
  services/                 client file service (RPC wrapper, pinned items) and theme
  server/                   server functions (files.ts, system.ts) + in-memory file store
  types/                    shared types
```

The file system is an in-memory mock (`src/server/file-store.ts`), reset on server restart.
System Health reports real host CPU, RAM, disk, and uptime.
