import config from "../../tsdocs.config.mjs";
import { all } from "./dom";

type SourceKind = "lib" | "tg" | "pkg" | "doc";

interface Source {
  path: string;
  label: string;
  kind: SourceKind;
}

const TELEGRAM = "✈️ Telegram Bot API";
const TELEGRAM_TYPES = "@telegram.ts/types";

const base = import.meta.env.BASE_URL.replace(/\/?$/, "/");
const api = `${base}${config.basePath}/`;

const packageSource = ([name, { folder }]: [string, { folder: string }]): Source =>
  name === TELEGRAM_TYPES
    ? { path: `${base}packages/${folder}/`, label: TELEGRAM, kind: "tg" }
    : { path: `${base}packages/${folder}/`, label: `📦 ${name}`, kind: "pkg" };

// The first matching path wins, so the narrow ones come first
const sources: Source[] = [
  { path: `${api}telegram/`, label: TELEGRAM, kind: "tg" },
  ...Object.entries(config.packages).map(packageSource),
  { path: `${base}packages/`, label: "📦 Packages", kind: "pkg" },
  { path: api, label: "🦜 telegramsjs", kind: "lib" },
  { path: `${base}changelog/`, label: "🦜 telegramsjs", kind: "lib" },
  { path: `${base}cookbook/`, label: "🍳 Cookbook", kind: "doc" },
  { path: base, label: "📖 Guide", kind: "doc" },
];

const sourceOf = (href: string) => {
  const { pathname } = new URL(href, location.href);
  return sources.find((source) => pathname.startsWith(source.path));
};

/** Signs every search result with the place it comes from: the library, a package or the Telegram Bot API. */
function signResults(search: HTMLElement) {
  for (const title of all(".pagefind-ui__result-inner > .pagefind-ui__result-title", search)) {
    const href = title.querySelector("a")?.getAttribute("href");
    const source = href ? sourceOf(href) : undefined;
    if (!source || title.dataset.source === source.label) continue;
    title.dataset.source = source.label;
    title.dataset.sourceKind = source.kind;
  }
}

function watchSearch() {
  const search = document.getElementById("starlight__search");
  if (!search) return;
  const observer = new MutationObserver(() => signResults(search));
  observer.observe(search, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
}

export { watchSearch };
