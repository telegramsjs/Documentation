// Every import adds the listeners of one example to the same bot
import { client } from "./bot.js";
import "./keyboards.js";
import "./dialog.js";
import "./files.js";
import "./errors.js";
import "./stars.js";
import "./invites.js";
import "./stickers.js";
import "./channels.js";
import "./cooldown.js";

const commands = [
  { command: "menu", description: "A counter with buttons under the message" },
  { command: "confirm", description: "Ask a question and wait for one press" },
  { command: "keyboard", description: "Buttons instead of the phone keyboard" },
  { command: "order", description: "A dialog with questions" },
  { command: "photo", description: "Send a photo by URL" },
  { command: "report", description: "Send a file created in the memory" },
  { command: "source", description: "Send a file from the disk" },
  { command: "crash", description: "An error that doesn't stop the bot" },
  { command: "blocked", description: "Handle a refusal of Telegram" },
  { command: "burst", description: "Several messages with a retry on 429" },
  { command: "buy", description: "Pay 1 Telegram Star and get it back" },
  { command: "invite", description: "An invite link with buttons, for groups" },
  { command: "undo", description: "Remove the last sticker from your set" },
  { command: "rename", description: "Rename your set: /rename My cats" },
  { command: "bonus", description: "Coins once in 30 seconds" },
  { command: "top", description: "Who has the most coins" },
];

// Show the commands in the "Menu" button of the chat
client.on("ready", async ({ user }) => {
  await user.setCommands(commands);
});

client.on("message", async (msg) => {
  if (msg.content !== "/start") return;

  const list = commands.map(({ command, description }) => `/${command} — ${description}`).join("\n");
  await msg.reply(`Try the examples:\n\n${list}\n\nOr send me any file or sticker.`);
});
