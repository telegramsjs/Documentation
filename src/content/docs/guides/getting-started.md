---
title: Getting started
description: Create a bot, install telegramsjs and write the first commands step by step.
---

In a few minutes you will have a bot that answers a command and reacts to a button. You need [Node.js](https://nodejs.org) 18 or newer, check it with `node --version`.

## 1. Get a token

1. Open [@BotFather](https://t.me/BotFather) in Telegram and send `/newbot`.
2. Choose a name and a username, the username must end with `bot`.
3. Copy the token from the answer. It looks like `123456:ABC-DEF`.

:::caution
Anyone who has the token controls the bot. Don't publish it and don't commit it to git.
:::

## 2. Create a project

```sh
mkdir my-bot
cd my-bot
npm init -y
npm pkg set type=module
npm install telegramsjs
```

`type=module` turns on `import` in `.js` files. On Deno, install the library from [JSR](https://jsr.io/@telegramts/telegramsjs) with `deno add jsr:@telegramts/telegramsjs`. On Bun, run `bun add telegramsjs`, version 4.18 or newer.

## 3. Write the bot

Create the file `bot.js`:

```js title="bot.js"
import { TelegramClient, InlineKeyboardBuilder } from "telegramsjs";

const client = new TelegramClient(process.env.BOT_TOKEN);

// Fires once, when the bot has started
client.on("ready", async ({ user }) => {
  await user.setCommands([{ command: "start", description: "Show the menu" }]);
  console.log(`Bot @${user.username} is ready!`);
});

// Fires on every message in private chats and groups
client.on("message", async (msg) => {
  if (msg.content !== "/start") return;

  const menu = new InlineKeyboardBuilder().text("Say hello", "hello").url("Documentation", "https://telegramsjs.dev");
  await msg.reply("What shall we do?", { replyMarkup: menu });
});

// Fires on a press of a button
client.on("callbackQuery", async (query) => {
  if (query.data === "hello") await query.send(`Hello, ${query.author.firstName}!`);
});

// Without this listener an error in a command stops the bot
client.on("error", (error) => console.error(error));

client.login().catch((error) => {
  console.error("Could not start the bot:", error.message);
  process.exit(1);
});
```

With CommonJS replace the first line with `const { TelegramClient, InlineKeyboardBuilder } = require("telegramsjs");`.

## 4. Run it

Create the file `.env` with your token:

```ini title=".env"
BOT_TOKEN=123456:ABC-DEF
```

Start the bot, the flag `--env-file` needs Node.js 20.6 or newer:

```sh
node --env-file=.env bot.js
```

The terminal shows `Bot @your_bot is ready!`. Send the bot `/start` and press the button.

## How it works

- **The client** connects to Telegram. `client.login()` starts long polling: the bot itself asks for updates, so it works on any computer without a domain.
- **Events** tell what has happened: `message`, `callbackQuery` and [others](/api/constants/events/). `client.on()` adds a function that handles the event.
- **Objects** have methods for actions. `msg` is a [`Message`](/api/classes/message/), so `msg.reply()` answers it, and `msg.chat.send()` writes to the same chat without a quote.
- **Options** are the last argument: `{ replyMarkup: menu }`. The names are the same as in the [Bot API](https://core.telegram.org/bots/api), but in camelCase: `reply_markup` → `replyMarkup`.
- **`await`** waits until Telegram has done the action. Without it an error of the action doesn't get to the `error` listener.

## If something doesn't work

| What you see                                       | What to do                                                            |
| -------------------------------------------------- | --------------------------------------------------------------------- |
| `A token must be specified…`                       | Check `BOT_TOKEN` in `.env` and the flag `--env-file=.env`.           |
| `Could not start the bot: Unauthorized`            | The token is wrong. Copy it from @BotFather again.                    |
| `Conflict: terminated by other getUpdates request` | The bot already runs in another window or on a server. Stop it there. |
| `Cannot use import statement outside a module`     | Run `npm pkg set type=module` in the folder of the project.           |

## Where to go next

- [Cookbook](/cookbook/) — runnable examples with explanations: keyboards, dialogs, files, payments, webhook.
- [Updating to 4.18](/guides/update-4-18/) — for bots written for older versions, and examples of the new features.
- [`TelegramClient`](/api/classes/telegram-client/) — options, `login()`, polling and webhooks.
- [`Message`](/api/classes/message/) — replying, editing, reacting, forwarding.
- [`InlineKeyboardBuilder`](/api/classes/inline-keyboard-builder/) — building keyboards.
