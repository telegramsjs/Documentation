# telegramsjs-docs-gen — карта проекта

Сайт документации **telegramsjs.dev**: Astro + Starlight. API-страницы генерирует собственный CLI `tsdocs` (`cli/`) из `.d.ts`-typings библиотеки и пакетов.

## Команды

| Команда                                  | Что делает                                                       |
| ---------------------------------------- | ---------------------------------------------------------------- |
| `npm run docs:gen`                       | только генерация markdown из typings → `src/content/docs/api     | packages`, `src/generated/*.json` |
| `npm run dev`                            | генерация + `astro dev` + watcher typings                        |
| `npm run build` / `preview`              | генерация + `astro build` / просмотр `dist/`                     |
| `node cli/index.mjs info`                | какие typings, пакеты и CHANGELOG найдены                        |
| `npm run docs:coverage`                  | покрытие JSDoc                                                   |
| `npx prettier --check README.md cli src` | проверка стиля (prettier-plugin-astro)                           |
| `npm run deploy`                         | build + `wrangler deploy` (Cloudflare Workers, `wrangler.jsonc`) |

`src/content/docs/api/`, `src/content/docs/packages/`, `src/content/docs/changelog.md` и `src/generated/` — **сгенерированы и в .gitignore**. Руками их не правят, меняют генератор в `cli/lib/`.

## Дерево

```
examples/                    запускаемые примеры рецептов (npm start — все сразу; bot.js — общий клиент, токен в .env); страницы cookbook/*.mdx импортируют их через ?raw
cli/                         CLI tsdocs (Node, ESM, без зависимостей кроме typescript)
  index.mjs                  команды init/generate/watch/dev/build/preview/info/coverage; getConfig() (+ fetchChangelog)
  lib/config.mjs             DEFAULTS (input, packages, sourceUrl, changelogUrl, jsr…), loadConfig, resolveInput, resolvePackages
  lib/parser.mjs             TypeScript AST → декларации (parseProject, readDoc, parseMembers, mergeDeclarations)
  lib/model.mjs              buildIndex: страницы, группы/папки (KIND_FOLDERS), резолвер ссылок между типами
  lib/render.mjs             markdown страниц: renderPage (frontmatter, editUrl = sourceUrl), packageIndex (табы npm/pnpm/yarn/deno),
                             packagesOverview, folderIndex, renderIndexes (sidebar.json, explorer.json, stats.json)
  lib/generate.mjs           generate(): парсинг + пакеты + запись дерева (writeIfChanged), changelog-страницы, coverage()
  lib/changelog.mjs          resolveChangelog / fetchChangelog (качает CHANGELOG.md с GitHub, если рядом с typings нет) / renderChangelog
  lib/i18n.mjs               подписи (kinds, бейджи) по языку
  lib/files.mjs              findExisting, readPackageJson, writeIfChanged, toJson, toList, yamlStr, clip
tsdocs.config.mjs            конфиг генератора: порядок input (../TelegramsJS-4/typings, ../telegramsjs/typings, ./typings, node_modules),
                             packages (@telegram.ts/types|formatters|collection: input, folder, label, sourceUrl, jsr)
astro.config.mjs             Starlight: sidebar (Guide → Packages → API → Telegram), customCss, overrides компонентов, editLink
src/
  content/docs/              index.mdx (главная, табы установки), guides/{introduction,getting-started,cli}.md, downloads.mdx, cookbook/*.mdx (рецепты), 404.md
  content.config.ts          коллекции Starlight
  components/                overrides Starlight и свои блоки:
    Head.astro               OG-картинки, boot-скрипт сезонов (seasons/runtime.js inline), импорт seasons/effects.ts
    ThemeSelect.astro        шапка: SeasonMenu + свой переключатель темы ☀/🌙/💻 (localStorage starlight-theme, data-theme-pref)
    SeasonMenu.astro         меню ✨: «Seasons & events», эффекты, качество (perf), выбор сезона
    Sidebar.astro / SidebarNode.astro   свой сайдбар с фильтром, счётчиками и эмодзи
    SiteTitle.astro, Footer.astro, EditLink.astro (Edit this page + Report an issue)
    Downloads.astro          скачивания npm + JSR: страница /downloads/, compact на главной, package="npm-имя" на странице пакета
    Donate.astro             донат (monobank): card — главная и над футером, pill — шапка; тексты меняются по сезону
    ApiExplorer.astro        /api/ — поиск по всем декларациям (generated/explorer.json)
    CategoryBoard.astro      индекс папки (classes, interfaces…) — карточки/список, фильтр
    SectionBoard.astro, HomeStats.astro, Stats.astro, KindIcon.astro, SearchField.astro, Empty.astro
  lib/data.ts                чтение src/generated/*.json (stats, items, KIND_ICON, KIND_BLURB)
  lib/filter.ts              liveFilter, showMatching (скрыть/посчитать строки), openFirstOnEnter, letterOf, countUp
  lib/search-source.ts       подпись в углу результата поиска (Ctrl K): telegramsjs, пакет или Telegram Bot API — по адресу страницы
  lib/mobile-toc.ts          мобильное «On this page» открывается на текущем разделе (стили в styles/toc.css)
  lib/downloads.ts           loadDownloads (API npm и JSR, 90 дней; при сборке один раз на все страницы), renderDownloads — один HTML и при сборке, и в браузере; в браузере обновление при показе блока, кеш в sessionStorage на час, в lite — без запросов
  lib/emoji.ts               3D-эмодзи Fluent с jsDelivr: emojiHtml (img; при ошибке runtime.js возвращает обычный эмодзи), emojiUrl, setEmoji; иконки сайдбара — ICONS в SidebarNode.astro
  lib/dom.ts                 общие помощники для браузера: all, el, setText, isTyping, reducedMotion, calm (слабое устройство / без эффектов), onVisible (работа только когда блок у экрана)
  lib/sidebar.ts, sidebar-links.ts   закрытые группы сайдбара приходят без ссылок, их догружает fillGroups из generated/sidebar-links.json
  seasons/
    modes.ts                 сезоны/праздники (MODES: даты, цвета, fx, hat), paletteCss (+ --tsd-emoji-img для ::before/::after)
    runtime.js               inline-скрипт до отрисовки: data-mode / data-perf / data-fx на <html>; TSDSeason API
    effects.ts               canvas-эффекты, тосты, пасхалки, команды /start…, Konami, меню; classic-режим глушит всё
    donate.ts                DONATE_URL и тексты доната: COPY по id сезона + общие COMMON; команда /donate в effects.ts
    hats.ts                  SVG-шапки для логотипа
  pages/hats/[id].svg.ts;  pages/og/[...slug].jpg.ts (OG 1200×630)
  styles/                    theme.css (цвета, hero, бейдж сезона), api.css (страницы API), sidebar.css, search.css, effects.css, donate.css, toc.css (мобильное «On this page»)
public/                      favicon.png, logo.webp, logo-480.webp, _headers (кеш Cloudflare), sw.js (офлайн и слабый интернет)
.github/workflows/deploy.yml сборка + deploy в Cloudflare; sparse-checkout Telegramsjs/telegramsjs (typings, CHANGELOG) в ../telegramsjs
```

## Где что менять

| Задача                                                  | Файл                                                        |
| ------------------------------------------------------- | ----------------------------------------------------------- |
| Вид API-страницы, бейджи, сигнатуры, ссылки на исходник | `cli/lib/render.mjs` (renderPage, renderMember, sourceLink) |
| Что попадает в документацию, разбор JSDoc               | `cli/lib/parser.mjs`                                        |
| Группировка по папкам, сайдбар API                      | `cli/lib/model.mjs`, `renderIndexes` в render.mjs           |
| Страница пакета (установка, JSR, changelog)             | `packageIndex` в render.mjs, `packages` в tsdocs.config.mjs |
| Changelog                                               | `cli/lib/changelog.mjs`, `changelogPage` в generate.mjs     |
| Порядок разделов сайдбара, Guide                        | `astro.config.mjs`                                          |
| Цвета, тёмная/светлая тема                              | `src/styles/theme.css`                                      |
| Сезоны, эффекты, classic-режим                          | `src/seasons/*`, `SeasonMenu.astro`, `styles/effects.css`   |

## Состояние на `<html>` (data-атрибуты)

- `data-theme` light|dark, `data-theme-pref` light|dark|auto — переключатель темы.
- `data-mode` — id сезона или `classic` (localStorage `tsd:classic=on`: без сезонов, эффектов и событий).
- `data-fx` on|off (`tsd:fx`), `data-perf` low|mid|high (`tsd:perf`, авто-замер в sessionStorage `tsd:perf-auto`).
- Что выключается на слабых устройствах — только в конце `theme.css` (блок «Motion»), размытие фона — переменные `--tsd-glass` / `--tsd-glass-bg`. В других файлах таких правил не добавлять.

## Деплой и подводные камни

- Деплоят и GitHub Actions (`deploy.yml`), и сборка в Cloudflare dashboard — на сайте остаётся последняя. В Cloudflare нет checkout библиотеки: typings берутся из `node_modules/telegramsjs`, CHANGELOG скачивается `fetchChangelog` по `changelogUrl`.
- Ветка `main`, remote `telegramsjs/Documentation`. Коммиты и push делает владелец; Claude даёт текст коммита.
- После правок генератора: `npm run docs:gen`, затем проверить страницу в `npm run dev`.

## Соседние репозитории (C:\Users\suhoz\Desktop)

| Папка                                                                     | Что                                                                                                   |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `TelegramsJS-4`                                                           | сама библиотека telegramsjs (ветка v4), `typings/index.d.ts`, CHANGELOG, `deno.json`/`mod.js` для JSR |
| `@telegram.ts-formatters`, `@telegram.ts-collection`, `@tlegram.ts-types` | пакеты; у каждого `deno.json` (JSR `@telegramts/*`) и `.github/workflows/jsr.yml`                    |
| `telegramsjs-promo`                                                       | промо-ролики на Remotion (EN/RU, 16:9 и 9:16), озвучка `scripts/voice.py` (edge-tts)                  |
