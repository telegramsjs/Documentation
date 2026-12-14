import { client } from "./bot.js";

const MAX_SIZE = 20 * 1024 * 1024; // A bot can't download larger files

client.on("message", async (msg) => {
  // A file by its URL: Telegram downloads it itself
  if (msg.content === "/photo") {
    await msg.chat?.sendPhoto("https://raw.githubusercontent.com/Sempai-07/Telegramsjs/main/docs/avatar.png", { caption: "Sent by URL" });
  }

  // A file created in memory. For a file on the disk pass createReadStream("report.txt").
  if (msg.content === "/report") {
    const report = Buffer.from(`Report for ${msg.author?.firstName}\n${new Date().toISOString()}\n`);
    await msg.chat?.sendDocument({ source: { media: report, filename: "report.txt" } });
  }

  // A file sent by the user
  if (msg.document) {
    if ((msg.document.size ?? 0) > MAX_SIZE) {
      await msg.reply("The file is larger than 20 MB.");
      return;
    }

    const data = await msg.document.download();
    await msg.reply(`Downloaded ${msg.document.name ?? "the file"}: ${data.length} bytes`);
  }
});
