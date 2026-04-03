import { ipcMain, dialog, BrowserWindow, app, Menu, shell } from "electron";
import * as path from "path";
import * as fs from "fs";
import * as os from "os";
import * as chokidar from "chokidar";
import { buildTree, buildIndex, readFile } from "./file-tree";
import { getRecentFolders, addRecentFolder, removeRecentFolder } from "./recent-folders";
import { createWindow, setWindowWatcher } from "./window";

export function setupIpcHandlers(): void {
  // Window controls
  ipcMain.on("window-minimize", (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize();
  });

  ipcMain.on("window-maximize", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) {
      win.isMaximized() ? win.unmaximize() : win.maximize();
    }
  });

  ipcMain.on("window-close", (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close();
  });

  ipcMain.handle("window-is-maximized", (event) => {
    return BrowserWindow.fromWebContents(event.sender)?.isMaximized() ?? false;
  });

  // Folder picker
  ipcMain.handle("open-folder-dialog", async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return null;
    const result = await dialog.showOpenDialog(win, {
      properties: ["openDirectory"],
      title: "Select Markdown Folder",
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  // Recent folders
  ipcMain.handle("get-recent-folders", () => {
    return getRecentFolders();
  });

  ipcMain.handle("add-recent-folder", (_event, folderPath: string) => {
    return addRecentFolder(folderPath);
  });

  ipcMain.handle("remove-recent-folder", (_event, folderPath: string) => {
    return removeRecentFolder(folderPath);
  });

  // File tree
  ipcMain.handle("get-tree", (_event, folder: string) => {
    return buildTree(folder);
  });

  // Index
  ipcMain.handle("get-index", (_event, folder: string) => {
    return buildIndex(folder);
  });

  // File content
  ipcMain.handle("get-file", (_event, folder: string, filePath: string) => {
    return readFile(folder, filePath);
  });

  // Check if file exists
  ipcMain.handle("file-exists", (_event, folder: string, filePath: string) => {
    const abs = path.resolve(folder, filePath);
    if (!abs.startsWith(path.resolve(folder))) return false;
    return fs.existsSync(abs);
  });

  // Open external URL in default browser
  ipcMain.handle("open-external", (_event, url: string) => {
    shell.openExternal(url);
  });

  // Get platform
  ipcMain.handle("get-platform", () => {
    return process.platform;
  });

  // Start watching a folder for a specific window
  ipcMain.handle("watch-folder", (event, folder: string) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;

    const watcher = chokidar.watch(folder, {
      ignored: [/node_modules/, /(^|[\/\\])\../],
      ignoreInitial: true,
      awaitWriteFinish: { stabilityThreshold: 150, pollInterval: 50 },
    });

    let debounceTimer: NodeJS.Timeout | null = null;

    watcher.on("all", (eventType: string, filePath: string) => {
      if (!filePath.endsWith(".md")) return;
      const rel = path.relative(folder, filePath).replace(/\\/g, "/");

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (win.isDestroyed()) return;
        win.webContents.send("file-changed", {
          type: eventType === "add" || eventType === "unlink" ? "tree" : "change",
          path: rel,
        });
      }, 200);
    });

    watcher.on("addDir", () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (win.isDestroyed()) return;
        win.webContents.send("file-changed", { type: "tree", path: "" });
      }, 300);
    });

    watcher.on("unlinkDir", () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (win.isDestroyed()) return;
        win.webContents.send("file-changed", { type: "tree", path: "" });
      }, 300);
    });

    setWindowWatcher(win.id, watcher);
    return true;
  });

  // New window
  ipcMain.handle("new-window", () => {
    createWindow();
  });

  // ─── Filesystem browser ─────────────────────────────────
  ipcMain.handle("browse-get-home", () => {
    return os.homedir();
  });

  ipcMain.handle("browse-list-dir", (_event, dirPath: string) => {
    try {
      const items = fs.readdirSync(dirPath, { withFileTypes: true });
      const dirs: { name: string; path: string }[] = [];
      for (const item of items) {
        if (item.name.startsWith(".")) continue;
        if (!item.isDirectory()) continue;
        dirs.push({
          name: item.name,
          path: path.join(dirPath, item.name),
        });
      }
      dirs.sort((a, b) => a.name.localeCompare(b.name));
      return { parent: path.dirname(dirPath), current: dirPath, dirs };
    } catch {
      return { parent: path.dirname(dirPath), current: dirPath, dirs: [] };
    }
  });

  ipcMain.handle("browse-has-markdown", (_event, dirPath: string) => {
    try {
      const items = fs.readdirSync(dirPath, { withFileTypes: true });
      return items.some(i => i.name.endsWith(".md"));
    } catch {
      return false;
    }
  });

  // ─── Zoom persistence ───────────────────────────────────
  const zoomStorePath = path.join(app.getPath("userData"), "zoom-level.json");

  ipcMain.handle("get-zoom-level", () => {
    try {
      if (fs.existsSync(zoomStorePath)) {
        const data = JSON.parse(fs.readFileSync(zoomStorePath, "utf8"));
        return typeof data.zoom === "number" ? data.zoom : 1.0;
      }
    } catch {}
    return 1.0;
  });

  ipcMain.handle("set-zoom-level", (_event, zoom: number) => {
    try {
      fs.writeFileSync(zoomStorePath, JSON.stringify({ zoom }));
    } catch (err) {
      console.error("Failed to save zoom:", err);
    }
  });

  // ─── Context menu for tree items ────────────────────────
  ipcMain.handle("show-tree-context-menu", (event, opts: { relativePath: string; fullPath: string; isFile?: boolean; isAlreadyOpen?: boolean }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;

    const items: Electron.MenuItemConstructorOptions[] = [];

    if (opts.isFile) {
      items.push({
        label: opts.isAlreadyOpen ? "Switch to Tab" : "Open in New Tab",
        click: () => {
          event.sender.send("context-menu-action", { action: "open-new-tab", text: opts.relativePath });
        },
      });
      items.push({ type: "separator" });
    }

    items.push(
      {
        label: "Copy Relative Path",
        click: () => {
          event.sender.send("context-menu-action", { action: "copy", text: opts.relativePath });
        },
      },
      {
        label: "Copy Full Path",
        click: () => {
          event.sender.send("context-menu-action", { action: "copy", text: opts.fullPath });
        },
      },
      { type: "separator" },
      {
        label: "Reveal in File Manager",
        click: () => {
          shell.showItemInFolder(opts.fullPath);
        },
      },
    );

    const menu = Menu.buildFromTemplate(items);
    menu.popup({ window: win });
  });

  // ─── Tab context menu ────────────────────────────────────
  ipcMain.handle("show-tab-context-menu", (event, opts: { tabId: string; isLocked: boolean; isSplit: boolean; tabCount: number }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;

    const items: Electron.MenuItemConstructorOptions[] = [];

    items.push({
      label: opts.isLocked ? "Unlock Tab" : "Lock Tab",
      click: () => {
        event.sender.send("context-menu-action", { action: "toggle-lock", text: opts.tabId });
      },
    });

    if (opts.tabCount >= 2) {
      items.push({
        label: opts.isSplit ? "Unsplit" : "Split View",
        click: () => {
          event.sender.send("context-menu-action", { action: "toggle-split", text: opts.tabId });
        },
      });
    }

    if (opts.tabCount > 1) {
      items.push({ type: "separator" });
      items.push({
        label: "Close Tab",
        click: () => {
          event.sender.send("context-menu-action", { action: "close-tab", text: opts.tabId });
        },
      });
    }

    const menu = Menu.buildFromTemplate(items);
    menu.popup({ window: win });
  });

  // ─── Content area context menu ──────────────────────────
  ipcMain.handle("show-content-context-menu", (event, opts: {
    hasSelection: boolean;
    selectedText: string;
    relativePath: string;
    fullPath: string;
    lineRef: string;
  }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;

    const items: Electron.MenuItemConstructorOptions[] = [];

    // Open in New Tab option for links
    if (opts.relativePath && !opts.hasSelection) {
      items.push({
        label: "Open in New Tab",
        click: () => {
          event.sender.send("context-menu-action", { action: "open-new-tab", text: opts.relativePath });
        },
      });
      items.push({ type: "separator" });
    }

    if (opts.hasSelection) {
      items.push({
        label: "Copy",
        click: () => {
          event.sender.send("context-menu-action", { action: "copy", text: opts.selectedText });
        },
      });

      const bt = "`";
      const fence = bt + bt + bt;
      const relRef = bt + opts.relativePath + ":" + opts.lineRef + bt + "\n" + fence + "md\n" + opts.selectedText + "\n" + fence;
      const fullRef = bt + opts.fullPath + ":" + opts.lineRef + bt + "\n" + fence + "md\n" + opts.selectedText + "\n" + fence;

      items.push({
        label: "Copy Reference (Relative Path)",
        click: () => {
          event.sender.send("context-menu-action", { action: "copy", text: relRef });
        },
      });
      items.push({
        label: "Copy Reference (Full Path)",
        click: () => {
          event.sender.send("context-menu-action", { action: "copy", text: fullRef });
        },
      });
    } else {
      items.push(
        { role: "copy" },
        { role: "selectAll" },
      );
    }

    const menu = Menu.buildFromTemplate(items);
    menu.popup({ window: win });
  });
}
