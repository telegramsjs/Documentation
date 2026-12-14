const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80">${body}</svg>`;

const party = (a: string, b: string, pom: string) =>
  svg(`<defs><clipPath id="c"><path d="M50 4 80 72H20Z"/></clipPath></defs>
<path d="M50 4 80 72H20Z" fill="${a}"/>
<g clip-path="url(#c)" fill="${b}"><path d="M10 30 90 14v10L10 40Z"/><path d="M10 52 90 36v10L10 62Z"/></g>
<path d="M50 4 80 72H20Z" fill="none" stroke="#0003" stroke-width="2"/>
<circle cx="50" cy="6" r="7" fill="${pom}"/><circle cx="47" cy="4" r="2.5" fill="#fff9"/>
<circle cx="28" cy="20" r="2.5" fill="#ffd24a"/><circle cx="74" cy="26" r="2" fill="#ff5fa2"/><circle cx="82" cy="12" r="2.2" fill="#3ddc84"/>
<rect x="17" y="68" width="66" height="8" rx="4" fill="#fff"/>`);

const HATS: Record<string, string> = {
  santa: svg(`<path d="M14 66C18 36 36 10 62 12c11 1 19 10 21 22-7-6-15-7-21-4 5 10 6 22 4 36Z" fill="#e63946"/>
<path d="M30 30c6-8 16-13 26-12" fill="none" stroke="#fff4" stroke-width="3" stroke-linecap="round"/>
<rect x="8" y="60" width="66" height="16" rx="8" fill="#fff"/><rect x="8" y="60" width="66" height="16" rx="8" fill="none" stroke="#0001" stroke-width="2"/>
<circle cx="84" cy="36" r="9" fill="#fff"/>`),

  partyPink: party("#ff5fa2", "#ffd24a", "#7c5cff"),
  partyBlue: party("#2aa3ef", "#ffffff", "#ffd24a"),
  partyGold: party("#7c5cff", "#ffd24a", "#2aa3ef"),

  witch: svg(`<ellipse cx="50" cy="70" rx="48" ry="9" fill="#2a1840"/>
<path d="M30 68 44 10c2-6 8-8 12-4l8 8-6 2 4 52Z" fill="#3b2160"/>
<path d="M44 10c2-6 8-8 12-4l8 8-6 2" fill="#4c2b7a"/>
<path d="M31 58h41l1 9H30Z" fill="#ff7518"/><rect x="45" y="56" width="12" height="13" rx="2" fill="none" stroke="#ffd24a" stroke-width="3"/>
<ellipse cx="50" cy="70" rx="48" ry="9" fill="none" stroke="#0004" stroke-width="2"/>`),

  bunny: svg(`<path d="M30 70C22 50 20 18 30 6c9-5 14 14 12 34-1 12-3 22-4 30Z" fill="#fff"/>
<path d="M31 62c-5-15-6-38 0-48 5-2 7 12 6 26-1 9-2 16-3 22Z" fill="#ffb3c7"/>
<path d="M62 70c3-14 6-40 18-58 9-6 12 10 7 28-4 13-10 22-15 30Z" fill="#fff"/>
<path d="M66 62c3-13 7-32 14-44 5-3 6 9 3 21-3 10-7 17-11 23Z" fill="#ffb3c7"/>
<path d="M14 76c10-12 62-12 72 0" fill="none" stroke="#b28dff" stroke-width="8" stroke-linecap="round"/>
<circle cx="50" cy="68" r="5" fill="#ffd6a5"/>`),

  beanie: svg(`<path d="M14 64C14 34 30 18 50 18s36 16 36 46Z" fill="#5ccfff"/>
<path d="M22 40h56M17 52h66" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>
<rect x="10" y="58" width="80" height="16" rx="6" fill="#2f7fd8"/>
<path d="M18 60v12M28 60v12M38 60v12M48 60v12M58 60v12M68 60v12M78 60v12" stroke="#fff3" stroke-width="3"/>
<circle cx="50" cy="13" r="11" fill="#fff"/><circle cx="46" cy="10" r="3" fill="#e8f6ff"/>`),

  flowers: svg(`<path d="M8 66c20-10 64-10 84 0" fill="none" stroke="#2f9e5b" stroke-width="5" stroke-linecap="round"/>
${[
  [16, 60, "#ff8fc5"],
  [32, 54, "#fff"],
  [50, 52, "#f7e36b"],
  [68, 54, "#ff8fc5"],
  [84, 60, "#c8a2ff"],
]
  .map(
    ([x, y, c]) =>
      `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<ellipse rx="5" ry="8" cy="-7" fill="${c}" transform="rotate(${a})"/>`).join("")}<circle r="4" fill="#ffb703"/></g>`,
  )
  .join("")}
<path d="M24 64c3-6 8-8 12-7M58 62c4-6 9-7 13-5" stroke="#44d17a" stroke-width="3" fill="none" stroke-linecap="round"/>`),

  straw: svg(`<ellipse cx="50" cy="66" rx="48" ry="12" fill="#e9c46a"/>
<path d="M24 64c0-26 10-40 26-40s26 14 26 40Z" fill="#f4d58d"/>
<path d="M24 56h52v9H24Z" fill="#00b4d8"/><path d="M70 56l14 14-4 4-14-10Z" fill="#0096b7"/>
<path d="M30 40h40M27 48h46" stroke="#d4a64a" stroke-width="2" opacity=".7"/>
<ellipse cx="50" cy="66" rx="48" ry="12" fill="none" stroke="#c99a3b" stroke-width="2"/>`),

  hearts: svg(`<path d="M12 72c12-14 64-14 76 0" fill="none" stroke="#c86bfa" stroke-width="7" stroke-linecap="round"/>
<path d="M32 64 28 30M68 64l4-34" stroke="#c86bfa" stroke-width="3"/>
<path d="M28 32c-10-6-14-16-6-21 5-3 9 1 10 4 1-3 5-7 10-4 8 5 4 15-14 21Z" fill="#ff5fa2" transform="translate(-6 -8)"/>
<path d="M72 32c-10-6-14-16-6-21 5-3 9 1 10 4 1-3 5-7 10-4 8 5 4 15-14 21Z" fill="#ff5fa2" transform="translate(-6 -8)"/>`),

  jester: svg(`<path d="M18 66 8 18l30 26 12-36 12 36 30-26-10 48Z" fill="#ff7a00"/>
<path d="M50 8l12 36-12 22-12-22Z" fill="#00c2a8"/><path d="M8 18l30 26-8 22H18Z" fill="#ff3dbb"/><path d="M92 18 62 44l8 22h12Z" fill="#ff3dbb"/>
<rect x="14" y="62" width="72" height="12" rx="5" fill="#ffd24a"/>
<circle cx="8" cy="16" r="6" fill="#ffd24a"/><circle cx="50" cy="7" r="6" fill="#ffd24a"/><circle cx="92" cy="16" r="6" fill="#ffd24a"/>`),

  propeller: svg(`<path d="M14 66C14 38 30 26 50 26s36 12 36 40Z" fill="#3ddc84"/>
<path d="M50 26C40 26 30 32 24 44l26 22Z" fill="#00bcd4"/><path d="M50 26c10 0 20 6 26 18L50 66Z" fill="#ffd24a"/>
<path d="M10 64h80l-4 8H10Z" fill="#1a8f4c"/>
<rect x="48" y="10" width="4" height="16" fill="#555"/>
<path d="M50 10C40 4 26 6 22 10c6 4 20 4 28 0Zm0 0c10-6 24-4 28 0-6 4-20 4-28 0Z" fill="#ff5a6a"/>
<circle cx="50" cy="10" r="3.5" fill="#333"/>
<text x="50" y="58" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="#0b2e1a">&lt;/&gt;</text>`),

  beret: svg(`<ellipse cx="54" cy="46" rx="44" ry="20" fill="#8c3b12"/>
<path d="M22 60c10 8 50 8 62 0v8c-12 8-52 8-62 0Z" fill="#5c1d03"/>
<path d="M54 26c-2-8 2-14 8-16" stroke="#5c1d03" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M30 38c10-10 30-12 44-6" stroke="#ffffff22" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M76 40c6-14 18-16 22-12-2 10-12 18-22 12Z" fill="#f28c28"/><path d="M76 40c6-5 12-8 20-11" stroke="#c2410c" stroke-width="2"/>`),
};

const hatUrl = (id?: string) => (id && HATS[id] ? `url("${import.meta.env.BASE_URL}hats/${id}.svg")` : "none");

export { HATS, hatUrl };
