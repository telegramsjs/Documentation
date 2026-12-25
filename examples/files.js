import { fileURLToPath } from "node:url";
import { client } from "./bot.js";

const MAX_SIZE = 20 * 1024 * 1024; // 20 MB, a bot can't download larger files
const PHOTO_URL = "https://raw.githubusercontent.com/Sempai-07/Telegramsjs/main/docs/avatar.png";

client.on("message", async (msg) => {
  // From the internet: Telegram downloads the file from the URL itself
  if (msg.content === "/photo") {
    await msg.chat.sendPhoto(PHOTO_URL, { caption: "Sent by URL" });
  }

  // From the memory: the file is created in the code and never saved to the disk
  if (msg.content === "/report") {
    const report = Buffer.from(`Report for ${msg.author.firstName}\n${new Date().toISOString()}\n`);
    await msg.chat.sendDocument({ source: { media: report, filename: "report.txt" } });
  }

  // From the disk: the path goes into source.media. This command sends the file you are reading now.
  if (msg.content === "/source") {
    const path = fileURLToPath(import.meta.url);
    await msg.chat.sendDocument({ source: { media: path } }, { caption: "The code of this example" });
  }
});

// The other way round: the user sends a file and the bot downloads it
client.on("message", async (msg) => {
  const file = msg.document;
  if (!file) return;

  if ((file.size ?? 0) > MAX_SIZE) {
    await msg.reply("The file is larger than 20 MB.");
    return;
  }

  const data = await file.download({ maxSize: MAX_SIZE }); // a Buffer with the content
  await msg.reply(`Downloaded ${file.name ?? "the file"}: ${data.length} bytes`);
});
