import { InlineKeyboardBuilder, MarkupStyles } from "telegramsjs";
import { client } from "./bot.js";

const DAY = 24 * 60 * 60; // in seconds, as Telegram counts time

// Links the bot has created: "chat id:message id" → { invite, ownerId, limit }
const links = new Map();
const keyOf = (msg) => `${msg.chat.id}:${msg.id}`;

const buttons = new InlineKeyboardBuilder()
  .text("+5 places", "invite:more", { style: MarkupStyles.Primary })
  .text("Close the link", "invite:close", { style: MarkupStyles.Danger });

const textOf = ({ invite, limit }) => `${invite.link}\nPlaces: ${limit}. The link works for one day.`;

// /invite: create a link. Only for those who may invite people themselves.
client.on("message", async (msg) => {
  // In a group a command from the menu comes with the username of the bot: "/invite@my_bot"
  if (!/^\/invite(@\w+)?$/.test(msg.content)) return;

  if (msg.chat.isPrivate()) {
    await msg.reply("Add me to a group as an administrator and send /invite there.");
    return;
  }

  const member = await client.getChatMember(msg.chat.id, msg.author.id);
  if (!member.permissions.has("inviteUsers")) {
    await msg.reply("Only administrators who can invite users may do this.");
    return;
  }

  const limit = 5;
  const invite = await msg.chat.createInvite({
    name: `From ${msg.author.firstName}`.slice(0, 32),
    memberLimit: limit,
    expireDate: Math.floor(Date.now() / 1000) + DAY,
  });

  const link = { invite, ownerId: msg.author.id, limit };
  const answer = await msg.reply(textOf(link), { replyMarkup: buttons });
  links.set(keyOf(answer), link);
});

// The buttons change the link that is already sent
client.on("callbackQuery", async (query) => {
  if (!query.data?.startsWith("invite:") || !query.message) return;

  const link = links.get(keyOf(query.message));
  if (!link || link.ownerId !== query.author.id) {
    await query.send(link ? "This is not your link." : "I don't remember this link, create a new one.");
    return;
  }

  if (query.data === "invite:more") {
    link.limit += 5;
    await link.invite.edit({ memberLimit: link.limit, expireDate: link.invite.expiredUnixTime });
    await query.message.edit(textOf(link), { replyMarkup: buttons });
    await query.send(`Now there are ${link.limit} places`);
  }

  if (query.data === "invite:close") {
    await link.invite.revoke();
    links.delete(keyOf(query.message));
    await query.message.edit("The link is closed.");
    await query.send("Closed");
  }
});
