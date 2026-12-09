# telegramsjs-docs

Отдельный сайт документации для [telegramsjs](https://github.com/Telegramsjs/telegramsjs) на **Astro Starlight**.
Справочник API **генерируется автоматически** из папки `typings/` библиотеки встроенным CLI `tsdocs`.

```
telegramsjs/typings/index.d.ts           →  /api/classes/…, /api/interfaces/…, /api/types/…, /api/constants/…
telegramsjs/typings/telegram/Bot.d.ts    →  /api/telegram/bot/…
telegramsjs/typings/telegram/Markup.d.ts →  /api/telegram/markup/…
```

На странице `/api/` — интерактивный обозреватель: поиск по всем объявлениям, фильтр по типу и разделу.
Сейчас из typings v4.15.0 получается **473 объявления → 490 страниц** (165 классов, 245 интерфейсов, 45 типов, константы, enum, namespace), сборка сайта ~15 с.

## Быстрый старт

Положите проект рядом с библиотекой (путь настраивается):

```
projects/
├── telegramsjs/          ← репозиторий библиотеки (нужна только папка typings/)
└── telegramsjs-docs/     ← этот проект
```

```sh
cd telegramsjs-docs
npm install
npm run dev        # генерация + слежение за typings/ + astro dev → http://localhost:4321
npm run build      # чистая генерация + astro build → dist/
npm run preview    # просмотр собранного сайта
```

Если библиотеки рядом нет, CLI возьмёт `./typings` или `node_modules/telegramsjs/typings`
(`npm i -D telegramsjs` — typings входят в npm-пакет).

## CLI `tsdocs`

### Глобальная команда

```sh
cd telegramsjs-docs
npm install
npm link            # теперь `tsdocs` доступна в любой папке
```

`tsdocs` всегда работает с _этим_ проектом документации, из какой бы папки её ни вызвали.
Typings ищутся так (первое найденное):

1. `--input <dir>` — относительно текущей папки;
2. `./typings` в текущей папке — то есть внутри репозитория библиотеки достаточно `tsdocs build`;
3. `input` из `tsdocs.config.mjs` (относительно проекта документации).

`tsdocs info` показывает, какие папки будут использованы. Готовый сайт — в `telegramsjs-docs/dist`.

### Скрипты npm

| Команда                  | Что делает                                                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`            | Генерирует страницы, следит за `typings/` и запускает `astro dev`. Меняете `.d.ts` → страница и сайдбар обновляются сразу. |
| `npm run build`          | `generate --clean` + `astro build`.                                                                                        |
| `npm run docs:gen`       | Только сгенерировать Markdown и `src/generated/sidebar.json`.                                                              |
| `npm run docs:watch`     | Генерировать и перегенерировать при каждом изменении, без Astro.                                                           |
| `npm run docs:coverage`  | Покрытие JSDoc и список недокументированных членов (`--min 80` → код выхода 1 для CI).                                     |
| `npm run tsdocs -- init` | Создать `tsdocs.config.mjs`.                                                                                               |
| `npm run tsdocs -- help` | Справка.                                                                                                                   |
| `tsdocs info`            | Какой проект, typings и папки вывода используются.                                                                         |

Флаги: `-i/--input <dir>`, `-o/--out <dir>`, `-c/--config <file>`, `--lang en|ru|uk`, `--clean`, `--json` (дополнительно записать полную модель в `src/generated/api.json`).
Неизвестные CLI флаги передаются в Astro: `npm run dev -- --port 4322 --host`.

### Что генерируется

- Страница на каждый класс, интерфейс, тип, enum, функцию, константу и namespace (включая `InlineKeyboardButton.UrlButton` и т.п.).
- Конструкторы, свойства, геттеры, методы со всеми перегрузками; параметры и возвращаемые значения из JSDoc
  (`@param`, `@returns`, `@example`, `@deprecated`, `@see`, `@default`, `{@link …}`).
- Ссылки внутри сигнатур типов: всё, что объявлено в `typings/`, становится ссылкой; типы из `@telegram.ts/types` ведут на core.telegram.org/bots/api.
- Блоки _Extends / Implements / Extended by / Inherited from_, ссылки на исходник на GitHub с номером строки.
- `src/generated/sidebar.json` (подхватывается в `astro.config.mjs`) ; с флагом `--json` — ещё и `src/generated/api.json` (полная модель API).
- Файлы перезаписываются только при изменении содержимого, страницы удалённых объявлений удаляются.

Сгенерированное (`src/content/docs/api/`, `src/generated/`) лежит в `.gitignore` — оно собирается заново при каждом `dev`/`build`.

## Настройка — `tsdocs.config.mjs`

```js
export default {
  input: ["../telegramsjs/typings", "./typings", "node_modules/telegramsjs/typings"], // первая существующая
  outDir: "src/content/docs/api",
  basePath: "api",
  siteBase: "/", // то же значение, что `base` в astro.config.mjs
  lang: "en", // язык подписей: "en" | "ru" | "uk"
  sourceUrl: "https://github.com/Telegramsjs/telegramsjs/blob/main/typings/{file}#L{line}",
  groupLabels: { telegram: "Telegram Bot API" },
  includeInternal: true, // документировать и неэкспортированные классы (PermissionManager, RichBlock*)
  collapsed: true,
  externalLinks: {
    "@telegram.ts/types": (name) => `https://core.telegram.org/bots/api#${name.toLowerCase()}`,
  },
};
```

Ручные страницы (гайды) — в `src/content/docs/guides/`, главная — `src/content/docs/index.mdx`, стили — `src/styles/custom.css`.

## Сезоны, праздники и пасхалки

Сайт сам меняет оформление по дате посетителя: акцентный цвет и градиенты, плашка на главной, аксессуар на логотипе, анимация и приветствие. Приветствие показывается только когда режим сменился (например, наступил праздник) и не чаще раза в 7 дней для одного режима; при выборе режима в меню ✨ — сразу. Интервал — `GREET_EVERY_DAYS` в `src/seasons/effects.ts`.

| Режим                     | Когда                                       | Что происходит                                                                                        |
| ------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 🎄 New Year               | 15 дек – 14 янв                             | снег, мигающая гирлянда под шапкой, колпак Санты на логотипе, обратный отсчёт до Нового года в футере |
| ❄️ Winter                 | остальная зима                              | лёгкий снег, ледяная палитра                                                                          |
| 💘 Valentine              | 13–15 фев                                   | сердечки, розовая палитра                                                                             |
| 🌸 Spring                 | март – май                                  | лепестки сакуры                                                                                       |
| 🃏 April Fools            | 1 апреля                                    | логотип вверх ногами, по низу экрана ползают баги — их можно давить, счётчик сохраняется              |
| 🐣 Easter                 | ±3 дня от западной **и** православной Пасхи | охота за яйцами: на каждой странице спрятано яйцо, собери 7 → конфетти                                |
| ☀️ Summer                 | июнь – август                               | светлячки, тёплая палитра, очки на логотипе                                                           |
| ✈️ Telegram b-day         | 14 августа                                  | летят бумажные самолётики, шарик на логотипе                                                          |
| 🎂 Author's birthday      | 2 ноября                                    | воздушные шары и подарки, конфетти при входе, «🥳» на логотипе, плашка «Happy birthday, Sempai!»      |
| 🎊 Pavel Durov's birthday | 10 октября                                  | самолётики + шары и торты, «🎂» на логотипе, плашка «Happy birthday, Pavel Durov!»                    |
| 🍂 Autumn                 | сент – нояб                                 | падающие листья                                                                                       |
| 💻 Programmer's Day       | 256-й день года                             | «матрица» из 0 и 1, зелёная палитра                                                                   |
| 🎃 Halloween              | 25 окт – 1 нояб                             | летучие мыши, паук спускается из шапки, тёмно-оранжевая тема                                          |

**Навигация.** Сайдбар полностью свой (`src/components/Sidebar.astro`): сезонная карточка сверху, живой фильтр по всем 476 страницам с подсветкой совпадений,
цветные значки типов (C / I / T / E / F / K / N), счётчики в группах, активная страница — градиентная «таблетка» с эмодзи текущего сезона.
Страницы категорий (`/api/classes/` и т.д.) — доски `CategoryBoard`: баннер со статистикой, фильтр, сортировка «А→Я / самые большие», вид «карточки / список», переход по буквам.
На `/api/` — блок разделов `SectionBoard`: плитки разделов библиотеки и «док» файлов Bot API.

Кнопка с эмодзи в шапке открывает меню: включить/выключить анимации, посмотреть любой режим, вернуться к календарю.
Любой режим можно открыть ссылкой: `?season=halloween` (`?season=auto` — сброс). Если в системе включено «уменьшение движения», анимации по умолчанию выключены.

**Пасхалки (работают всегда):**

- Код Konami `↑ ↑ ↓ ↓ ← → ← → B A` → party-parrot режим, конфетти.
- Наберите на любой странице (не в поле ввода) `/start`, `/help`, `/parrot`, `/party`, `/snow`, `/confetti`, `/season`, `/eggs` → ответ «бота» в стиле сообщения Telegram.
- 5 быстрых кликов по логотипу → «Kraa! 🦜» и перья.
- Двойной клик по логотипу на главной → попугай улетает и возвращается.
- Страница 404 — потерявшийся попугай, на клик отвечает шутками.
- В фильтре сайдбара: `/` фокусирует его; набранная команда (`/start`, `/party`…) выполняется сразу; слово `parrot` выпускает попугаев.
- 7 кликов по сезонной карточке в сайдбаре → вечеринка.
- `/bday` — сколько дней до дня рождения автора (2.11), Павла Дурова (10.10) и Telegram (14.08); в сам день — конфетти.
- Ночью (00–05) — сова напомнит пойти спать.
- В консоли браузера — приветствие для разработчиков.

**Производительность.** Ещё до отрисовки страницы сайт определяет класс устройства (`data-perf` = `high` / `mid` / `low`) по памяти, числу ядер, типу экрана, режиму экономии трафика и «уменьшению движения».

- `high` — всё включено: размытие стекла, анимированные градиенты, наклон карточек, до 60 кадров/с для частиц.
- `mid` (телефоны, 4 ГБ/4 ядра) — без размытия и анимации градиентов, частиц ~60 %, 40 кадров/с, плотность пикселей ≤ 1.5.
- `low` — анимации по умолчанию выключены; если включить — частиц ~35 %, 30 кадров/с.
- Через 1,5 с после загрузки сайт замеряет реальный FPS; если он ниже 32 — понижает класс на сессию. Во время эффектов работает «сторож»: при просадках уменьшает число частиц, а если не помогает — выключает их и показывает подсказку.
- В меню ✨ есть переключатель **Quality: Auto / Lite / Full** — ручной выбор сохраняется.
- Частицы рисуются из заранее подготовленных спрайтов, анимации — только через `transform`/`opacity`, длинные списки используют `content-visibility`, фильтры пересчитываются не чаще раза за кадр.

**Шапки.** У каждого режима своя SVG-шапка на иконке-попугае в шапке сайта и на попугае в логотипе на главной: колпак Санты, вязаная шапка, ободок с сердечками, венок, шутовской колпак, заячьи уши, соломенная шляпа, праздничные колпаки (Telegram, Дуров, автор), кепка с пропеллером, шляпа ведьмы, берет с листом. Шапки — в `src/seasons/hats.ts`, у режима поле `hat`.

**Как добавить или изменить режим.** Всё описано в одном файле — `src/seasons/modes.ts`: эмодзи, подписи, приветствие, цвета, акцент, шапка, эффект и даты.
Правила дат: `{ from: "MM-DD", to: "MM-DD" }` (можно через Новый год), `{ months: [...] }`, `{ easter: [дней до, дней после] }`, `{ dayOfYear: 256 }`.
Порядок в массиве = приоритет (праздники выше сезонов). Имя автора — константа `AUTHOR` в том же файле.
Палитры CSS генерируются из этих данных; эффект — ключ в `PRESETS` в `src/seasons/effects.ts`.

## Деплой

Сайт хостится на **Cloudflare Workers** (статические ассеты из `dist/`, конфиг — `wrangler.jsonc`).

`.github/workflows/deploy.yml` — GitHub Actions: клонирует `Telegramsjs/telegramsjs` (только `typings/`), считает покрытие, собирает и выкладывает через `wrangler deploy`.
Запускается при push, вручную, раз в сутки и по `repository_dispatch: typings-updated` (можно дёргать из репозитория библиотеки после релиза).
Нужны секреты репозитория: `CLOUDFLARE_API_TOKEN` (шаблон «Edit Cloudflare Workers») и `CLOUDFLARE_ACCOUNT_ID`.

Локально: `npx wrangler login`, затем `npm run deploy` (сборка + деплой) или `npm run cf:dev` (проверка в локальном workerd).
Через Git-интеграцию Cloudflare (Workers Builds): build command `npm run build`, deploy command `npx wrangler deploy`; typings возьмутся из `node_modules/telegramsjs` (последний релиз в npm).

## Структура

```
cli/
  index.mjs          команды CLI (generate / watch / dev / build / preview / coverage / init)
  lib/parser.mjs     .d.ts → JSON-модель (TypeScript Compiler API)
  lib/model.mjs      слаги, URL, якоря, резолвер ссылок между типами
  lib/render.mjs     модель → Markdown-страницы Starlight + sidebar
  lib/generate.mjs   запись файлов, удаление устаревших, coverage
  lib/i18n.mjs       подписи en / ru / uk
src/components/      Head, SiteTitle, ThemeSelect, Footer, Sidebar(+SidebarNode) — переопределения Starlight
                     ApiExplorer, CategoryBoard, SectionBoard, HomeStats, SeasonMenu
                     общие: Stats, SearchField, Empty, KindIcon
src/lib/data.ts      сгенерированные данные (stats/explorer) + типы и подписи видов
src/lib/filter.ts    общие помощники живого фильтра, кнопок-переключателей и счётчиков
src/pages/           seasons.css (палитры режимов) и hats/*.svg — собираются из src/seasons
src/seasons/         modes.ts (все режимы), runtime.js (выбор режима по дате), effects.ts (эффекты и пасхалки)
src/styles/          theme.css, effects.css, sidebar.css, search.css, api.css
src/content/docs/    контент Starlight (api/ — генерируется)
astro.config.mjs     Starlight + сгенерированный сайдбар
tsdocs.config.mjs    настройки CLI
```

Требуется Node.js ≥ 20.3 (рекурсивный `fs.watch`).
