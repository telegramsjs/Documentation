import { client } from "./bot.js";

const MINUTE = 60_000;

/** Asks a question and returns the answer of the same user, or null after a minute of silence or /cancel. */
async function ask(msg, question) {
  await msg.chat.send(question);
  const [answers] = await msg.awaitMessage({
    time: MINUTE,
    filter: (answer) => answer.author?.id === msg.author?.id && Boolean(answer.content),
  });
  const text = answers.first()?.content;
  return !text || text === "/cancel" ? null : text;
}

async function order(msg) {
  const name = await ask(msg, "What is your name? Send /cancel to stop.");
  if (!name) return "The order is cancelled.";

  for (;;) {
    const answer = await ask(msg, "How many pizzas, from 1 to 10?");
    if (!answer) return "The order is cancelled.";

    const count = Number(answer);
    if (Number.isInteger(count) && count >= 1 && count <= 10) return `Done, ${name}! Pizzas in the order: ${count} 🍕`;
    await msg.chat.send("That is not a number from 1 to 10.");
  }
}

client.on("message", async (msg) => {
  if (msg.content === "/order") await msg.chat?.send(await order(msg));
});
