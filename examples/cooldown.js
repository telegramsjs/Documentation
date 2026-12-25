import { LimitedCollection } from "@telegram.ts/collection";
import { client } from "./bot.js";

const PAUSE = 30_000; // half a minute, in milliseconds

// User id → when the user took the bonus and how much they have.
// Not more than 10 000 users: a new one pushes out the oldest, so the memory never runs out.
const users = new LimitedCollection({ maxSize: 10_000 });

client.on("message", async (msg) => {
  if (msg.content !== "/bonus") return;

  const user = users.get(msg.author.id) ?? { name: msg.author.firstName, takenAt: 0, coins: 0 };
  const left = user.takenAt + PAUSE - Date.now();

  if (left > 0) {
    await msg.reply(`Come back in ${Math.ceil(left / 1000)} s.`);
    return;
  }

  user.takenAt = Date.now();
  user.coins += 10;
  users.set(msg.author.id, user);

  await msg.reply(`+10 coins! You have ${user.coins}.`);
});

client.on("message", async (msg) => {
  if (msg.content !== "/top") return;

  const lines = users
    .toSorted((a, b) => b.coins - a.coins)
    .first(5)
    .map((user, index) => `${index + 1}. ${user.name}: ${user.coins}`);

  await msg.reply(lines.join("\n") || "Nobody has taken /bonus yet.");
});
