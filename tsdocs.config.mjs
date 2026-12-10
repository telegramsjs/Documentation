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
  groupLabels: { telegram: "Telegram Bot API" },
  includeInternal: true,
  collapsed: true,
  externalLinks: {
    "@telegram.ts/types": (name) => `https://core.telegram.org/bots/api#${name.toLowerCase()}`,
  },
  // Packages rendered as local pages: every `import("@telegram.ts/types").X` links to its own page.
  // The first existing folder is used; if none exists, links fall back to externalLinks.
  packages: {
    "@telegram.ts/types": {
      input: ["../@tlegram.ts-types/src", "../@telegram.ts-types/src", "../types/src", "node_modules/@telegram.ts/types/src"],
      folder: "telegram-types",
      label: "Telegram Types",
      sourceUrl: "https://github.com/telegramsjs/types/blob/main/src/{file}#L{line}",
    },
  },
};
