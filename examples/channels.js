import { client } from "./bot.js";

// A new post in a channel where the bot is an administrator
client.on("channelPost", async (post) => {
  console.log(`New post in "${post.chat.title}": ${post.content ?? "without text"}`);
  await post.react("👍");
});

// Someone has edited a post
client.on("channelPostUpdate", (post) => {
  console.log(`Edited at ${post.editedAt.toLocaleTimeString()}: ${post.content ?? "without text"}`);
});

// A message to a business account that has connected the bot
const greeted = new Set(); // chats that already got the answer

client.on("businessMessage", async (msg) => {
  // Messages of the owner come here too, and the bot must not answer them.
  // In a private chat the id of the chat is the id of the client.
  const isFromClient = msg.author.id === msg.chat.id;
  if (!isFromClient || greeted.has(msg.chat.id)) return;

  greeted.add(msg.chat.id);
  await msg.read(); // two check marks for the client
  await msg.reply(`Hello, ${msg.author.firstName}! We have received your message and will answer soon.`);
});
