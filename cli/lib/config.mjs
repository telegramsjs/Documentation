import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const CONFIG_FILES = ["tsdocs.config.mjs", "tsdocs.config.js", "tsdocs.config.json"];

const DEFAULTS = {
  input: ["../telegramsjs/typings", "./typings", "node_modules/telegramsjs/typings"],
  outDir: "src/content/docs/api",
  basePath: "api",
  siteBase: "/",
  dataDir: "src/generated",
  lang: "en",
  sourceUrl: "https://github.com/Telegramsjs/telegramsjs/blob/main/typings/{file}#L{line}",
  groupLabels: { telegram: "Telegram Bot API" },
  includeInternal: true,
  collapsed: true,
  externalLinks: {
    "@telegram.ts/types": (name) => `https://core.telegram.org/bots/api#${name.toLowerCase()}`,
  },
  // Library changelog → /changelog/. By default CHANGELOG.md next to the typings folder is used.
  changelog: [],
  changelogPage: "changelog.md",
  changelogUrl: "https://github.com/Telegramsjs/telegramsjs/blob/main/CHANGELOG.md",
  // Dependencies whose .d.ts files are rendered as local pages: `import("pkg").X` links there.
  packages: {
    "@telegram.ts/types": {
      input: ["../@telegram.ts-types/src", "../types/src", "node_modules/@telegram.ts/types/src"],
      folder: "telegram-types",
      label: "Telegram Types",
      sourceUrl: "https://github.com/telegramsjs/types/blob/main/src/{file}#L{line}",
    },
  },
};

export async function loadConfig(cwd, explicitPath) {
  let file = explicitPath ? path.resolve(cwd, explicitPath) : null;
  if (!file) {
    for (const name of CONFIG_FILES) {
      const candidate = path.join(cwd, name);
      if (fs.existsSync(candidate)) {
        file = candidate;
        break;
      }
    }
  }
  let user = {};
  if (file) {
    if (!fs.existsSync(file)) throw new Error(`Config not found: ${file}`);
    if (file.endsWith(".json")) user = JSON.parse(fs.readFileSync(file, "utf8"));
    else user = (await import(pathToFileURL(file).href + `?t=${Date.now()}`)).default ?? {};
  }
  const config = {
    ...DEFAULTS,
    ...user,
    groupLabels: { ...DEFAULTS.groupLabels, ...(user.groupLabels ?? {}) },
    externalLinks: { ...DEFAULTS.externalLinks, ...(user.externalLinks ?? {}) },
    packages: { ...DEFAULTS.packages, ...(user.packages ?? {}) },
  };
  config.configFile = file;
  config.cwd = cwd;
  return config;
}

export function resolveInput(config) {
  const candidates = Array.isArray(config.input) ? config.input : [config.input];
  for (const c of candidates) {
    const abs = path.resolve(config.cwd, c);
    if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) return abs;
  }
  throw new Error(
    "Typings folder not found. Tried:\n" +
      candidates.map((c) => "  - " + path.resolve(config.cwd, c)).join("\n") +
      "\nSet `input` in tsdocs.config.mjs or pass --input <dir>.",
  );
}

/** Local packages that exist on disk: [{ name, dir, folder, label, sourceUrl }]. */
export function resolvePackages(config) {
  const out = [];
  for (const [name, pkg] of Object.entries(config.packages ?? {})) {
    if (!pkg) continue;
    const candidates = Array.isArray(pkg.input) ? pkg.input : [pkg.input];
    const dir = candidates
      .filter(Boolean)
      .map((c) => path.resolve(config.cwd, c))
      .find((abs) => fs.existsSync(abs) && fs.statSync(abs).isDirectory());
    if (!dir) continue;
    const folder = pkg.folder ?? name.replace(/^@/, "").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase();
    out.push({ name, dir, folder, label: pkg.label ?? name, sourceUrl: pkg.sourceUrl });
  }
  return out;
}
