/** Link to it with rel="noreferrer": monobank answers "Помилка підключення (200)" when the visit carries a Referer. */
const DONATE_URL = "https://send.monobank.ua/jar/AXsVZde3Lc";

interface DonateCopy {
  emoji: string;
  title: string;
  cta: string;
  /** Shown first in the rotation, followed by the COMMON lines. */
  lines: string[];
}

/** Season-independent lines, mixed into every season. */
const COMMON = [
  "Telegramsjs is free and open source. Your support keeps it moving.",
  "Did the typings save you an evening? Buy the author a coffee.",
  "One coffee ≈ one more Bot API method, fully typed.",
  "No ads, no paywall. Just a jar and a grateful parrot 🦜",
  "await author.drink(coffee); // resolves faster with donations",
  "Your bot works at night. So does its library's author.",
];

/** Used in classic mode, before scripts run, and for seasons without their own copy. */
const DEFAULT: DonateCopy = { emoji: "💙", title: "Support Telegramsjs", cta: "Donate", lines: [] };

/** Keys are the season ids from modes.ts. */
const COPY: Record<string, DonateCopy> = {
  devbday: {
    emoji: "🎁",
    title: "It's the author's birthday!",
    cta: "Send a gift",
    lines: ["The best present is a merged PR. The second best is right here.", "Chip in for the cake 🎂 Candles are already typed."],
  },
  newyear: {
    emoji: "🎁",
    title: "Put a gift under the tree",
    cta: "Send a gift",
    lines: [
      "Santa reads the docs too. Be on his nice list.",
      "New year, new Bot API updates. Help us unwrap them.",
      "Hot cocoa for the maintainer = warm releases all winter.",
    ],
  },
  valentine: {
    emoji: "💝",
    title: "Show some love",
    cta: "Send love",
    lines: ["Roses are red, types are strict, one little donation does the trick.", "Your bot loves this library. Tell it you do too."],
  },
  aprilfools: {
    emoji: "🤡",
    title: "This button is not a joke",
    cta: "Seriously, donate",
    lines: ["Donate now and get undefined bugs for free!", "Premium plan: exactly the same library, but you feel amazing."],
  },
  easter: {
    emoji: "🧺",
    title: "Fill the Easter basket",
    cta: "Drop an egg",
    lines: ["You hunt the eggs, we hunt the bugs.", "The basket has room for one more golden egg 🥚"],
  },
  telegram: {
    emoji: "🎈",
    title: "Telegram's birthday, our party",
    cta: "Join the party",
    lines: ["Telegram made the API. We made it typed. You can make our day.", "Send a paper plane full of support ✈️"],
  },
  durov: {
    emoji: "🏆",
    title: "Be the founder of a good mood",
    cta: "Support us",
    lines: ["Every great project started with someone who believed in it.", "No Stars needed. A coffee will do ⭐"],
  },
  programmer: {
    emoji: "☕",
    title: "Coffee → code",
    cta: "git push coffee",
    lines: ["0x100 thanks to everyone who supports open source.", "while (coffee > 0) ship(); // please don't let it exit"],
  },
  halloween: {
    emoji: "🍬",
    title: "Trick or treat?",
    cta: "Give a treat",
    lines: ["Feed the maintainer, or face an untyped any…", "Treats keep the undefined ghosts away 👻"],
  },
  winter: {
    emoji: "🍫",
    title: "Warm up the maintainer",
    cta: "Buy a hot cocoa",
    lines: ["Cold outside, hot reload inside. Keep the kettle on.", "Frozen fingers write fewer types. Help us thaw ❄️"],
  },
  spring: {
    emoji: "🌱",
    title: "Help the project bloom",
    cta: "Water it",
    lines: ["Plant a donation, watch new features grow.", "Open source needs a little watering too 🌷"],
  },
  summer: {
    emoji: "🍦",
    title: "Ice cream for the maintainer",
    cta: "Buy an ice cream",
    lines: ["Types don't melt. Maintainers do.", "Everyone's at the beach, and the Bot API still updates 🏖️"],
  },
  autumn: {
    emoji: "☕",
    title: "Pumpkin spice for the maintainer",
    cta: "Buy a latte",
    lines: ["Leaves fall, the test coverage shouldn't.", "Rainy days, warm latte, fresh releases 🍂"],
  },
};

/** `seasonal` is how many of the leading lines belong to the season itself. */
function donateCopy(mode?: string): DonateCopy & { seasonal: number } {
  const copy = (mode && COPY[mode]) || DEFAULT;
  return { ...copy, seasonal: copy.lines.length, lines: [...copy.lines, ...COMMON] };
}

export { DONATE_URL, donateCopy };
export type { DonateCopy };
