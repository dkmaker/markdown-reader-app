import * as fs from "fs";
import * as path from "path";
import * as yaml from "js-yaml";
import { renderMarkdown } from "./markdown";

export interface TreeNode {
  name: string;
  type: "file" | "dir";
  path: string;
  children?: TreeNode[];
}

export interface IndexSection {
  section: string;
  files: { path: string; title: string; description: string }[];
}

function prettyName(filename: string): string {
  let name = filename.replace(/\.md$/i, "");
  // Keep numeric prefixes but clean up the separator: "01-foo" → "01. Foo"
  const numMatch = name.match(/^(\d+)[-_]\s*(.*)/);
  if (numMatch) {
    const num = numMatch[1].replace(/^0+/, "") || "0";
    let rest = numMatch[2].replace(/[-_]/g, " ");
    rest = rest.charAt(0).toUpperCase() + rest.slice(1);
    return num + ". " + rest;
  }
  name = name.replace(/[-_]/g, " ");
  name = name.charAt(0).toUpperCase() + name.slice(1);
  return name;
}

export function buildTree(dir: string, rel: string = ""): TreeNode[] {
  const entries: TreeNode[] = [];
  let items: fs.Dirent[];
  try {
    items = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return entries;
  }

  items.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });

  for (const item of items) {
    if (item.name.startsWith(".")) continue;
    if (item.name === "node_modules") continue;
    const fullPath = path.join(dir, item.name);
    const relPath = path.join(rel, item.name);
    if (item.isDirectory()) {
      const children = buildTree(fullPath, relPath);
      if (children.length > 0) {
        entries.push({
          name: prettyName(item.name),
          type: "dir",
          path: relPath,
          children,
        });
      }
    } else if (item.name.endsWith(".md")) {
      entries.push({
        name: prettyName(item.name),
        type: "file",
        path: relPath,
      });
    }
  }
  return entries;
}

function extractSummary(filePath: string): { title: string; description: string } | null {
  let raw: string;
  try {
    raw = fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
  const lines = raw.split("\n");
  let title: string | null = null;
  let description: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!title && /^#{1,3}\s+/.test(trimmed)) {
      title = trimmed.replace(/^#+\s+/, "");
      continue;
    }
    if (
      title &&
      !description &&
      trimmed.length > 0 &&
      !trimmed.startsWith("#") &&
      !trimmed.startsWith("```") &&
      !trimmed.startsWith("---") &&
      !trimmed.startsWith("| ") &&
      !trimmed.startsWith("> ")
    ) {
      description = trimmed.length > 200 ? trimmed.slice(0, 200) + "…" : trimmed;
      break;
    }
  }

  return {
    title: title || path.basename(filePath, ".md"),
    description: description || "",
  };
}

export function buildIndex(dir: string, rel: string = ""): IndexSection[] {
  const sections: IndexSection[] = [];
  let items: fs.Dirent[];
  try {
    items = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return sections;
  }

  items.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });

  const files: { path: string; title: string; description: string }[] = [];
  for (const item of items) {
    if (item.name.startsWith(".")) continue;
    if (item.name === "node_modules") continue;
    const fullPath = path.join(dir, item.name);
    const relPath = path.join(rel, item.name);
    if (item.isDirectory()) {
      const sub = buildIndex(fullPath, relPath);
      sections.push(...sub);
    } else if (item.name.endsWith(".md")) {
      const summary = extractSummary(fullPath);
      if (summary) {
        files.push({ path: relPath, ...summary });
      }
    }
  }

  if (files.length > 0) {
    sections.unshift({ section: rel || "Root", files });
  }
  return sections;
}

function parseFrontmatter(raw: string): { frontmatter: Record<string, any> | null; body: string } {
  if (!raw.startsWith("---")) return { frontmatter: null, body: raw };
  const endIdx = raw.indexOf("\n---", 3);
  if (endIdx === -1) return { frontmatter: null, body: raw };

  const yamlBlock = raw.substring(4, endIdx).trim();
  const body = raw.substring(endIdx + 4).trimStart();

  try {
    const parsed = yaml.load(yamlBlock);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return { frontmatter: parsed as Record<string, any>, body };
    }
  } catch {
    // Invalid YAML, skip
  }

  return { frontmatter: null, body };
}

export function readFile(folder: string, filePath: string): { html: string; raw: string; frontmatter: Record<string, any> | null } | null {
  const abs = path.resolve(folder, filePath);
  if (!abs.startsWith(path.resolve(folder))) return null;
  if (!fs.existsSync(abs)) return null;
  const raw = fs.readFileSync(abs, "utf8");
  const { frontmatter, body } = parseFrontmatter(raw);
  const html = renderMarkdown(body);
  return { html, raw, frontmatter };
}

export function resolveFilePath(folder: string, filePath: string): string | null {
  const abs = path.resolve(folder, filePath);
  if (!abs.startsWith(path.resolve(folder))) return null;
  return abs;
}
