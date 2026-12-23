# Cloud Explorer

A Windows 11-styled file manager for VPS file management, with full mobile support.
SolidJS 2 port of `cloud-explorer-react` (React + Hono).

## Stack

- **Framework**: [SolidJS 2](https://docs.solidjs.com/) with SSR through `@solidjs/vite-plugin` (start mode) on Vite 8, served by Nitro 3
- **Routing**: `@solidjs/router` 2 with file routes from `filesystem-routing`
- **Styling**: Tailwind CSS v4 (theme tokens in `src/app.css`)
- **Icons**: `@lucide/solid` (rewritten to per-icon imports by a Vite plugin)
- **Backend**: Solid server functions (`"use server"`) — replaces the Hono `/api/*` routes
- **Package manager**: pnpm · **Node**: ≥ 24

## Scripts

```sh
pnpm install
cp .env.example .env   # set EXPLORER_PASSWORD (and EXPLORER_ROOT)
pnpm dev          # http://localhost:3000
pnpm check        # typecheck + lint + format:check
pnpm typecheck
pnpm lint         # non-canonical Tailwind classes (lint:tailwind:fix to fix)
pnpm format       # format:check to verify only
pnpm build && pnpm start
```

## Layout

```
src/
  App.tsx, router.ts        app root and router
  Document.tsx              HTML shell; applies the saved theme before paint
  routes/                   index (explorer) and 404
  components/explorer/      explorer UI (address bar, toolbar, sidebar, file list, panes, menus)
  components/modals/        confirm + file preview/editor
  primitives/               create* primitives (ported from the React hooks)
  routes/api/files/         streaming upload (PUT) and download (GET, ranges) routes
  services/                 client file service (RPC wrapper, uploads, pins), toasts, theme
  server/                   server functions (files.ts, session.ts, system.ts), auth
  server/fs/                file service: sandbox, trash, zip, pins/recent state
  middleware.ts             redirects signed-out page requests to /login, serves routes/api
  types/                    shared types
```

## Configuration

Set in the environment or in `.env` (see `.env.example`):

| Variable | Default | |
|---|---|---|
| `EXPLORER_PASSWORD` | — | **Required.** Login password; without it nothing can be accessed. |
| `EXPLORER_ROOT` | home directory | The only directory the explorer can see or change. |
| `EXPLORER_DATA_DIR` | `~/.local/share/cloud-explorer` | Trash, pins, recent items, session secret. |
| `EXPLORER_MAX_UPLOAD_MB` | 1024 | Largest single upload. |
| `EXPLORER_MAX_TEXT_MB` | 2 | Largest file opened in the text viewer/editor. |

Archive and listing limits are listed in `.env.example`.

## How it works

- **Item ids are paths** relative to `EXPLORER_ROOT` (`/`, `/var/log/syslog`). Every id from the
  client goes through `resolve()` in `src/server/fs/paths.ts`, which refuses `..`, paths outside
  the root (symlinks included) and the data directory.
- **Delete** moves items to a Trash in `EXPLORER_DATA_DIR`; restore puts them back (under a new
  name if the old one is taken). Delete Permanently / Empty Trash remove them for good.
- **Copy/move** never overwrite: a taken name becomes `name (2)`, or `name - Copy` when copying in
  place. Symlinks are copied as links and never followed when deleting or zipping.
- **Zip/unzip** use `yazl` / `yauzl`, with limits on entry count, size and compression ratio;
  unsafe entry paths and symlink entries are refused.
- **Auth**: a signed, HttpOnly, SameSite=Strict session cookie (7 days); failed logins are
  throttled. Changing the password signs everyone out. Serve it over HTTPS (e.g. behind a reverse
  proxy) when exposed to the internet.

System Health reports real host CPU, RAM, uptime and the disk usage of the root's volume.