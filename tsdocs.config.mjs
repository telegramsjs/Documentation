// @ts-check
/** Configuration for the tsdocs CLI (cli/index.mjs). */
export default {
  // Typings folder(s): the first one that exists is used.
  input: ["../TelegramsJS-4/typings", "../telegramsjs/typings", "./typings", "node_modules/telegramsjs/typings"],
  // Generated pages (keep it inside src/content/docs).
  outDir: "src/content/docs/api",
  basePath: "api",
  // Same value as `base` in astro.config.mjs.
  siteBase: "/",
  dataDir: "src/generated",
  // Labels language: "en" | "ru" | "uk"
  lang: "en",
  sourceUrl: "https://github.com/Telegramsjs/telegramsjs/blob/main/typings/{file}#L{line}",
  // The library on JSR: its downloads are counted on the Downloads page next to npm.
  jsr: "@telegramts/telegramsjs",
  // Badge "new 4.18.0": everything in the typings that the baseline (the previous version) doesn't have.
  // On the next release: `npm run docs:baseline` with the released typings (for a package add its name), then raise `version`.
  newIn: { version: "4.18.0", baseline: "api-baseline.json" },
  groupLabels: { telegram: "Telegram Bot API" },
  includeInternal: true,
  collapsed: true,
  externalLinks: {
    "@telegram.ts/types": (name) => `https://core.telegram.org/bots/api#${name.toLowerCase()}`,
  },
  // Packages rendered as local pages: every `import("@telegram.ts/…").X` links to its own page.
  // A folder may hold .d.ts files or TypeScript sources (declarations are emitted in memory).
  // The first existing folder is used; if none exists, links fall back to externalLinks.
  // Sidebar: typings/telegram/* (Telegram Bot API) and @telegram.ts/types together in a "Telegram" section.
  sidebarSections: [{ label: "Telegram", api: ["telegram"], packages: ["@telegram.ts/types"] }],
  packages: {
    "@telegram.ts/types": {
      input: ["../@tlegram.ts-types/src", "../@telegram.ts-types/src", "../types/src", "node_modules/@telegram.ts/types/src"],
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
      // All pages in one folder, without a section per source file
      flat: true,
      newIn: { version: "2.2.0", baseline: "api-baseline-collection.json" },
    },
  },
};
