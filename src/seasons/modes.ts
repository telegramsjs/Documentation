import { hatUrl } from "./hats";
import { emojiUrl } from "../lib/emoji";

const AUTHOR = "Sempai";

type Triple = [string, string, string];
type Rule = { months: number[] } | { from: string; to: string } | { easter: [number, number] } | { dayOfYear: number };

interface Mode {
  id: string;
  emoji: string;
  label: string;
  short: string;
  greeting: string;
  hint: string;
  badge: string;
  hat: string;
  fx: string;
  colors: Triple;
  accent?: { dark: Triple; light: Triple };
  when: Rule[];
}

const MODES: Mode[] = [
  {
    id: "devbday",
    hat: "partyPink",
    emoji: "🎂",
    label: "Author's birthday",
    short: "Nov 2",
    greeting: `Today is ${AUTHOR}'s birthday — the author of Telegramsjs! Send a /bday 🎉`,
    hint: "make a wish 🕯️",
    badge: `🎂  Happy birthday, ${AUTHOR}!`,
    fx: "balloons",
    colors: ["#ff5fa2", "#7c5cff", "#f7c62f"],
    accent: { dark: ["#3d1030", "#ff6fb5", "#ffd3ea"], light: ["#ffe3f1", "#c2187a", "#5c0a37"] },
    when: [{ from: "11-02", to: "11-02" }],
  },
  {
    id: "newyear",
    hat: "santa",
    emoji: "🎄",
    label: "New Year",
    short: "New Year",
    greeting: "Happy New Year from Telegramsjs!",
    hint: "🎁 a gift is hidden somewhere",
    badge: "🎄  Happy New Year",
    fx: "snow",
    colors: ["#ff4d5e", "#2fbf71", "#ffd24a"],
    accent: { dark: ["#3d1016", "#ff5a6a", "#ffd0d5"], light: ["#ffe1e4", "#d62839", "#6b0c16"] },
    when: [{ from: "12-15", to: "01-14" }],
  },
  {
    id: "valentine",
    hat: "hearts",
    emoji: "💘",
    label: "Valentine's Day",
    short: "Valentine",
    greeting: "We ❤️ your pull requests.",
    hint: "sending love to your bots",
    badge: "💘  Made with love",
    fx: "hearts",
    colors: ["#ff5fa2", "#c86bfa", "#ffb3c7"],
    accent: { dark: ["#3d1027", "#ff6fae", "#ffd3e6"], light: ["#ffe3ef", "#d6336c", "#6b0f35"] },
    when: [{ from: "02-13", to: "02-15" }],
  },
  {
    id: "aprilfools",
    hat: "jester",
    emoji: "🃏",
    label: "April Fools",
    short: "April 1",
    greeting: "Nothing is broken. Probably. 🐛",
    hint: "this sidebar is upside… no",
    badge: "🃏  100% bug-free (not really)",
    fx: "bugs",
    colors: ["#ff7a00", "#00c2a8", "#ff3dbb"],
    when: [{ from: "04-01", to: "04-01" }],
  },
  {
    id: "easter",
    hat: "bunny",
    emoji: "🐣",
    label: "Easter",
    short: "Easter",
    greeting: "Happy Easter! Eggs are hidden across the docs — find them all.",
    hint: "eggs hide on every page 🥚",
    badge: "🐣  Easter egg hunt is on!",
    fx: "petals",
    colors: ["#b28dff", "#7fd8be", "#ffd6a5"],
    accent: { dark: ["#241a44", "#a78bfa", "#e4dcff"], light: ["#efe9ff", "#7c3aed", "#3b1580"] },
    when: [{ easter: [3, 1] }],
  },
  {
    id: "telegram",
    hat: "partyBlue",
    emoji: "✈️",
    label: "Telegram's birthday",
    short: "Telegram b-day",
    greeting: "Telegram launched on 14 August 2013. Happy birthday!",
    hint: "another year of Telegram ✈️",
    badge: "✈️  Happy birthday, Telegram!",
    fx: "planes",
    colors: ["#2aa3ef", "#229ed9", "#ffffff"],
    when: [{ from: "08-14", to: "08-14" }],
  },
  {
    id: "durov",
    hat: "partyGold",
    emoji: "🎊",
    label: "Pavel Durov's birthday",
    short: "Durov b-day",
    greeting: "Happy birthday to Pavel Durov, the founder of Telegram (born 10 October 1984)! 🎉",
    hint: "the founder's day ✈️🎂",
    badge: "🎊  Happy birthday, Pavel Durov!",
    fx: "founder",
    colors: ["#2aa3ef", "#7c5cff", "#ffd24a"],
    when: [{ from: "10-10", to: "10-10" }],
  },
  {
    id: "programmer",
    hat: "propeller",
    emoji: "💻",
    label: "Programmer's Day",
    short: "Dev Day",
    greeting: "Day 256 of the year — happy Programmer's Day!",
    hint: "0x100 reasons to code",
    badge: "💻  Happy Programmer's Day — 0x100",
    fx: "binary",
    colors: ["#3ddc84", "#00bcd4", "#c3e88d"],
    accent: { dark: ["#0b2e1a", "#3ddc84", "#c9f7dc"], light: ["#dcfce7", "#15803d", "#0a3d1d"] },
    when: [{ dayOfYear: 256 }],
  },
  {
    id: "halloween",
    hat: "witch",
    emoji: "🎃",
    label: "Halloween",
    short: "Halloween",
    greeting: "Boo! Undefined is not a function… 👻",
    hint: "something lurks in the types…",
    badge: "🎃  Spooky edition",
    fx: "bats",
    colors: ["#ff7518", "#8b5cf6", "#b6ff3b"],
    accent: { dark: ["#3a1a06", "#ff8a3d", "#ffd8bf"], light: ["#ffedd5", "#c2410c", "#4a1d05"] },
    when: [{ from: "10-25", to: "11-01" }],
  },
  {
    id: "winter",
    hat: "beanie",
    emoji: "❄️",
    label: "Winter",
    short: "Winter",
    greeting: "Stay warm — and keep shipping bots.",
    hint: "brr… it's cold in here",
    badge: "❄️  Winter edition",
    fx: "snow",
    colors: ["#5ccfff", "#6f8cff", "#d9f3ff"],
    when: [{ months: [12, 1, 2] }],
  },
  {
    id: "spring",
    hat: "flowers",
    emoji: "🌸",
    label: "Spring",
    short: "Spring",
    greeting: "Spring is here — time to refactor.",
    hint: "fresh docs, fresh bugs",
    badge: "🌸  Spring edition",
    fx: "petals",
    colors: ["#44d17a", "#ff8fc5", "#f7e36b"],
    when: [{ months: [3, 4, 5] }],
  },
  {
    id: "summer",
    hat: "straw",
    emoji: "☀️",
    label: "Summer",
    short: "Summer",
    greeting: "Summer mode: fewer bugs, more sun.",
    hint: "docs at the beach 🏖️",
    badge: "☀️  Summer edition",
    fx: "fireflies",
    colors: ["#ffb703", "#fb5607", "#00b4d8"],
    when: [{ months: [6, 7, 8] }],
  },
  {
    id: "autumn",
    hat: "beret",
    emoji: "🍂",
    label: "Autumn",
    short: "Autumn",
    greeting: "Autumn: perfect weather for reading docs.",
    hint: "falling leaves, rising stars",
    badge: "🍂  Autumn edition",
    fx: "leaves",
    colors: ["#f28c28", "#c2410c", "#facc15"],
    accent: { dark: ["#3a2304", "#f59e0b", "#ffe4b5"], light: ["#fff0e0", "#c2410c", "#5c1d03"] },
    when: [{ months: [9, 10, 11] }],
  },
];

const str = (s: string) => JSON.stringify(s);

function paletteCss(modes: Mode[] = MODES): string {
  return modes
    .map((m) => {
      const vars = [
        `--tsd-c1:${m.colors[0]}`,
        `--tsd-c2:${m.colors[1]}`,
        `--tsd-c3:${m.colors[2]}`,
        `--tsd-badge:${str(m.badge)}`,
        `--tsd-emoji:${str(m.emoji)}`,
        `--tsd-emoji-img:url(${emojiUrl(m.emoji)})`,
        `--tsd-hat:${hatUrl(m.hat)}`,
      ];
      let css = `:root[data-mode="${m.id}"]{${vars.filter(Boolean).join(";")}}`;
      if (m.accent) {
        const v = ([low, mid, high]: Triple) => `--sl-color-accent-low:${low};--sl-color-accent:${mid};--sl-color-accent-high:${high}`;
        css += `:root[data-mode="${m.id}"]{${v(m.accent.dark)}}:root[data-theme="light"][data-mode="${m.id}"]{${v(m.accent.light)}}`;
      }
      return css;
    })
    .join("");
}

const runtimeModes = (modes: Mode[] = MODES) =>
  modes.map(({ id, emoji, label, greeting, hint, fx, when }) => ({ id, emoji, label, greeting, hint, fx, when }));

export { MODES, paletteCss, runtimeModes };
export type { Rule, Mode };
