import * as fs from "fs";
import * as path from "path";
import { app } from "electron";

export interface RecentFolder {
  path: string;
  name: string;
  lastOpened: string; // ISO date
}

const MAX_RECENT = 20;

function getStorePath(): string {
  return path.join(app.getPath("userData"), "recent-folders.json");
}

export function getRecentFolders(): RecentFolder[] {
  const storePath = getStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const data = JSON.parse(fs.readFileSync(storePath, "utf8"));
      return Array.isArray(data) ? data : [];
    }
  } catch {
    // Corrupted file, return empty
  }
  return [];
}

export function addRecentFolder(folderPath: string): RecentFolder[] {
  const folders = getRecentFolders();
  
  // Remove if already exists
  const filtered = folders.filter(f => f.path !== folderPath);
  
  // Add to front
  filtered.unshift({
    path: folderPath,
    name: path.basename(folderPath),
    lastOpened: new Date().toISOString(),
  });

  // Trim to max
  const trimmed = filtered.slice(0, MAX_RECENT);

  // Save
  const storePath = getStorePath();
  try {
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    fs.writeFileSync(storePath, JSON.stringify(trimmed, null, 2));
  } catch (err) {
    console.error("Failed to save recent folders:", err);
  }

  return trimmed;
}

export function removeRecentFolder(folderPath: string): RecentFolder[] {
  const folders = getRecentFolders().filter(f => f.path !== folderPath);
  const storePath = getStorePath();
  try {
    fs.writeFileSync(storePath, JSON.stringify(folders, null, 2));
  } catch (err) {
    console.error("Failed to save recent folders:", err);
  }
  return folders;
}
