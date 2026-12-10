import fs from "node:fs";
import path from "node:path";

const SECTION_EMOJI = {
  "updates": "🔄",
  "features": "✨",
  "bug fixes": "🐛",
  "fixes": "🐛",
  "breaking changes": "⚠️",
  "typings": "🧩",
  "refactor": "♻️",
  "performance": "⚡",
  "documentation": "📝",
  "deprecations": "🗑️",
};

const yamlStr = (s) => JSON.stringify(String(s));
const plain = (s) => s.replace(/\*\*|__/g, "").trim();

/** Where the changelog comes from: `changelog` in the config, else CHANGELOG.md next to typings/. */
export function resolveChangelog(config, inputDir) {
  const candidates = [].concat(config.changelog ?? []).map((c) => path.resolve(config.cwd, c));
  if (inputDir) candidates.push(path.join(path.dirname(inputDir), "CHANGELOG.md"), path.join(inputDir, "CHANGELOG.md"));
  return candidates.find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) ?? null;
}

/**
 * Turn the library's CHANGELOG.md into a Starlight page:
 * `# **4.16.0 - (2026-12-10)**` → `## 4.16.0` + date, `## **Features**` → `### ✨ Features`,
 * and `**ClassName:**` prefixes become links to the API pages.
 */
export function renderChangelog(source, { link, packageName, githubUrl } = {}) {
  const lines = source.replace(/\r/g, "").split("\n");
  const out = [];
  let inCode = false;
  let versions = 0;
  let latest = null;

  for (const line of lines) {
    if (/^\s*```/.test(line)) inCode = !inCode;
    if (inCode || /^\s*```/.test(line)) {
      out.push(line);
      continue;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      const text = plain(h[2]);
      if (h[1].length === 1 && /^changelog$/i.test(text)) continue;
      const ver = /^v?(\d+\.\d+\.\d+[\w.-]*)\s*(?:[-–—]\s*\(?\s*([\d-]{8,10})\s*\)?)?/.exec(text);
      if (ver) {
        versions++;
        latest ??= { version: ver[1], date: ver[2] };
        out.push(`## ${ver[1]}`, "");
        if (ver[2])
          out.push(`<p class="tsd-changelog-date">${ver[2]}${versions === 1 ? ' <span class="tsd-badge">latest</span>' : ""}</p>`);
        continue;
      }
      const emoji = SECTION_EMOJI[text.toLowerCase()];
      out.push(`### ${emoji ? emoji + " " : ""}${text}`);
      continue;
    }
    if (/^\s*---+\s*$/.test(line)) continue; // versions are already separated by headings
    out.push(link ? linkPrefixes(line, link) : line);
  }

  const description = latest
    ? `Release notes for ${packageName ?? "the library"} — latest ${latest.version}${latest.date ? ` (${latest.date})` : ""}.`
    : `Release notes for ${packageName ?? "the library"}.`;
  const intro = githubUrl ? `All notable changes to the library. Source: [CHANGELOG.md on GitHub](${githubUrl}).\n` : "";
  const body = out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return `---\ntitle: Changelog\ndescription: ${yamlStr(description)}\neditUrl: false\n---\n\n${intro}\n${body}\n`;
}

/** `- **Chat / ChatMember:** text` → each name links to its API page when one exists. */
function linkPrefixes(line, link) {
  return line.replace(/^(\s*(?:[-*+]|\d+\.)\s+)\*\*([^*]+?):\*\*/, (whole, bullet, names) => {
    const parts = names.split(/\s*\/\s*/);
    const linked = parts.map((n) => {
      const href = /^[A-Z][\w.]*$/.test(n) ? link(n) : null;
      return href ? `[${n}](${href})` : n;
    });
    if (!linked.some((l, i) => l !== parts[i])) return whole;
    return `${bullet}**${linked.join(" / ")}:**`;
  });
}

/** Page shown when no CHANGELOG.md was found. */
export function placeholderChangelog(githubUrl) {
  return (
    `---\ntitle: Changelog\ndescription: "Release notes for telegramsjs."\neditUrl: false\n---\n\n` +
    `The changelog was not found next to the typings when this site was built.\n\n` +
    (githubUrl ? `Read it on GitHub: [CHANGELOG.md](${githubUrl}).\n` : "")
  );
}
