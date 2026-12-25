/**
 * Open Graph preview images (1200×630) for every docs page: /og/<page-id>.jpg.
 * They are what Discord, Telegram, Slack, X… show when someone pastes a link.
 */
import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { clip } from "../../../cli/lib/files.mjs";

const WIDTH = 1200;
const HEIGHT = 630;
const ACCENT = "#2aa3ef";
const FONT = "'Inter Variable', Inter, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
const MONO = "'JetBrains Mono Variable', 'JetBrains Mono', Consolas, 'DejaVu Sans Mono', monospace";
const DEFAULT_DESCRIPTION = "A powerful library for interacting with the Telegram Bot API";

const SECTIONS: Record<string, string> = {
  "classes": "Class",
  "interfaces": "Interface",
  "types": "Type",
  "enums": "Enum",
  "functions": "Function",
  "constants": "Constant",
  "namespaces": "Namespace",
  "telegram": "Telegram Bot API",
  "telegram-types": "Telegram Types",
  "formatters": "Formatters",
  "collection": "Collection",
  "guides": "Guide",
  "cookbook": "Cookbook",
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Greedy word wrap by an approximate character width; the last line gets "…" when cut. */
function wrap(text: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= maxChars || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  const cut = lines.length > maxLines;
  const kept = lines.slice(0, maxLines).map((l) => clip(l, maxChars));
  if (cut) kept[maxLines - 1] = kept[maxLines - 1].replace(/[\s,.;:]*\S*$/, "") + "…";
  return kept;
}

/** "api/classes/animation" → "API Reference · Class"; "guides/cli" → "Guide". */
function sectionOf(id: string): string {
  const parts = id.split("/");
  if (parts[0] === "api") return parts.length <= 1 ? "API Reference" : `API Reference · ${SECTIONS[parts[1]] ?? parts[1]}`;
  if (parts[0] === "packages") return parts.length <= 1 ? "Packages" : `Packages · ${SECTIONS[parts[1]] ?? parts[1]}`;
  return SECTIONS[parts[0]] ?? "Documentation";
}

/** Everything that is the same on every image, rasterised once. */
let background: Promise<Buffer> | undefined; // decoded RGB pixels
const getBackground = () =>
  (background ??= (async () => {
    // Read from the project root: after bundling, import.meta.url points into dist/.prerender.
    const mark = await sharp(fs.readFileSync(path.join(process.cwd(), "src", "assets", "mark.webp")))
      .resize(96, 96)
      .png()
      .toBuffer();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b1220"/>
      <stop offset="1" stop-color="#0d1b2e"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.92" cy="0.05" r="0.75">
      <stop offset="0" stop-color="${ACCENT}" stop-opacity="0.45"/>
      <stop offset="1" stop-color="${ACCENT}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M40 0H0V40" fill="none" stroke="#ffffff" stroke-opacity="0.04" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect width="100%" height="100%" fill="url(#grid)"/>
  <rect width="100%" height="100%" fill="url(#glow)"/>
  <rect x="0" y="0" width="12" height="${HEIGHT}" fill="${ACCENT}"/>
  <image xlink:href="data:image/png;base64,${mark.toString("base64")}" x="80" y="64" width="72" height="72"/>
  <text x="170" y="112" font-family="${FONT}" font-size="36" font-weight="700" fill="#ffffff">Telegramsjs</text>
  <line x1="80" y1="${HEIGHT - 96}" x2="${WIDTH - 80}" y2="${HEIGHT - 96}" stroke="#ffffff" stroke-opacity="0.1"/>
  <text x="80" y="${HEIGHT - 52}" font-family="${MONO}" font-size="26" fill="#7f93ad">${new URL(import.meta.env.SITE).host}</text>
  <text x="${WIDTH - 80}" y="${HEIGHT - 52}" text-anchor="end" font-family="${FONT}" font-size="26" fill="#7f93ad">Telegram Bot API for Node.js</text>
</svg>`;
    return sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
  })());

async function render(title: string, description: string, section: string): Promise<Buffer> {
  // Long qualified names (RichMessageButton.SwitchInline…) break after a dot instead of being cut.
  const parts = title.split(/(?<=\.)(?=\S)/);
  const longest = Math.max(...parts.map((p) => p.length));
  const fit = Math.max(title.length > 22 || parts.length > 1 ? longest : title.length, Math.ceil(title.length / 2));
  const titleSize = fit > 30 ? 54 : fit > 24 ? 60 : fit > 18 ? 72 : 88;
  const maxChars = Math.floor(1900 / titleSize);
  const titleLines =
    parts.length > 1 && title.length > maxChars
      ? parts
          .reduce<string[]>((lines, part) => {
            const last = lines[lines.length - 1];
            if (last !== undefined && (last + part).length <= maxChars) lines[lines.length - 1] = last + part;
            else lines.push(part);
            return lines;
          }, [])
          .slice(0, 2)
      : wrap(title, maxChars, 2);
  const descLines = wrap(description, 52, 3);
  const titleTop = 290 - (titleLines.length - 1) * titleSize * 0.5;
  const descTop = titleTop + (titleLines.length - 1) * titleSize * 1.1 + 72;

  // Only the per-page text: a transparent layer over the cached background.
  const text = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <text x="${WIDTH - 80}" y="112" text-anchor="end" font-family="${MONO}" font-size="26" fill="${ACCENT}">${esc(section)}</text>
  ${titleLines
    .map(
      (l, i) =>
        `<text x="80" y="${titleTop + i * titleSize * 1.1}" font-family="${FONT}" font-size="${titleSize}" font-weight="800" fill="#ffffff">${esc(l)}</text>`,
    )
    .join("\n  ")}
  ${descLines
    .map((l, i) => `<text x="80" y="${descTop + i * 44}" font-family="${FONT}" font-size="32" fill="#a9b8cc">${esc(l)}</text>`)
    .join("\n  ")}
</svg>`;
  return sharp(await getBackground(), { raw: { width: WIDTH, height: HEIGHT, channels: 3 } })
    .composite([{ input: Buffer.from(text) }])
    .jpeg({ quality: 86, chromaSubsampling: "4:4:4" })
    .toBuffer();
}

export const getStaticPaths = (async () => {
  const docs = await getCollection("docs");
  return docs.map((entry) => ({
    params: { slug: entry.id || "index" },
    props: { id: entry.id, title: entry.data.title, description: entry.data.description ?? "" },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { id, title, description } = props as { id: string; title: string; description: string };
  const home = !id || id === "index";
  const jpg = await render(home ? "Telegramsjs" : title, description || DEFAULT_DESCRIPTION, home ? "Documentation" : sectionOf(id));
  return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg" } });
};
