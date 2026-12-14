import { client } from "./bot.js";

const PRODUCT = "coffee";
const PRICE = 1; // Telegram Stars

client.on("message", async (msg) => {
  if (msg.content === "/buy") {
    await msg.chat?.sendInvoice("Coffee", "A test purchase, the bot returns the star.", PRODUCT, "XTR", [
      { label: "Coffee", amount: PRICE },
    ]);
  }

  // Give out the product only here: the money has arrived.
  const payment = msg.successfulPayment;
  if (payment?.payload === PRODUCT && msg.author) {
    console.log(`Paid ${payment.totalAmount} XTR, payment id: ${payment.telegramPaymentId}`);
    await msg.reply("Thank you! Here is your ☕");

    // Only for the test. Remove it in a real bot.
    await payment.refundStarPayment(msg.author.id);
    await msg.chat?.send("This was a test, so the star is back on your balance.");
  }
});

// Telegram asks whether the product is still available. Answer within 10 seconds.
client.on("preCheckoutQuery", async (query) => {
  const ok = query.invoicePayload === PRODUCT && query.totalAmount === PRICE;
  await query.answerQuery(ok, ok ? undefined : "This product is no longer available.");
});
