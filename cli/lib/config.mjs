import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { findExisting, readPackageJson, toList } from "./files.mjs";
import { resolveChangelog } from "./changelog.mjs";

const CONFIG_FILES = ["tsdocs.config.mjs", "tsdocs.config.js", "tsdocs.config.json"];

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
  // CHANGELOG.md next to the typings folder unless `changelog` is set
  changelog: [],
  changelogPage: "changelog.md",
  changelogUrl: "https://github.com/Telegramsjs/telegramsjs/blob/main/CHANGELOG.md",
  packagesBasePath: "packages",
  packagesOutDir: "src/content/docs/packages",
  // Groups moved out of API Reference (`api`: typings sub-folders) and Packages (`packages`) into a section of their own
  sidebarSections: [{ label: "Telegram", api: ["telegram"], packages: ["@telegram.ts/types"] }],
  // Dependencies rendered as local pages, so `import("pkg").X` links there
  packages: {
    "@telegram.ts/types": {
      input: ["../@telegram.ts-types/src", "../types/src", "node_modules/@telegram.ts/types/src"],
      folder: "telegram-types",
      label: "Telegram Types",
      sourceUrl: "https://github.com/telegramsjs/types/blob/main/src/{file}#L{line}",
      jsr: "@telegramts/types",
    },
    "@telegram.ts/formatters": {
      input: ["../@telegram.ts-formatters/src", "../formatters/src", "node_modules/@telegram.ts/formatters/dist"],
      folder: "formatters",
      label: "Formatters",
      sourceUrl: "https://github.com/telegramsjs/formatters/blob/main/src/{file}#L{line}",
      jsr: "@telegramts/formatters",
    },
    "@telegram.ts/collection": {
      input: ["../@telegram.ts-collection/src", "../collection/src", "node_modules/@telegram.ts/collection/dist"],
      folder: "collection",
      label: "Collection",
      sourceUrl: "https://github.com/telegramsjs/collection/blob/main/src/{file}#L{line}",
      jsr: "@telegramts/collection",
    },
  },
};

async function loadConfig(cwd, explicitPath) {
  const file = explicitPath ? path.resolve(cwd, explicitPath) : findExisting(cwd, CONFIG_FILES, "file");
  let user = {};
  if (file) {
    if (!fs.existsSync(file)) throw new Error(`Config not found: ${file}`);
    user = file.endsWith(".json")
      ? JSON.parse(fs.readFileSync(file, "utf8"))
      : ((await import(pathToFileURL(file).href + `?t=${Date.now()}`)).default ?? {});
  }
  const merged = (key) => ({ ...DEFAULTS[key], ...user[key] });
  return {
    ...DEFAULTS,
    ...user,
    groupLabels: merged("groupLabels"),
    externalLinks: merged("externalLinks"),
    packages: merged("packages"),
    configFile: file,
    cwd,
  };
}

function resolveInput(config) {
  const found = findExisting(config.cwd, config.input);
  if (found) return found;
  const tried = toList(config.input).map((c) => `  - ${path.resolve(config.cwd, c)}`);
  throw new Error(`Typings folder not found. Tried:\n${tried.join("\n")}\nSet \`input\` in tsdocs.config.mjs or pass --input <dir>.`);
}

const slugOf = (name) =>
  name
    .replace(/^@/, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .toLowerCase();

/** Configured packages that exist on disk, with their package.json info and CHANGELOG.md. */
function resolvePackages(config) {
  return Object.entries(config.packages ?? {}).flatMap(([name, pkg]) => {
    const dir = pkg && findExisting(config.cwd, pkg.input);
    if (!dir) return [];
    const info = readPackageJson(dir);
    return {
      name,
      dir,
      folder: pkg.folder ?? slugOf(name),
      label: pkg.label ?? name,
      sourceUrl: pkg.sourceUrl,
      jsr: pkg.jsr,
      flat: pkg.flat,
      cwd: config.cwd,
      newIn: pkg.newIn,
      version: info.version,
      description: pkg.description ?? info.description,
      changelog: resolveChangelog(config.cwd, pkg.changelog, dir),
      changelogUrl: pkg.changelogUrl ?? pkg.sourceUrl?.replace(/\/blob\/([^/]+)\/.*$/, "/blob/$1/CHANGELOG.md"),
    };
  });
}

export { CONFIG_FILES, loadConfig, resolveInput, resolvePackages };
