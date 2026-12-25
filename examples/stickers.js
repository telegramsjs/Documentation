import { HTTPResponseError } from "telegramsjs";
import { client } from "./bot.js";

/** Every user has one set. Telegram requires the name to end with "_by_" and the username of the bot. */
const setNameOf = (user) => `user${user.id}_by_${client.user.username}`;

/** Returns the set of the user or null if it is not created yet. */
async function findSet(user) {
  try {
    return await client.getStickerSet(setNameOf(user));
  } catch (error) {
    const notFound = error instanceof HTTPResponseError && error.code === 400;
    if (notFound) return null;
    throw error;
  }
}

function formatOf(sticker) {
  if (sticker.animated) return "animated";
  if (sticker.video) return "video";
  return "static";
}

// Send any sticker: the bot puts it into your own set
client.on("message", async (msg) => {
  const { sticker } = msg;
  if (sticker?.type !== "regular") return;

  const item = {
    sticker: sticker.id, // the file is already on Telegram, so its file_id is enough
    format: formatOf(sticker),
    emoji_list: [sticker.emoji ?? "🙂"],
  };

  const set = await findSet(msg.author);
  if (set) {
    await set.add(msg.author.id, item);
  } else {
    await client.createNewStickerSet({
      userId: msg.author.id,
      name: setNameOf(msg.author),
      title: `Stickers of ${msg.author.firstName}`.slice(0, 64),
      stickers: [item],
    });
  }

  await msg.reply(`Added: https://t.me/addstickers/${setNameOf(msg.author)}`);
});

// /undo removes the last sticker, /rename My cats changes the title
client.on("message", async (msg) => {
  const [command, ...words] = (msg.content ?? "").split(" ");
  if (command !== "/undo" && command !== "/rename") return;

  const set = await findSet(msg.author);
  if (!set) {
    await msg.reply("You have no set yet. Send me any sticker.");
    return;
  }

  if (command === "/undo") {
    const last = set.stickers.at(-1);
    await last?.delete();
    await msg.reply(last ? "The last sticker is removed." : "The set is already empty.");
  }

  if (command === "/rename") {
    const title = words.join(" ").slice(0, 64);
    if (title) await set.setTitle(title);
    await msg.reply(title ? `The set is now called "${title}".` : "Write the name after the command: /rename My cats");
  }
});
