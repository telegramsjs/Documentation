---
title: Getting started
description: Install telegramsjs and run your first bot.
---

## Install

```sh
npm install telegramsjs
```

Requires Node.js 14 or newer. On Deno, install it from [JSR](https://jsr.io/@telegramts/telegramsjs):

```sh
deno add jsr:@telegramts/telegramsjs
```

Get a bot token from [@BotFather](https://t.me/BotFather).

## Your first bot

```js
// ESM / TypeScript
import { TelegramClient, InlineKeyboardBuilder, MarkupStyles } from "telegramsjs";
// CommonJS
// const { TelegramClient, InlineKeyboardBuilder, MarkupStyles } = require("telegramsjs");

const client = new TelegramClient("TELEGRAM_BOT_TOKEN");

client.on("ready", async ({ user }) => {
  await user.setCommands([{ command: "/start", description: "Starting command" }]);
  console.log(`Bot @${user.username} is ready!`);
});

client.on("message", async (msg) => {
  if (msg.content === "/start") {
    const menu = new InlineKeyboardBuilder()
      .text("Pay", "menu_pay", { style: MarkupStyles.Green })
      .text("Rules", "menu_rules", { style: MarkupStyles.Danger })
      .row()
      .text("Home", "menu_home", { style: MarkupStyles.Primary });

    await msg.chat.send("Panel for payment", { replyMarkup: menu });
  }
});

client.login();
```

## Where to go next

- [Cookbook](/cookbook/) — runnable examples: keyboards, dialogs, files, payments, webhook.
- [`TelegramClient`](/api/classes/telegram-client/) — options, `login()`, polling and webhooks.
- [`Events`](/api/constants/events/) — every event name you can listen to.
- [`Message`](/api/classes/message/) — replying, editing, reacting, forwarding.
- [`InlineKeyboardBuilder`](/api/classes/inline-keyboard-builder/) — building keyboards.
