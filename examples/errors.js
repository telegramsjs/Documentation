import { HTTPResponseError } from "telegramsjs";
import { client } from "./bot.js";

// /crash: a mistake in the code. The bot keeps working, and the user gets an answer instead of silence.

client.on("message", async (msg) => {
  if (msg.content !== "/crash") return;

  try {
    throw new Error("Test error"); // imagine a broken database here
  } catch (error) {
    await msg.reply("Something went wrong, try again later.");
    throw error; // goes to the "error" listener in bot.js, which logs it
  }
});

// /blocked: Telegram refuses a request

client.on("message", async (msg) => {
  if (msg.content !== "/blocked") return;

  try {
    await client.sendMessage({ chatId: 1, text: "Hello?" }); // there is no such chat
  } catch (error) {
    if (!(error instanceof HTTPResponseError)) throw error; // not an answer of Telegram, for example no internet

    await msg.reply(`Telegram answered ${error.code}: ${error.description}`);
  }
});

// /burst: many messages in a row. Telegram may ask to slow down with the error 429.

/** Sends the request again after the error 429, up to 3 times in total. */
async function withRetry(request, attempts = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      const retryAfter = error instanceof HTTPResponseError && error.retryAfter;
      if (!retryAfter || attempt === attempts) throw error;

      // No pause is needed here: the library itself holds the next request to this chat until the time is up
      console.log(`Telegram asks to wait ${retryAfter} s`);
    }
  }
}

client.on("message", async (msg) => {
  if (msg.content !== "/burst") return;

  for (let i = 1; i <= 5; i++) {
    await withRetry(() => msg.chat.send(`Message ${i} of 5`));
  }
});
