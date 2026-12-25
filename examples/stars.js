import { client } from "./bot.js";

const PRODUCT = "coffee"; // your own id of the product, the user doesn't see it
const PRICE = 1; // in Telegram Stars

// 1. The user sends /buy, the bot answers with an invoice and a "Pay" button
client.on("message", async (msg) => {
  if (msg.content !== "/buy") return;

  await msg.chat.sendInvoice("Coffee", "A test purchase, the bot returns the star.", PRODUCT, "XTR", [{ label: "Coffee", amount: PRICE }]);
});

// 2. The user presses "Pay", Telegram asks the bot whether the product is still available. No money is taken yet.
client.on("preCheckoutQuery", async (query) => {
  const isAvailable = query.invoicePayload === PRODUCT && query.totalAmount === PRICE;

  if (isAvailable) await query.answerQuery(true);
  else await query.answerQuery(false, "This product is no longer available.");
});

// 3. The money has arrived. Give out the product only here.
client.on("message", async (msg) => {
  const payment = msg.successfulPayment;
  if (payment?.payload !== PRODUCT) return;

  console.log(`Paid ${payment.totalAmount} XTR, payment id: ${payment.telegramPaymentId}`);
  await msg.reply("Thank you! Here is your ☕");

  // 4. Only for the test: return the star. Remove these lines in a real bot.
  await payment.refundStarPayment(msg.author.id);
  await msg.chat.send("This was a test, so the star is back on your balance.");
});
