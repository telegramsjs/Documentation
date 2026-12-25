---
title: Docs CLI
description: How the API reference is generated from typings/ with the tsdocs CLI.
---

The API reference on this site is not written by hand. The bundled **`tsdocs`** CLI reads every `.d.ts` file in the library's `typings/` folder with the TypeScript compiler API and writes one Starlight page per declaration, plus the sidebar.

```
typings/index.d.ts           →  /api/classes/…, /api/interfaces/…, /api/types/…, /api/constants/…
typings/telegram/Bot.d.ts    →  /api/telegram/bot/…
typings/telegram/Markup.d.ts →  /api/telegram/markup/…
```

## Global command

Run `npm link` once inside the docs project and `tsdocs` works from any folder — it always writes into the docs project it belongs to. Typings are looked up in this order: `--input <dir>` (relative to the current folder) → `./typings` in the current folder (so inside the library repo just run `tsdocs build`) → `input` from `tsdocs.config.mjs`. `tsdocs info` prints the folders in use.

## Commands

| Command                       | What it does                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------- |
| `npm run dev`                 | Generate pages, watch `typings/` and run `astro dev`. Edit a `.d.ts` file — the page updates live. |
| `npm run build`               | Clean-generate pages and run `astro build` → static site in `dist/`.                               |
| `npm run docs:gen`            | Only generate the Markdown pages and `src/generated/sidebar.json`.                                 |
| `npm run docs:watch`          | Generate and keep regenerating on every change, without Astro.                                     |
| `npm run docs:coverage`       | Print JSDoc coverage and the undocumented members.                                                 |
| `npm run docs:baseline`       | Remember the current API: what is added later gets the badge "new".                                |
| `npm run tsdocs -- <command>` | Run any CLI command directly, e.g. `npm run tsdocs -- init`.                                       |

Flags the CLI does not know are forwarded to Astro: `npm run dev -- --port 4322 --host`.

### Options

| Flag                  | Description                                                              |
| --------------------- | ------------------------------------------------------------------------ |
| `-i, --input <dir>`   | Typings folder (overrides `input` in the config).                        |
| `-o, --out <dir>`     | Output folder for the pages.                                             |
| `-c, --config <file>` | Path to a config file.                                                   |
| `--lang <en\|ru\|uk>` | Language of generated labels (Properties, Methods…).                     |
| `--clean`             | Remove the output folder first.                                          |
| `--json`              | Also write the full parsed model to `src/generated/api.json`.            |
| `--min <n>`           | `coverage` only: exit with code 1 when coverage is below _n_ % (for CI). |

## What gets generated

- A page for every class, interface, type alias, enum, function, constant and namespace — including members of namespaces such as `InlineKeyboardButton.UrlButton`.
- Constructors, properties, accessors, methods with all overloads, parameters and return values from JSDoc (`@param`, `@returns`, `@example`, `@deprecated`, `@see`, `@default`, `{@link …}`).
- Cross-links inside type signatures: every type that is declared in `typings/` becomes a link; types imported from `@telegram.ts/types` link to the official Bot API docs.
- _Extends_, _Implements_, _Extended by_ and _Inherited from_ sections.
- Source links to GitHub with the exact line.
- `src/generated/sidebar.json` — consumed by `astro.config.mjs`.
- `src/generated/api.json` — the full parsed model, with `--json`.

Files are only rewritten when their content changes, and pages for removed declarations are deleted, so the dev server reloads only what changed.

## Configuration

`tsdocs.config.mjs` in the project root:

```js
export default {
  // First existing folder wins
  input: ["../telegramsjs/typings", "./typings", "node_modules/telegramsjs/typings"],
  outDir: "src/content/docs/api",
  basePath: "api",
  siteBase: "/", // same as `base` in astro.config.mjs
  lang: "en", // "en" | "ru" | "uk"
  sourceUrl: "https://github.com/Telegramsjs/telegramsjs/blob/main/typings/{file}#L{line}",
  groupLabels: { telegram: "Telegram Bot API" },
  includeInternal: true, // also document non-exported helpers
  collapsed: true, // collapse sidebar groups
  externalLinks: {
    "@telegram.ts/types": (name) => `https://core.telegram.org/bots/api#${name.toLowerCase()}`,
  },
};
```
