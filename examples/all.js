import { client } from "./bot.js";
import "./keyboards.js";
import "./dialog.js";
import "./files.js";
import "./errors.js";
import "./stars.js";

const commands = [
  { command: "menu", description: "Buttons under a message" },
  { command: "keyboard", description: "Buttons instead of the phone keyboard" },
  { command: "order", description: "A dialog with questions" },
  { command: "photo", description: "Send a photo by URL" },
  { command: "report", description: "Send a generated file" },
  { command: "crash", description: "An error that doesn't stop the bot" },
  { command: "burst", description: "Several messages with a retry on 429" },
  { command: "blocked", description: "Handle an error of the Bot API" },
  { command: "buy", description: "Pay 1 Telegram Star and get it back" },
];

client.on("ready", async ({ user }) => {
  await user.setCommands(commands);
});

client.on("message", async (msg) => {
  if (msg.content !== "/start") return;
  const list = commands.map(({ command, description }) => `/${command} — ${description}`).join("\n");
  await msg.reply(`Try the examples:\n\n${list}\n\nOr send me any file.`);
});
