import { existsSync } from "node:fs";
import { DefaultPollingParameters, TelegramClient } from "telegramsjs";

// 1. Read the settings from the .env file
if (existsSync(".env")) process.loadEnvFile(".env");

const { BOT_TOKEN, WEBHOOK_URL, WEBHOOK_SECRET, PORT = "3000" } = process.env;

if (!BOT_TOKEN) {
  console.error("BOT_TOKEN is empty. Copy .env.example to .env and paste the token from @BotFather.");
  process.exit(1);
}

// 2. Create the client: the bot itself
const client = new TelegramClient(BOT_TOKEN);
client.setMaxListeners(50); // every command has its own listener, and Node.js warns when there are more than 10

client.on("ready", ({ user }) => console.log(`@${user.username} is running. Press Ctrl+C to stop.`));

// 3. All errors of the bot and of its listeners come here. Without this listener an error in a command stops the bot.
client.on("error", (error) => console.error("Error:", error));

// 4. Choose which updates to receive. Payments (stars.js) and business messages (channels.js) are not in the default list.
const allowedUpdates = [...DefaultPollingParameters.allowedUpdates, "pre_checkout_query", "business_message"];

// 5. Start the bot: by webhook if its address is in .env, otherwise by long polling
const options = WEBHOOK_URL
  ? { webhook: { url: WEBHOOK_URL, port: Number(PORT), secretToken: WEBHOOK_SECRET, allowedUpdates } }
  : { polling: { allowedUpdates } };

client.login(options).catch((error) => {
  console.error("Could not start the bot:", error.message);
  process.exit(1);
});

// 6. On Ctrl+C or a stop of the server finish the running commands, but wait for them no longer than 5 seconds
async function stop() {
  await client.destroy({ timeout: 5000 });
  process.exit(0);
}

process.once("SIGINT", stop);
process.once("SIGTERM", stop);

export { client };
