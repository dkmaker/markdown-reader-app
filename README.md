# Markdown Reader App

A minimal, zen Electron desktop app for reading markdown files with live reload.

![Electron](https://img.shields.io/badge/Electron-41-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue) ![License](https://img.shields.io/badge/License-ISC-green)

## Features

- **Frameless zen UI** — minimal titlebar, no distractions
- **In-app folder browser** — browse and open folders without OS dialogs
- **Live reload** — files update instantly when saved on disk
- **Sidebar file tree** — resizable, collapsible, with drag handle
- **Tabs** — right-click files/links to open in new tab
- **Split view** — right-click a tab → "Split View" for side-by-side reading
- **Tab locking** — lock a tab so navigation goes to unlocked tabs instead
- **Persistent zoom** — Ctrl+/- to zoom, persists across restarts
- **Recent folders** — quick access to previously opened folders
- **YAML frontmatter** — collapsible metadata tree at the top of documents
- **Syntax highlighting** — code blocks with highlight.js (light/dark themes)
- **Mermaid diagrams** — rendered inline
- **Collapsible headings** — click any heading to collapse its section
- **Copy reference** — Ctrl+C copies a formatted reference with file path and line numbers
- **Context menus** — copy relative/full paths, reveal in file manager, open in new tab
- **External links** — http/https links open in your default browser
- **Multi-window** — Ctrl+N for independent windows
- **Cross-platform** — works on Linux, macOS, and Windows

## Quick Start

```bash
# Install dependencies
npm install

# Build and run
npm start
```

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `b` | Toggle sidebar |
| `i` | Show index |
| `Ctrl+O` | Browse folders |
| `Ctrl+N` | New window |
| `Ctrl++` | Zoom in |
| `Ctrl+-` | Zoom out |
| `Ctrl+0` | Reset zoom |
| `Ctrl+C` | Copy reference (with selection in article) |
| `Escape` | Close folder browser |

## Architecture

```
src/
├── main/           # Electron main process
│   ├── main.ts           # App entry, menus, lifecycle
│   ├── window.ts         # BrowserWindow creation, watcher management
│   ├── ipc-handlers.ts   # All IPC: file ops, dialogs, context menus
│   ├── file-tree.ts      # File tree, index, frontmatter parsing
│   ├── markdown.ts       # markdown-it rendering with plugins
│   └── recent-folders.ts # Recent folders persistence
├── preload/
│   └── preload.ts        # Typed contextBridge API
├── renderer/
│   └── index.html        # Full UI (HTML + CSS + JS)
└── types.d.ts            # Module declarations
```

## Tech Stack

- **Electron 41** — Chromium M146, Node 24
- **TypeScript 5.8** — strict mode
- **markdown-it** — markdown rendering with task lists
- **js-yaml** — YAML frontmatter parsing
- **chokidar 3.6** — file watching (CJS-compatible)
- **highlight.js** — syntax highlighting (CDN)
- **mermaid** — diagram rendering (CDN)

## Cross-Platform

| Platform | Window Style |
|----------|-------------|
| macOS | `titleBarStyle: 'hiddenInset'` — native traffic lights |
| Windows | `frame: false` — custom HTML controls |
| Linux | `frame: false` — custom HTML controls, Wayland CSD support |

## License

ISC
