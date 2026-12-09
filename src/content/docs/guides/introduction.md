---
title: Introduction
description: What telegramsjs is and how this documentation is organised.
---

`telegramsjs` is a [Node.js](https://nodejs.org) module for building bots on the [Telegram Bot API](https://core.telegram.org/bots/api).

- **Object-oriented** — updates arrive as rich classes (`Message`, `Chat`, `User`, `CallbackQuery`…) with methods to act on them.
- **Predictable abstractions** — camelCase options that map 1:1 to Bot API parameters.
- **Performant** — built-in caching managers for users and chats.
- **Complete** — covers the whole Telegram Bot API.

## How these docs are organised

| Section                                                | What's inside                                                                |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| [Guide](/guides/getting-started/)                      | Installation and a first bot.                                                |
| [API reference → Classes](/api/classes/)               | High-level classes you work with: clients, structures, builders, collectors. |
| [API reference → Interfaces / Types](/api/interfaces/) | Option objects, event handler maps, helper types.                            |
| [API reference → Constants](/api/constants/)           | `Events`, `MarkupStyles`, permission flags and other runtime values.         |
| [API reference → Telegram Bot API](/api/telegram/bot/) | Raw Bot API objects as Telegram defines them (snake_case).                   |

:::tip
The API reference is **generated automatically** from the library's `typings/` folder by the bundled CLI, so it always matches the published typings. See [Docs CLI](/guides/cli/).
:::

## Optional packages

- [`@telegram.ts/collection`](https://github.com/telegramsjs/collection) — collection utilities.
- [`@telegram.ts/types`](https://github.com/telegramsjs/types) — TypeScript types for Telegram API objects.
- [`@telegram.ts/emoji`](https://github.com/telegramsjs/emoji) — emoji utilities.
- [`@telegram.ts/formatters`](https://github.com/telegramsjs/formatters) — text and message formatters.
