import { BrowserWindow } from "electron";
import * as path from "path";
import { FSWatcher } from "chokidar";

// Track watchers per window for cleanup
const windowWatchers = new Map<number, FSWatcher>();

export function setWindowWatcher(winId: number, watcher: FSWatcher): void {
  // Clean up existing watcher for this window
  const existing = windowWatchers.get(winId);
  if (existing) {
    existing.close();
  }
  windowWatchers.set(winId, watcher);
}

export function cleanupWindowWatcher(winId: number): void {
  const watcher = windowWatchers.get(winId);
  if (watcher) {
    watcher.close();
    windowWatchers.delete(winId);
  }
}

export function createWindow(): BrowserWindow {
  const isMac = process.platform === "darwin";

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 600,
    minHeight: 400,
    // macOS: use hiddenInset for native traffic lights; Windows/Linux: fully frameless
    frame: isMac ? true : false,
    titleBarStyle: isMac ? "hiddenInset" : undefined,
    backgroundColor: "#1a1a1a",
    webPreferences: {
      preload: path.join(__dirname, "..", "preload", "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(__dirname, "..", "renderer", "index.html"));

  // Cleanup watcher when window closes
  win.on("closed", () => {
    cleanupWindowWatcher(win.id);
  });

  return win;
}
