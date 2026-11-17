# Implemented Features

## 🖥️ UI & UX

- **Windows 11 Aesthetics**: Fluent design language, rounded corners, and subtle shadows.
- **Improved Dark Mode**: Theme driven by semantic CSS variables; saved choice applied before first paint.
- **Responsive Layout**: Adaptive sidebar and toolbar for all devices.
- **View Modes**: Grid, List, and Details view with sortable headers.
- **Multi-select Lasso**: Reliable desktop mouse drag selection box.
- **Multi-select Overlay**: Floating action bar for bulk operations.
- **Sidebar File Tree**: Hierarchical, recursive folder navigation.
- **System Information Dashboard**: Live host CPU, RAM, disk, and uptime.

## 🏗️ Architecture

- **SolidStart 2 + Nitro**: SSR app shell; data loads on the client after hydration.
- **Server Functions**: `"use server"` RPCs in `src/server/files.ts` and `src/server/system.ts` (replaces the Hono `/api/files` and `/api/system` routes).
- **Real File Service**: `src/server/fs/` works on disk, sandboxed to `EXPLORER_ROOT` (no `..`, no symlink escapes).
- **Streaming API routes**: `/api/files/upload` (PUT, raw body) and `/api/files/download` (GET, byte ranges).
- **Password Auth**: signed HttpOnly session cookie, login throttling, page middleware + per-RPC checks.
- **Solid Primitives**: `createNavigation`, `createSelection`, `createFileSystem`, `createClipboard`, etc. in `src/primitives/` (ported from the React hooks).
- **Fine-grained Reactivity**: signals/stores instead of React state; no memoization needed.

## 📂 File Operations

- **Creation & Renaming**: Folder/file creation and inline F2 renaming.
- **Clipboard**: Copy/Cut/Paste.
- **Delete & Trash**: Deletes go to an on-disk Trash with restore; Delete Permanently / Empty Trash.
- **Drag and Drop**: Internal file moving via drag gestures; drop files from the OS to upload.
- **Zip/Unzip**: Real archives with size, entry-count and zip-bomb limits; unsafe entries refused.
- **Upload/Download**: Streamed to and from disk; previews for text, images, video and audio.
- **Text Editing**: Open and save text/code files (binary files detected).
- **Permissions**: View and change modes (chmod), optionally recursive.
- **Error Toasts**: Failed operations show a message; an expired session returns to the login page.
- **Quick Access Pinning**: Right-click any folder to pin/unpin it; pins and Recent persist on the server and follow renames/moves.
