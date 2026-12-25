import { client } from "./bot.js";

const ANSWER_TIME = 60_000; // one minute, in milliseconds

/** An answer is any text or /cancel. Photos and other commands are skipped. */
function isAnswer(text) {
  return Boolean(text) && (text === "/cancel" || !text.startsWith("/"));
}

/** Asks a question and waits for the answer. Returns null if the user sent /cancel or was silent for a minute. */
async function ask(msg, question) {
  await msg.chat.send(question);

  const [answers] = await msg.awaitMessage({
    time: ANSWER_TIME,
    filter: (answer) => answer.author?.id === msg.author.id && isAnswer(answer.content),
  });

  const text = answers.first()?.content;
  return !text || text === "/cancel" ? null : text;
}

/** Repeats the question until the answer is a number from 1 to 10. */
async function askCount(msg) {
  for (;;) {
    const answer = await ask(msg, "How many pizzas, from 1 to 10?");
    if (!answer) return null;

    const count = Number(answer);
    if (Number.isInteger(count) && count >= 1 && count <= 10) return count;

    await msg.chat.send("That is not a number from 1 to 10.");
  }
}

/** The whole dialog. Returns the last message of the bot. */
async function takeOrder(msg) {
  const name = await ask(msg, "What is your name? Send /cancel to stop.");
  if (!name) return "The order is cancelled.";

  const count = await askCount(msg);
  if (!count) return "The order is cancelled.";

  return `Done, ${name}! Pizzas in the order: ${count} 🍕`;
}

// Users who are answering now. Without it a second /order would start another dialog on top of the first one.
const busy = new Set();

client.on("message", async (msg) => {
  if (msg.content !== "/order" || busy.has(msg.author.id)) return;

  busy.add(msg.author.id);
  try {
    await msg.chat.send(await takeOrder(msg));
  } finally {
    busy.delete(msg.author.id); // also runs after an error, so the user can always start again
  }
});
