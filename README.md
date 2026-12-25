# telegramsjs-docs

A standalone documentation site for [telegramsjs](https://github.com/Telegramsjs/telegramsjs), built with **Astro Starlight**.
The API reference is **generated automatically** from the library's `typings/` folder by the built-in `tsdocs` CLI.

```
telegramsjs/typings/index.d.ts           →  /api/classes/…, /api/interfaces/…, /api/types/…, /api/constants/…
telegramsjs/typings/telegram/Bot.d.ts    →  /api/telegram/bot/…
telegramsjs/typings/telegram/Markup.d.ts →  /api/telegram/markup/…
@telegram.ts/types/src/messageTypes.d.ts →  /packages/telegram-types/message-types/…
@telegram.ts/formatters/src/html.ts      →  /packages/formatters/html/…
@telegram.ts/collection/src/collection.ts → /packages/collection/…
```

The `/api/` page has an interactive explorer: search across every declaration, filter by kind and section.
Typings v4.16.0 together with `@telegram.ts/types` currently produce **1060 declarations → 1091 pages**; a full site build takes about 45 s.

## Quick start

Put the project next to the library (the path is configurable):

```
projects/
├── telegramsjs/          ← library repository (only typings/ is needed)
├── @telegram.ts-types/        ← @telegram.ts/types repository (optional)
├── @telegram.ts-formatters/   ← @telegram.ts/formatters repository (optional)
├── @telegram.ts-collection/   ← @telegram.ts/collection repository (optional)
└── telegramsjs-docs/     ← this project
```

```sh
cd telegramsjs-docs
npm install
npm run dev        # generate + watch typings/ + astro dev → http://localhost:4321
npm run build      # clean generate + astro build → dist/
npm run preview    # preview the built site
```

If the library is not next to the project, the CLI falls back to `./typings` or `node_modules/telegramsjs/typings`
(`npm i -D telegramsjs` — the typings ship with the npm package).

## The `tsdocs` CLI

### Global command

```sh
cd telegramsjs-docs
npm install
npm link            # `tsdocs` is now available in any folder
```

`tsdocs` always works with _this_ documentation project, no matter which folder it is called from.
Typings are looked up in this order (first match wins):

1. `--input <dir>` — relative to the current folder;
2. `./typings` in the current folder — so inside the library repository a plain `tsdocs build` is enough;
3. `input` from `tsdocs.config.mjs` (relative to the documentation project).

`tsdocs info` shows which folders will be used. The built site ends up in `telegramsjs-docs/dist`.

### npm scripts

| Command                  | What it does                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `npm run dev`            | Generates pages, watches `typings/` and runs `astro dev`. Edit a `.d.ts` → the page and sidebar update live. |
| `npm run build`          | `generate --clean` + `astro build`.                                                                          |
| `npm run docs:gen`       | Only generate the Markdown and `src/generated/sidebar.json`.                                                 |
| `npm run docs:watch`     | Generate and regenerate on every change, without Astro.                                                      |
| `npm run docs:coverage`  | JSDoc coverage and a list of undocumented members (`--min 80` → exit code 1 for CI).                         |
| `npm run docs:baseline`  | Remember the current API in `api-baseline.json`; everything added later gets the "new" badge (`newIn`).      |
| `npm run tsdocs -- init` | Create `tsdocs.config.mjs`.                                                                                  |
| `npm run tsdocs -- help` | Help.                                                                                                        |
| `tsdocs info`            | Which project, typings and output folders are used.                                                          |

Flags: `-i/--input <dir>`, `-o/--out <dir>`, `-c/--config <file>`, `--lang en|ru|uk`, `--clean`, `--json` (also write the full model to `src/generated/api.json`).
Unknown CLI flags are passed through to Astro: `npm run dev -- --port 4322 --host`.

### What gets generated

- A page for every class, interface, type, enum, function, constant and namespace (including `InlineKeyboardButton.UrlButton` and the like).
- Constructors, properties, getters and methods with all overloads; parameters and return values from JSDoc
  (`@param`, `@returns`, `@example`, `@deprecated`, `@see`, `@default`, `{@link …}`).
- Links inside type signatures: everything declared in `typings/` becomes a link.
- Types from `@telegram.ts/types` (`import("@telegram.ts/types").X` and `import { X } from "@telegram.ts/types"`) link to local pages under `/packages/telegram-types/…`,
  generated from the package folder (`packages` in `tsdocs.config.mjs`: the sibling types repository first, otherwise `node_modules/@telegram.ts/types/src`).
  Code blocks show `import("…").X` as plain `X`. Each type page has a "Bot API ↗" link to core.telegram.org;
  if the package folder is not found, links point to core.telegram.org as before.
- `@telegram.ts/formatters` and `@telegram.ts/collection` get pages too (`/packages/formatters/…`, `/packages/collection/…`), so `Collection` in a signature opens its page.
  Each package has an overview page (description, version, install command, sections) and `/packages/` lists them all.
  A package folder may contain `.d.ts` files or TypeScript sources: for sources the declarations are emitted in memory with the compiler,
  JSDoc is kept and source links point to the `.ts` lines. Without a local checkout the `dist/` typings from `node_modules` are used (no source links).
- _Extends / Implements / Extended by / Inherited from_ blocks and links to the source on GitHub with the line number.
- `src/generated/sidebar.json` (picked up by `astro.config.mjs`); with `--json`, also `src/generated/api.json` (the full API model).
- Files are only rewritten when their content changes; pages of removed declarations are deleted.

Generated output (`src/content/docs/api/`, `src/generated/`) is in `.gitignore` — it is rebuilt on every `dev`/`build`.

### Sidebar sections

| Section           | What is in it                                                                     | URLs                                            |
| ----------------- | --------------------------------------------------------------------------------- | ----------------------------------------------- |
| **Guide**         | hand-written pages and the Changelog                                              | `/guides/…`, `/changelog/`                      |
| **API Reference** | telegramsjs itself: classes, interfaces, types, enums, functions, constants       | `/api/…`                                        |
| **Telegram**      | Telegram Bot API (`typings/telegram/*`) and Telegram Types (`@telegram.ts/types`) | `/api/telegram/…`, `/packages/telegram-types/…` |
| **Packages**      | companion libraries: Formatters, Collection                                       | `/packages/…`                                   |

Which groups move into a section of their own is set by `sidebarSections` in `tsdocs.config.mjs`
(`{ label: "Telegram", api: ["telegram"], packages: ["@telegram.ts/types"] }`); the generator writes them to `src/generated/extra-sidebar.json`.
Order in the sidebar: Guide → Packages (`src/generated/packages-sidebar.json`) → API Reference → Telegram.

### Changelog page

`/changelog/` is generated from the library's `CHANGELOG.md` (next to the `typings/` folder, or `changelog` in `tsdocs.config.mjs`).
Versions become headings with their release date, sections get an emoji (✨ Features, 🐛 Bug Fixes, ⚠️ Breaking Changes…),
and `**ClassName:**` prefixes link to the API pages. If there is no local file (the npm package does not ship it, so CI and
Cloudflare builds have none), it is downloaded from `changelogUrl`; offline, a short page links to it on GitHub.

Each package with a `CHANGELOG.md` next to its `src/` (or `dist/`) also gets `/packages/<folder>/changelog/`,
linked from the package page and its sidebar group (override with `changelog` / `changelogUrl` in the package config).

### Link previews

Every page gets Open Graph / Twitter meta tags, so a link pasted into Discord, Telegram, Slack or X expands into a large card.
`src/pages/og/[...slug].jpg.ts` renders a 1200×630 image per page at build time (logo, title, description, section) with `sharp`;
`src/components/Head.astro` adds `og:image`, `twitter:image` and `theme-color` (the colour of the Discord embed bar).
The background is rendered once and only the text is drawn per page; `build.concurrency` in `astro.config.mjs` renders pages in parallel.

## Configuration — `tsdocs.config.mjs`

```js
export default {
  input: ["../telegramsjs/typings", "./typings", "node_modules/telegramsjs/typings"], // first existing one
  outDir: "src/content/docs/api",
  basePath: "api",
  siteBase: "/", // same value as `base` in astro.config.mjs
  lang: "en", // label language: "en" | "ru" | "uk"
  sourceUrl: "https://github.com/Telegramsjs/telegramsjs/blob/main/typings/{file}#L{line}",
  groupLabels: { telegram: "Telegram Bot API" },
  includeInternal: true, // also document non-exported classes (PermissionManager, RichBlock*)
  collapsed: true,
  externalLinks: {
    "@telegram.ts/types": (name) => `https://core.telegram.org/bots/api#${name.toLowerCase()}`,
  },
  // Package pages go to /packages/ (packagesBasePath / packagesOutDir)
  sidebarSections: [{ label: "Telegram", api: ["telegram"], packages: ["@telegram.ts/types"] }],
  // Dependencies rendered as local pages (first existing folder is used)
  packages: {
    "@telegram.ts/types": {
      input: ["../@telegram.ts-types/src", "node_modules/@telegram.ts/types/src"],
      folder: "telegram-types",
      label: "Telegram Types",
      sourceUrl: "https://github.com/telegramsjs/types/blob/main/src/{file}#L{line}",
    },
    "@telegram.ts/formatters": {
      input: ["../@telegram.ts-formatters/src", "node_modules/@telegram.ts/formatters/dist"],
      folder: "formatters",
      label: "Formatters",
      sourceUrl: "https://github.com/telegramsjs/formatters/blob/main/src/{file}#L{line}",
    },
    "@telegram.ts/collection": {
      input: ["../@telegram.ts-collection/src", "node_modules/@telegram.ts/collection/dist"],
      folder: "collection",
      label: "Collection",
      sourceUrl: "https://github.com/telegramsjs/collection/blob/main/src/{file}#L{line}",
    },
  },
};
```

Hand-written pages (guides) live in `src/content/docs/guides/`, the home page is `src/content/docs/index.mdx`, styles are in `src/styles/`.

## Seasons, holidays and easter eggs

The site changes its look based on the visitor's date: accent colour and gradients, a banner on the home page, an accessory on the logo, an animation and a greeting. The greeting only appears when the mode changes (for example, a holiday starts) and at most once every 7 days per mode; picking a mode in the ✨ menu shows it immediately. The interval is `GREET_EVERY_DAYS` in `src/seasons/effects.ts`.

| Mode                      | When                                           | What happens                                                                                           |
| ------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 🎄 New Year               | Dec 15 – Jan 14                                | snow, a blinking garland under the header, a Santa hat on the logo, a New Year countdown in the footer |
| ❄️ Winter                 | the rest of winter                             | light snow, icy palette                                                                                |
| 💘 Valentine              | Feb 13–15                                      | hearts, pink palette                                                                                   |
| 🌸 Spring                 | March – May                                    | sakura petals                                                                                          |
| 🃏 April Fools            | April 1                                        | upside-down logo, bugs crawl along the bottom of the screen — squash them, the counter is saved        |
| 🐣 Easter                 | ±3 days around Western **and** Orthodox Easter | egg hunt: an egg is hidden on every page, collect 7 → confetti                                         |
| ☀️ Summer                 | June – August                                  | fireflies, warm palette, sunglasses on the logo                                                        |
| ✈️ Telegram b-day         | August 14                                      | paper planes fly by, a balloon on the logo                                                             |
| 🎂 Author's birthday      | November 2                                     | balloons and gifts, confetti on entry, "🥳" on the logo, a "Happy birthday, Sempai!" banner            |
| 🎊 Pavel Durov's birthday | October 10                                     | planes + balloons and cakes, "🎂" on the logo, a "Happy birthday, Pavel Durov!" banner                 |
| 🍂 Autumn                 | Sept – Nov                                     | falling leaves                                                                                         |
| 💻 Programmer's Day       | 256th day of the year                          | a "matrix" of 0s and 1s, green palette                                                                 |
| 🎃 Halloween              | Oct 25 – Nov 1                                 | bats, a spider drops from the header, dark orange theme                                                |

**Navigation.** The sidebar is fully custom (`src/components/Sidebar.astro`): a seasonal card at the top, a live filter across all pages with match highlighting,
coloured kind icons (C / I / T / E / F / K / N), counters in groups, and the active page as a gradient "pill" with the current season's emoji.
Category pages (`/api/classes/` etc.) are `CategoryBoard` boards: a stats banner, a filter, "A→Z / largest" sorting, "cards / list" view and jump-to-letter.
`/api/` has the `SectionBoard` block: tiles for the library sections and a "dock" of Bot API files.

The emoji button in the header opens a menu: turn animations on/off, preview any mode, go back to the calendar.
Any mode can be opened by link: `?season=halloween` (`?season=auto` resets). If "reduce motion" is enabled in the OS, animations are off by default.

**Easter eggs (always on):**

- Konami code `↑ ↑ ↓ ↓ ← → ← → B A` → party-parrot mode, confetti.
- Type `/start`, `/help`, `/parrot`, `/party`, `/snow`, `/confetti`, `/season` or `/eggs` on any page (outside an input) → a "bot" replies in a Telegram-style message.
- 5 quick clicks on the logo → "Kraa! 🦜" and feathers.
- Double-click the logo on the home page → the parrot flies away and comes back.
- The 404 page is a lost parrot that answers clicks with jokes.
- In the sidebar filter: `/` focuses it; a typed command (`/start`, `/party`…) runs immediately; the word `parrot` releases parrots.
- 7 clicks on the seasonal card in the sidebar → party.
- `/bday` — days until the author's birthday (Nov 2), Pavel Durov's (Oct 10) and Telegram's (Aug 14); confetti on the day itself.
- At night (00–05) an owl reminds you to go to bed.
- A greeting for developers in the browser console.

**Performance.** Before the page is painted, the site detects a device class (`data-perf` = `high` / `mid` / `low`) from memory, core count, screen type, data-saver mode and "reduce motion".

- `high` — everything on: glass blur, animated gradients, card tilt, up to 60 fps for particles.
- `mid` (phones, 4 GB / 4 cores) — no blur or gradient animation, ~60 % particles, 40 fps, pixel density ≤ 1.5.
- `low` — animations off by default; if enabled — ~35 % particles, 30 fps.
- 1.5 s after load the site measures the real FPS; below 32 it lowers the class for the session. While effects run, a watchdog reduces the particle count on frame drops and, if that doesn't help, turns them off and shows a hint.
- The ✨ menu has a **Quality: Auto / Lite / Full** switch — a manual choice is remembered.
- Particles are drawn from pre-rendered sprites, animations use only `transform`/`opacity`, long lists use `content-visibility`, and filters recompute at most once per frame.

**Hats.** Every mode has its own SVG hat on the parrot icon in the header and on the parrot in the home-page logo: a Santa hat, a knitted beanie, a heart headband, a wreath, a jester hat, bunny ears, a straw hat, party hats (Telegram, Durov, author), a propeller cap, a witch hat, a beret with a leaf. Hats live in `src/seasons/hats.ts`; a mode refers to one via its `hat` field.

**Adding or changing a mode.** Everything is in one file — `src/seasons/modes.ts`: emoji, labels, greeting, colours, accent, hat, effect and dates.
Date rules: `{ from: "MM-DD", to: "MM-DD" }` (may wrap around New Year), `{ months: [...] }`, `{ easter: [days before, days after] }`, `{ dayOfYear: 256 }`.
Order in the array = priority (holidays above seasons). The author's name is the `AUTHOR` constant in the same file.
CSS palettes are generated from this data; the effect is a key in `PRESETS` in `src/seasons/effects.ts`.

## Deployment

The site is hosted on **Cloudflare Workers** (static assets from `dist/`, configured in `wrangler.jsonc`).

`.github/workflows/deploy.yml` — GitHub Actions: clones `Telegramsjs/telegramsjs` (only `typings/`), computes coverage, builds and deploys with `wrangler deploy`.
It runs on push, manually, once a day and on `repository_dispatch: typings-updated` (can be triggered from the library repository after a release).
Required repository secrets: `CLOUDFLARE_API_TOKEN` (the "Edit Cloudflare Workers" template) and `CLOUDFLARE_ACCOUNT_ID`.

Locally: `npx wrangler login`, then `npm run deploy` (build + deploy) or `npm run cf:dev` (check in a local workerd).
With Cloudflare's Git integration (Workers Builds): build command `npm run build`, deploy command `npx wrangler deploy`; typings are taken from `node_modules/telegramsjs` (latest npm release).

## Structure

```
cli/
  index.mjs          CLI commands (generate / watch / dev / build / preview / coverage / init)
  lib/parser.mjs     .d.ts → JSON model (TypeScript Compiler API)
  lib/model.mjs      slugs, URLs, anchors, cross-type link resolver
  lib/render.mjs     model → Starlight Markdown pages + sidebar
  lib/generate.mjs   writing files, removing stale ones, local packages, coverage
  lib/baseline.mjs   API of the previous version, marks what is new since then
  lib/config.mjs     config loading, typings and package folder lookup
  lib/i18n.mjs       en / ru / uk labels
src/components/      Head, SiteTitle, ThemeSelect, Footer, Sidebar(+SidebarNode) — Starlight overrides
                     ApiExplorer, CategoryBoard, SectionBoard, HomeStats, SeasonMenu
                     shared: Stats, SearchField, Empty, KindIcon
src/lib/data.ts      generated data (stats/explorer) + kind types and labels
src/lib/filter.ts    shared helpers for the live filter, toggle buttons and counters
src/pages/           hats/*.svg — built from src/seasons;
                     og/*.jpg — link preview images
src/seasons/         modes.ts (all modes), runtime.js (picking a mode by date), effects.ts (effects and easter eggs)
src/styles/          theme.css, effects.css, sidebar.css, search.css, api.css
src/content/docs/    Starlight content (api/ is generated)
astro.config.mjs     Starlight + the generated sidebar
tsdocs.config.mjs    CLI settings
```

Requires Node.js ≥ 22.23.4 (see `engines` in `package.json`).
