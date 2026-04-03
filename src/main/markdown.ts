import MarkdownIt from "markdown-it";
import taskLists from "markdown-it-task-lists";

const md = MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: true,
}).use(taskLists, { enabled: false, label: true });

// Prevent linkify from treating .md as a valid TLD
// (otherwise "SYS-system-description.md" becomes http://sys-system-description.md/)
md.linkify.tlds(".md", false);

/**
 * Pre-process: escape mid-word underscores (e.g. RESEARCH_REVIEW)
 * so markdown-it doesn't treat them as emphasis markers.
 * Skip fenced code blocks and inline code spans.
 */
function escapeMiddleUnderscores(src: string): string {
  const lines = src.split("\n");
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (/^(    |\t)/.test(lines[i])) continue;

    const codeSpans: string[] = [];
    let line = lines[i].replace(/`[^`]*`/g, (m) => {
      codeSpans.push(m);
      return "\x00CODE" + (codeSpans.length - 1) + "\x00";
    });

    let prev: string;
    do {
      prev = line;
      line = line.replace(/([a-zA-Z0-9])_([a-zA-Z0-9])/g, "$1\\_$2");
    } while (line !== prev);

    line = line.replace(/\x00CODE(\d+)\x00/g, (_, idx) => codeSpans[parseInt(idx)]);
    lines[i] = line;
  }
  return lines.join("\n");
}

const origRender = md.render.bind(md);
md.render = function (src: string, env?: any): string {
  return origRender(escapeMiddleUnderscores(src), env);
};

export function renderMarkdown(raw: string): string {
  return md.render(raw);
}
