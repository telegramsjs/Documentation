import { HTTPResponseError } from "telegramsjs";
import { client } from "./bot.js";

const sleep = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

/** Wraps a listener: an error in it is logged and doesn't stop the bot. */
const safe = (listener) => async (msg) => {
  try {
    await listener(msg);
  } catch (error) {
    console.error("Listener error:", error);
    await msg.chat?.send("Something went wrong, try again later.").catch(() => {});
  }
};

/** Repeats the request when Telegram asks to slow down (error 429). */
async function withRetry(request, attempts = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      const retryAfter = error instanceof HTTPResponseError && error.parameters?.retry_after;
      if (!retryAfter || attempt === attempts) throw error;
      await sleep(retryAfter);
    }
  }
}

client.on(
  "message",
  safe(async (msg) => {
    if (msg.content === "/crash") throw new Error("Test error");

    if (msg.content === "/burst") {
      for (let i = 1; i <= 5; i++) await withRetry(() => msg.chat.send(`Message ${i} of 5`));
    }

    if (msg.content === "/blocked") {
      try {
        await client.sendMessage({ chatId: 1, text: "Hello?" });
      } catch (error) {
        if (!(error instanceof HTTPResponseError)) throw error;
        // 400: no such chat, 403: the user blocked the bot
        await msg.reply(`Telegram answered ${error.code}: ${error.description}`);
      }
    }
  }),
);
