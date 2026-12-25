import { ErrorCodes, InlineKeyboardBuilder, KeyboardBuilder, MarkupStyles, TelegramError } from "telegramsjs";
import { client } from "./bot.js";

// /menu: a counter with buttons under the message

function counterKeyboard(value) {
  return new InlineKeyboardBuilder()
    .text("−1", `count:${value - 1}`, { style: MarkupStyles.Danger })
    .text("+1", `count:${value + 1}`, { style: MarkupStyles.Success })
    .row() // the next buttons go on a new line
    .url("Documentation", "https://telegramsjs.dev");
}

client.on("message", async (msg) => {
  if (msg.content !== "/menu") return;

  await msg.reply("Counter: 0", { replyMarkup: counterKeyboard(0) });
});

client.on("callbackQuery", async (query) => {
  // Other buttons of the bot get here too, so check that this one belongs to the counter
  if (!query.data?.startsWith("count:")) return;

  const value = Number(query.data.slice("count:".length)); // "count:5" → 5

  await query.send(`Now it is ${value}`);
  await query.message?.edit(`Counter: ${value}`, { replyMarkup: counterKeyboard(value) });
});

// /confirm: ask a question and wait for one press

client.on("message", async (msg) => {
  if (msg.content !== "/confirm") return;

  const keyboard = new InlineKeyboardBuilder().text("Delete", "yes", { style: MarkupStyles.Danger }).text("Cancel", "no");
  const question = await msg.reply("Delete all notes?", { replyMarkup: keyboard });

  try {
    const press = await question.awaitMessageComponent({
      time: 30_000,
      filter: (query) => query.author.id === msg.author.id, // only the author of the command may answer
    });

    await press.send(""); // stops the loading indicator on the button
    await question.edit(press.data === "yes" ? "Deleted (not really, this is a test)." : "Nothing is deleted.");
  } catch (error) {
    const timeIsUp = error instanceof TelegramError && error.code === ErrorCodes.ComponentNotCollected;
    if (!timeIsUp) throw error;

    await question.edit("No answer for 30 seconds, nothing is deleted.");
  }
});

// /keyboard: buttons instead of the phone keyboard

const LIKE = "👍 Like";
const DISLIKE = "👎 Dislike";

client.on("message", async (msg) => {
  if (msg.content === "/keyboard") {
    const keyboard = new KeyboardBuilder().text(LIKE).text(DISLIKE).resized();
    await msg.reply("How is it?", { replyMarkup: keyboard });
  }

  // A press on such a button is an ordinary message with the text of the button
  if (msg.content === LIKE || msg.content === DISLIKE) {
    await msg.reply("Thanks for the answer!", { replyMarkup: { remove_keyboard: true } });
  }
});
