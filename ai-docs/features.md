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
- **In-memory File Store**: `src/server/file-store.ts`, one instance per process (survives dev HMR).
- **Solid Primitives**: `createNavigation`, `createSelection`, `createFileSystem`, `createClipboard`, etc. in `src/primitives/` (ported from the React hooks).
- **Fine-grained Reactivity**: signals/stores instead of React state; no memoization needed.

## 📂 File Operations

- **Creation & Renaming**: Folder/file creation and inline F2 renaming.
- **Clipboard**: Copy/Cut/Paste.
- **Delete & Trash**: Safe deletion with restore; Trash reachable from the sidebar.
- **Drag and Drop**: Internal file moving via drag gestures; drop files from the OS to upload.
- **Mock Zip/Unzip**: Compression and extraction support.
- **Quick Access Pinning**: Right-click any folder to pin/unpin it (sidebar updates immediately).
