import { InlineKeyboardBuilder, KeyboardBuilder, MarkupStyles } from "telegramsjs";
import { client } from "./bot.js";

const counter = (value) =>
  new InlineKeyboardBuilder()
    .text("−1", `count:${value - 1}`, { style: MarkupStyles.Danger })
    .text("+1", `count:${value + 1}`, { style: MarkupStyles.Success })
    .row()
    .url("Documentation", "https://telegramsjs.dev");

client.on("message", async (msg) => {
  // Buttons under the message
  if (msg.content === "/menu") {
    await msg.reply("Counter: 0", { replyMarkup: counter(0) });
  }

  // Buttons instead of the phone keyboard
  if (msg.content === "/keyboard") {
    const keyboard = new KeyboardBuilder().text("👍 Like").text("👎 Dislike").resized().oneTime();
    await msg.reply("How is it?", { replyMarkup: keyboard });
  }

  if (msg.content === "👍 Like" || msg.content === "👎 Dislike") {
    await msg.reply("Thanks for the answer!", { replyMarkup: { remove_keyboard: true } });
  }
});

client.on("callbackQuery", async (query) => {
  if (!query.data?.startsWith("count:")) return;

  const value = Number(query.data.slice("count:".length));
  await query.message?.edit(`Counter: ${value}`, { replyMarkup: counter(value) });
  // Always answer the query, otherwise the button keeps loading.
  await query.send(`Now it is ${value}`);
});
