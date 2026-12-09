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
