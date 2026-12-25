---
title: Updating to 4.18
description: What to change in your bot for telegramsjs 4.18, before and after, and examples of the new features.
---

telegramsjs 4.18 makes bots safer and faster, but some old code has to be changed. Here is the code before and after for the changes that most bots meet, and then examples of the new features. The full list is in the [changelog](/changelog/).

```sh
npm install telegramsjs@latest
```

Node.js 18 or newer is required.

## What to check first

| If your bot…                                       | See                                                               |
| -------------------------------------------------- | ----------------------------------------------------------------- |
| listens to the `error` event                       | [Errors](#errors-of-the-client)                                   |
| sends files from the disk                          | [Local files](#local-files)                                       |
| works in channels or with business accounts        | [Channel posts](#channel-posts-and-business-messages)             |
| calls `login()` without `catch`                    | [Start of the bot](#start-of-the-bot)                             |
| works by webhook                                   | [Webhook](#webhook)                                               |
| saves the ids of groups                            | [Groups that become supergroups](#groups-that-become-supergroups) |
| uses `collector.next`                              | [Collectors](#collectors)                                         |
| reads `client.updates` or needs an unlimited cache | [Cache](#cache)                                                   |

## Before and after

Red lines are the old code, green lines are the new one.

### Errors of the client

The listener gets the error first and the offset second, not an array. The old code with `[offset, error]` fails on the first error.

```js del={1} ins={2}
client.on("error", ([offset, error]) => console.error(error));
client.on("error", (error, offset) => console.error(error));
```

Errors of `async` listeners now come here too, so you don't need `process.on("unhandledRejection")` for them.

### Local files

A string is always a `file_id` or a URL. Pass a path to a file explicitly:

```js del={1} ins={2}
await msg.chat.sendPhoto("./cat.jpg");
await msg.chat.sendPhoto({ source: { media: "./cat.jpg" } });
```

Before, a bot that sent back a text from a user could upload a private file of the server. Now this is impossible. Streams and `Buffer` work as before.

### Channel posts and business messages

`message` now fires only in private chats and groups. The other kinds have their own events:

```js del={1-3} ins={4-6}
client.on("message", (msg) => {
  if (msg.chat.type === "channel") console.log("New post:", msg.content);
});
client.on("channelPost", (post) => {
  console.log("New post:", post.content);
});
```

| What happens                       | New               | Edited                  |
| ---------------------------------- | ----------------- | ----------------------- |
| A message in a private chat, group | `message`         | `messageUpdate`         |
| A post in a channel                | `channelPost`     | `channelPostUpdate`     |
| A message to a business account    | `businessMessage` | `businessMessageUpdate` |
| The bot is mentioned as a guest    | `guestMessage`    | —                       |

In a `message` listener `msg.chat` and `msg.author` always exist now, so the checks for `undefined` are no longer needed.

### Start of the bot

If the bot can't start, for example the token is wrong, `login()` rejects. Before, this error went to the `error` event.

```js del={1} ins={2-5}
client.login();
client.login().catch((error) => {
  console.error("Could not start the bot:", error.message);
  process.exit(1);
});
```

If the token is revoked later or another copy of the bot starts, polling stops and the `disconnect` event fires. Before, the bot repeated the failed request forever.

### Webhook

- Without `port` the server listens on the port of `url`, 443 for HTTPS. Behind a proxy always set the local port.
- The server accepts connections from everywhere. Set `host` if only a proxy on the same computer should reach it.
- `secretToken` is made by the library if you don't set it.

```js
await client.login({
  webhook: {
    url: "https://bot.example.com/telegram",
    port: 3000, // the local port behind the proxy
    host: "127.0.0.1", // only connections from this computer
  },
});
```

### Groups that become supergroups

When a group becomes a supergroup, it gets a new id. The old group sends a message with the new id, which is now in `migrateToChatId`:

```js del={2} ins={3}
client.on("message", (msg) => {
  if (msg.migrateFromChatId) console.log("New id:", msg.migrateFromChatId);
  if (msg.migrateToChatId) console.log("New id:", msg.migrateToChatId);
});
```

`migrateFromChatId` is now in the first message of the supergroup and holds the old id, as in the Bot API.

### Collectors

If the collector ends before the next item, `next` rejects with an error, not with the collection. The collected items are in `collector.collected`.

```js del={6} ins={7-8}
const collector = msg.createMessageCollector({ time: 30_000 });

try {
  const answer = await collector.next;
  console.log(answer.content);
} catch (collected) {
} catch (error) {
  console.log(error.message, collector.collected.size);
}
```

### Refunds in the list of transactions

A refund has the same id as the payment, and before it replaced the payment in the list. Now both are there, and the key of the refund ends with `:refund`:

```js
const { transactions } = await client.getStarTransactions();

const payment = transactions.get(paymentId);
const refund = transactions.get(`${paymentId}:refund`);
console.log(refund ? "Returned" : "Paid", payment?.amount);
```

### Cache

The client keeps up to 10 000 chats and 10 000 users, before there was no limit. Raw updates are not kept at all. To return the old behavior:

```js
const client = new TelegramClient(token, {
  chatCacheMaxSize: -1, // no limit
  userCacheMaxSize: -1,
  updateCacheMaxSize: 1000, // only if you read client.updates
});
```

## New features

### Stop without losing work

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

`destroy()` waits for the commands that are still running. `timeout` limits the waiting, in milliseconds:

```js
process.once("SIGTERM", async () => {
  await client.destroy({ timeout: 10_000 });
  process.exit(0);
});
```

### Don't lose updates in a crash

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

Usually Telegram forgets an update as soon as the bot has received it. With `atLeastOnce` it waits until the listeners have finished. If the process crashes in the middle, the update arrives again after the restart.

```js
await client.login({ polling: { atLeastOnce: true } });
```

The same update can then arrive twice, so make important actions safe to repeat. For example, check in the database that the payment is new.

### Limit a download

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

`maxSize` stops the download of a file that is too large, `timeout` stops a download that hangs:

```js
client.on("message", async (msg) => {
  if (!msg.document) return;

  const data = await msg.document.download({
    maxSize: 5 * 1024 * 1024, // 5 MB
    timeout: 10_000, // no new data for 10 seconds
  });
  await msg.reply(`Downloaded ${data.length} bytes`);
});
```

### Read the reason of a refusal

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

The numbers that Telegram sends with an error are now fields of [`HTTPResponseError`](/api/classes/http-response-error/):

```js del={5} ins={6-7}
try {
  await client.sendMessage({ chatId, text: "Hello!" });
} catch (error) {
  if (!(error instanceof HTTPResponseError)) throw error;
  if (error.parameters?.retry_after) console.log("Wait", error.parameters.retry_after);
  if (error.retryAfter) console.log("Wait", error.retryAfter, "seconds");
  if (error.migrateToChatId) console.log("The group has a new id:", error.migrateToChatId);
}
```

### Collect an album

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

Telegram sends an album as separate messages with the same `mediaGroupId`. Wait a moment to get them all and answer once:

```js
const albums = new Map();

client.on("message", async (msg) => {
  const id = msg.mediaGroupId;
  if (!id) return;

  if (albums.has(id)) {
    albums.get(id).push(msg);
    return;
  }

  const album = [msg];
  albums.set(id, album);

  await new Promise((resolve) => setTimeout(resolve, 1000)); // the other parts arrive right after the first one
  albums.delete(id);
  await msg.reply(`Files in the album: ${album.length}`);
});
```

### More data in a message

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

| Field           | What it holds                                               |
| --------------- | ----------------------------------------------------------- |
| `pinnedMessage` | The message that was pinned                                 |
| `originalStory` | The story the user replies to; `story` is a forwarded story |
| `replyMarkup`   | The inline keyboard under the message                       |
| `invoice`       | The invoice, if the message is one                          |
| `mediaSpoiler`  | `true`, if the photo or the video is hidden by a spoiler    |

```js
client.on("message", (msg) => {
  if (msg.pinnedMessage) console.log("Pinned:", msg.pinnedMessage.content);
  if (msg.originalStory) console.log("Reply to the story", msg.originalStory.id);
});
```

A paid live photo is in [`PaidMedia`](/api/classes/paid-media/) now, check it with `isLivePhoto()`.

### Remove reactions

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

A moderator bot can remove a reaction from one message or all the reactions of a member. The bot needs the right to delete messages.

```js
const member = await client.getChatMember(msg.chat.id, msg.author.id);

await member.deleteReaction(msg.id); // from this message
await member.deleteAllReactions(); // from all recent messages
```

### Manage an invite link

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

A link knows its chat, so you can change and close it directly. The bot must be an administrator with the right to invite users.

```js
const invite = await msg.chat.createInvite({ name: "For friends", memberLimit: 10 });
await msg.reply(invite.link);

await invite.edit({ memberLimit: 50 }); // more places
await invite.revoke(); // the link no longer works
```

A complete command with buttons is in the recipe [Invite links](/cookbook/invites/).

### Manage a sticker set

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

The bot can change only the sets that it created:

```js
const set = await client.getStickerSet("my_stickers_by_my_bot");

await set.setTitle("My best stickers");
await set.add(msg.author.id, {
  sticker: { source: { media: "./cat.webp" } },
  format: "static",
  emoji_list: ["🐱"],
});
```

### Pin without a sound

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

```js del={1} ins={2}
await msg.pin({ notification: true });
await msg.pin({ disableNotification: true });
```

`notification` still works and means the same, but its name was confusing. In the same way [`KeyboardBuilder`](/api/classes/keyboard-builder/) has got `forceReply()` instead of the misspelled `forceReplay()`.

### Messages of a business account

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

Business messages have their own event and can be marked as read. They are not requested by default, so add them to `allowedUpdates`:

```js
client.on("businessMessage", async (msg) => {
  await msg.read();
  await msg.reply("Thank you, we will answer soon!");
});

await client.login({
  polling: {
    allowedUpdates: [...DefaultPollingParameters.allowedUpdates, "business_message"],
  },
});
```

### A collection with a limit

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new collection 2.2.0</span></p>

[`LimitedCollection`](/packages/collection/limited-collection/) from `@telegram.ts/collection` removes the oldest entry when it is full. It suits everything that the bot remembers for a while:

```js
import { LimitedCollection } from "@telegram.ts/collection";

const lastMessages = new LimitedCollection({ maxSize: 100 });

for (let id = 1; id <= 101; id++) lastMessages.set(id, `Message ${id}`);
console.log(lastMessages.size, lastMessages.has(1)); // 100 false
```

The same version has `symmetricDifference()`: entries that are only in one of two collections. For entries that are missing in the other one use `subtract()`.

### Run on Bun

<p class="tsd-member-meta"><span class="tsd-badge tsd-badge-new">new 4.18.0</span></p>

The library now works on [Bun](https://bun.sh): before, requests with parameters failed there. Install it with `bun add telegramsjs` and start the bot with `bun bot.js`. Bun reads `.env` itself.

## See it in work

All recipes of the [cookbook](/cookbook/) are written for 4.18. These ones show the new features:

- [Invite links](/cookbook/invites/): create, change and close a link with buttons.
- [Sticker sets](/cookbook/stickers/): collect stickers into the user's own set.
- [Channels and business](/cookbook/channels/): the new events.
- [Cooldowns and memory](/cookbook/cooldown/): `LimitedCollection`.
- [Files](/cookbook/files/) and [errors](/cookbook/errors/): local files, limits of a download, `retryAfter`.
