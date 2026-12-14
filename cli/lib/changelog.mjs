import fs from "node:fs";
import path from "node:path";
import { findExisting, yamlStr } from "./files.mjs";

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

const plain = (s) => s.replace(/\*\*|__/g, "").trim();

/** `configured` path(s), else CHANGELOG.md next to `dir` or inside it. */
function resolveChangelog(cwd, configured, dir) {
  return findExisting(cwd, [configured, dir && `${dir}/../CHANGELOG.md`, dir && `${dir}/CHANGELOG.md`].flat(), "file");
}

/** github.com/<owner>/<repo>/blob/<branch>/<file> → raw.githubusercontent.com/<owner>/<repo>/<branch>/<file> */
const rawUrl = (url) =>
  url?.replace(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\//, "https://raw.githubusercontent.com/$1/$2/") ?? null;

/**
 * When no CHANGELOG.md sits next to the typings (CI and Cloudflare builds install telegramsjs from npm,
 * which does not ship it), download it from `changelogUrl` into node_modules/.cache/tsdocs/.
 */
async function fetchChangelog(config, dir) {
  if (config.changelogPage === false || resolveChangelog(config.cwd, config.changelog, dir)) return null;
  const url = rawUrl(config.changelogUrl);
  if (!url?.startsWith("https://raw.githubusercontent.com/")) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const file = path.join(config.cwd, "node_modules", ".cache", "tsdocs", "CHANGELOG.md");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, await res.text());
    return file;
  } catch {
    return null;
  }
}

/**
 * Turn the library's CHANGELOG.md into a Starlight page:
 * `# **4.16.0 - (2026-12-10)**` → `## 4.16.0` + date, `## **Features**` → `### ✨ Features`,
 * and `**ClassName:**` prefixes become links to the API pages.
 */
function renderChangelog(source, { link, packageName, githubUrl } = {}) {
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
  return `---\ntitle: Changelog\ndescription: ${yamlStr(description)}\neditUrl: ${githubUrl ? yamlStr(githubUrl) : false}\n---\n\n${intro}\n${body}\n`;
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
function placeholderChangelog(githubUrl) {
  return (
    `---\ntitle: Changelog\ndescription: "Release notes for telegramsjs."\neditUrl: false\n---\n\n` +
    `The changelog was not found next to the typings when this site was built.\n\n` +
    (githubUrl ? `Read it on GitHub: [CHANGELOG.md](${githubUrl}).\n` : "")
  );
}

export { resolveChangelog, fetchChangelog, renderChangelog, placeholderChangelog };
