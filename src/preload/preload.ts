import { contextBridge, ipcRenderer } from "electron";

export interface ElectronAPI {
  // Window controls
  windowMinimize: () => void;
  windowMaximize: () => void;
  windowClose: () => void;
  windowIsMaximized: () => Promise<boolean>;

  // Folder operations
  openFolderDialog: () => Promise<string | null>;
  getRecentFolders: () => Promise<{ path: string; name: string; lastOpened: string }[]>;
  addRecentFolder: (folderPath: string) => Promise<{ path: string; name: string; lastOpened: string }[]>;
  removeRecentFolder: (folderPath: string) => Promise<{ path: string; name: string; lastOpened: string }[]>;

  // Filesystem browser
  browseGetHome: () => Promise<string>;
  browseListDir: (dirPath: string) => Promise<{ parent: string; current: string; dirs: { name: string; path: string }[] }>;
  browseHasMarkdown: (dirPath: string) => Promise<boolean>;

  // File operations
  fileExists: (folder: string, filePath: string) => Promise<boolean>;
  getTree: (folder: string) => Promise<any[]>;
  getIndex: (folder: string) => Promise<any[]>;
  getFile: (folder: string, filePath: string) => Promise<{ html: string; raw: string } | null>;

  // Watch
  watchFolder: (folder: string) => Promise<boolean>;
  onFileChanged: (callback: (data: { type: string; path: string }) => void) => void;

  // Zoom
  getZoomLevel: () => Promise<number>;
  setZoomLevel: (zoom: number) => Promise<void>;

  // Context menu
  showTreeContextMenu: (opts: { relativePath: string; fullPath: string; isFile?: boolean; isAlreadyOpen?: boolean }) => Promise<void>;
  showTabContextMenu: (opts: { tabId: string; isLocked: boolean; isSplit: boolean; tabCount: number }) => Promise<void>;
  showContentContextMenu: (opts: { hasSelection: boolean; selectedText: string; relativePath: string; fullPath: string; lineRef: string }) => Promise<void>;
  onContextMenuAction: (callback: (data: { action: string; text: string }) => void) => void;

  // Misc
  openExternal: (url: string) => Promise<void>;
  getPlatform: () => Promise<string>;
  newWindow: () => Promise<void>;
  onTriggerOpenFolder: (callback: () => void) => void;
}

const api: ElectronAPI = {
  windowMinimize: () => ipcRenderer.send("window-minimize"),
  windowMaximize: () => ipcRenderer.send("window-maximize"),
  windowClose: () => ipcRenderer.send("window-close"),
  windowIsMaximized: () => ipcRenderer.invoke("window-is-maximized"),

  openFolderDialog: () => ipcRenderer.invoke("open-folder-dialog"),
  getRecentFolders: () => ipcRenderer.invoke("get-recent-folders"),
  addRecentFolder: (folderPath: string) => ipcRenderer.invoke("add-recent-folder", folderPath),
  removeRecentFolder: (folderPath: string) => ipcRenderer.invoke("remove-recent-folder", folderPath),

  browseGetHome: () => ipcRenderer.invoke("browse-get-home"),
  browseListDir: (dirPath: string) => ipcRenderer.invoke("browse-list-dir", dirPath),
  browseHasMarkdown: (dirPath: string) => ipcRenderer.invoke("browse-has-markdown", dirPath),

  fileExists: (folder: string, filePath: string) => ipcRenderer.invoke("file-exists", folder, filePath),
  getTree: (folder: string) => ipcRenderer.invoke("get-tree", folder),
  getIndex: (folder: string) => ipcRenderer.invoke("get-index", folder),
  getFile: (folder: string, filePath: string) => ipcRenderer.invoke("get-file", folder, filePath),

  watchFolder: (folder: string) => ipcRenderer.invoke("watch-folder", folder),
  onFileChanged: (callback: (data: { type: string; path: string }) => void) => {
    ipcRenderer.on("file-changed", (_event, data) => callback(data));
  },

  getZoomLevel: () => ipcRenderer.invoke("get-zoom-level"),
  setZoomLevel: (zoom: number) => ipcRenderer.invoke("set-zoom-level", zoom),

  showTreeContextMenu: (opts: { relativePath: string; fullPath: string }) =>
    ipcRenderer.invoke("show-tree-context-menu", opts),
  showTabContextMenu: (opts: { tabId: string; isLocked: boolean; isSplit: boolean; tabCount: number }) =>
    ipcRenderer.invoke("show-tab-context-menu", opts),
  showContentContextMenu: (opts: { hasSelection: boolean; selectedText: string; relativePath: string; fullPath: string; lineRef: string }) =>
    ipcRenderer.invoke("show-content-context-menu", opts),
  onContextMenuAction: (callback: (data: { action: string; text: string }) => void) => {
    ipcRenderer.on("context-menu-action", (_event, data) => callback(data));
  },

  openExternal: (url: string) => ipcRenderer.invoke("open-external", url),
  getPlatform: () => ipcRenderer.invoke("get-platform"),
  newWindow: () => ipcRenderer.invoke("new-window"),
  onTriggerOpenFolder: (callback: () => void) => {
    ipcRenderer.on("trigger-open-folder", () => callback());
  },
};

contextBridge.exposeInMainWorld("electronAPI", api);
