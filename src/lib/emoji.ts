import { all } from "./dom";

// Microsoft Fluent Emoji 3D (MIT), one 256px webp of 2–5 KB per emoji. The version is pinned, so browsers keep the files.
const CDN = "https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@1.1.0/assets/";

const codeOf = (char: string) => [...char].map((c) => c.codePointAt(0)!.toString(16)).join("-");

const emojiUrl = (char: string) => `${CDN}${codeOf(char)}.webp`;

/** The 3D picture of an emoji; the plain emoji comes back if the picture does not load. */
const emojiHtml = (char: string) =>
  `<img class="tsd-emoji" src="${emojiUrl(char)}" alt="${char}" width="64" height="64" loading="lazy" decoding="async" crossorigin="anonymous" onerror="this.replaceWith(this.alt)">`;

/** Puts the emoji into every element of the selector; an element that already shows it is left as it is. */
function setEmoji(selector: string, char: string) {
  for (const e of all(selector)) {
    if (e.dataset.emoji === char) continue;
    e.dataset.emoji = char;
    e.innerHTML = emojiHtml(char);
  }
}

export { emojiHtml, emojiUrl, setEmoji };
