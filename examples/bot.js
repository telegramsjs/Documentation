import { existsSync } from "node:fs";
import { TelegramClient } from "telegramsjs";

if (existsSync(".env")) process.loadEnvFile(".env");

const { BOT_TOKEN, WEBHOOK_URL, WEBHOOK_SECRET, PORT = "3000" } = process.env;

if (!BOT_TOKEN) {
  console.error("BOT_TOKEN is empty. Copy .env.example to .env and paste the token from @BotFather.");
  process.exit(1);
}

export const client = new TelegramClient(BOT_TOKEN);

client.on("ready", ({ user }) => console.log(`@${user.username} is running. Press Ctrl+C to stop.`));

// Without this listener any polling error stops the process.
client.on("error", ([, error]) => console.error("Client error:", error));

// A safety net for errors in listeners, otherwise Node.js stops the process. errors.js shows how to handle them properly.
process.on("unhandledRejection", (error) => console.error("Unhandled error:", error));

// Payments are not in the default list, so list every update type the bot needs.
/** @type {("message" | "callback_query" | "pre_checkout_query")[]} */
const allowedUpdates = ["message", "callback_query", "pre_checkout_query"];

const login = WEBHOOK_URL
  ? client.login({
      webhook: {
        url: WEBHOOK_URL,
        secretToken: WEBHOOK_SECRET,
        // The address of the local server. The proxy in front of it handles HTTPS.
        host: "0.0.0.0",
        port: Number(PORT),
        allowedUpdates,
      },
    })
  : client.login({ polling: { allowedUpdates } });

login.catch((error) => {
  console.error("Could not log in:", error.message);
  process.exit(1);
});
