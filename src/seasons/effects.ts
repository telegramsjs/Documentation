import { DONATE_URL, donateCopy } from "./donate";

type Mode = { id: string; emoji: string; label: string; greeting: string; hint: string; fx: string };
type Season = {
  MODES: Record<string, Mode>;
  current(): { id: string; auto: string; chosen: string | null; mode: Mode };
  apply(): unknown;
  choose(id: string): unknown;
  setEffects(on: boolean): unknown;
  setPerf(v: string): unknown;
  classic(): boolean;
  setClassic(on: boolean): unknown;
  read(kind: string, key: string): string | null;
  write(kind: string, key: string, v: string | null): void;
};
declare global {
  interface Window {
    TSDSeason: Season;
    TSDFun?: { run(cmd: string): boolean; commands: string[] };
    __tsdReady?: boolean;
  }
}

const S = window.TSDSeason;
const root = document.documentElement;
const fxOn = () => root.dataset.fx === "on";
const classic = () => root.dataset.mode === "classic";
const isDark = () => root.dataset.theme !== "light";
const today = () => new Date().toISOString().slice(0, 10);
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
const emit = () => document.dispatchEvent(new CustomEvent("tsd:mode"));

type Kind = "flake" | "emoji" | "plane" | "glow" | "binary" | "confetti";
interface P {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  sway: number;
  phase: number;
  alpha: number;
  life: number;
  gravity: number;
  char?: string;
  color?: string;
}
type Make = (w: number, h: number) => P;
interface Spawner {
  rate: number;
  max: number;
  make: Make;
  acc: number;
}

const TIER = {
  high: { dpr: 2, fps: 60, density: 1 },
  mid: { dpr: 1.5, fps: 40, density: 0.6 },
  low: { dpr: 1, fps: 30, density: 0.35 },
} as const;
const tier = () => TIER[(root.dataset.perf as keyof typeof TIER) ?? "high"] ?? TIER.high;

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const PLANE = new Path2D(
  "M2 11.5 21.5 3.2c.9-.4 1.8.4 1.5 1.3l-4.6 15.7c-.3.9-1.4 1.2-2.1.6l-4.6-3.6-2.5 2.4c-.4.4-1.1.2-1.2-.4l-.6-4.4 9-8.1-11 6.5-3.9-1.3c-.9-.3-.9-1.6 0-2Z",
);
const sprites = new Map<string, HTMLCanvasElement>();

function sprite(key: string, draw: (x: CanvasRenderingContext2D, s: number) => void, size = 64) {
  let c = sprites.get(key);
  if (!c) {
    c = Object.assign(document.createElement("canvas"), { width: size, height: size });
    draw(c.getContext("2d")!, size);
    sprites.set(key, c);
  }
  return c;
}

function spriteFor(q: P, dark: boolean) {
  switch (q.kind) {
    case "emoji":
      return sprite(`e${q.char}`, (x, s) => {
        x.font = `${s * 0.75}px ${EMOJI_FONT}`;
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillText(q.char!, s / 2, s * 0.56);
      });
    case "flake":
      return sprite(
        `f${dark}`,
        (x, s) => {
          const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
          g.addColorStop(0, dark ? "#fff" : "#8ec5ee");
          g.addColorStop(0.6, dark ? "rgba(255,255,255,.9)" : "rgba(142,197,238,.9)");
          g.addColorStop(1, "rgba(255,255,255,0)");
          x.fillStyle = g;
          x.fillRect(0, 0, s, s);
        },
        16,
      );
    case "glow":
      return sprite(
        `g${dark}`,
        (x, s) => {
          const col = dark ? "255,214,90" : "255,170,40";
          const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
          g.addColorStop(0, `rgba(${col},.95)`);
          g.addColorStop(1, `rgba(${col},0)`);
          x.fillStyle = g;
          x.fillRect(0, 0, s, s);
        },
        32,
      );
    case "binary":
      return sprite(
        `b${q.char}${dark}`,
        (x, s) => {
          x.font = `600 ${s * 0.8}px "JetBrains Mono Variable", monospace`;
          x.fillStyle = dark ? "#3ddc84" : "#1a8f4c";
          x.textAlign = "center";
          x.textBaseline = "middle";
          x.fillText(q.char!, s / 2, s / 2);
        },
        24,
      );
    case "plane":
      return sprite(
        `p${q.color}`,
        (x, s) => {
          x.scale(s / 24, s / 24);
          x.fillStyle = q.color!;
          x.fill(PLANE);
        },
        48,
      );
  }
  return null;
}

const p = (o: Partial<P> & Pick<P, "kind" | "x" | "y">): P => ({
  vx: 0,
  vy: 0,
  size: 10,
  rot: 0,
  vr: 0,
  sway: 0,
  phase: Math.random() * 10,
  alpha: 1,
  life: Infinity,
  gravity: 0,
  ...o,
});

class Engine {
  private canvas = document.createElement("canvas");
  private ctx = this.canvas.getContext("2d", { alpha: true })!;
  private ps: P[] = [];
  private spawners: Spawner[] = [];
  private w = 0;
  private h = 0;
  private dpr = 1;
  private last = 0;
  private drawn = 0;
  private running = false;
  private quality = 1;
  private slow = 0;
  private avg = 1 / 60;
  private checked = 0;

  constructor() {
    this.canvas.className = "tsd-fx-canvas";
    this.canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(this.canvas);
    this.resize();
    let pending = 0;
    addEventListener("resize", () => (cancelAnimationFrame(pending), (pending = requestAnimationFrame(() => this.resize()))), {
      passive: true,
    });
    document.addEventListener("visibilitychange", () => (document.hidden ? (this.running = false) : this.start()));
  }
  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, tier().dpr);
    this.w = innerWidth;
    this.h = innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }
  add(...list: P[]) {
    const room = Math.max(0, Math.round(400 * tier().density) - this.ps.length);
    this.ps.push(...list.slice(0, room));
    this.start();
  }
  spawn(rate: number, max: number, make: Make) {
    this.spawners.push({ rate, max, make, acc: 0 });
    this.start();
  }
  clear() {
    this.spawners = [];
  }
  private start() {
    if (this.running || document.hidden) return;
    this.running = true;
    this.last = this.drawn = performance.now();
    requestAnimationFrame((t) => this.tick(t));
  }
  private watch(dt: number, now: number) {
    this.avg += (dt - this.avg) * 0.1;
    if (now - this.checked < 2000 || !this.spawners.length) return;
    this.checked = now;
    const budget = 1 / (tier().fps * 0.85);
    if (this.avg <= budget) return void (this.slow = 0);
    this.quality *= 0.6;
    if (++this.slow < 3 && this.quality > 0.2) return;
    this.clear();
    if (S.read("localStorage", "tsd:perf")) return;
    S.write("sessionStorage", "tsd:perf-auto", "low");
    S.apply();
    toast("Animations were simplified to keep scrolling smooth. You can change this in the ✨ menu.", {
      icon: "⚡",
      title: "Performance",
      key: "perf",
    });
  }
  private tick(now: number) {
    if (!this.running) return;
    const t = tier();
    if (now - this.drawn < 1000 / t.fps - 2) return void requestAnimationFrame((n) => this.tick(n));
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = this.drawn = now;
    this.watch(dt, now);
    const { w, h, ctx, dpr } = this;
    const k = (w < 700 ? 0.5 : 1) * t.density * this.quality;
    for (const s of this.spawners) {
      s.acc += s.rate * dt * k;
      for (; s.acc >= 1; s.acc--) if (this.ps.length < s.max * k + 40) this.ps.push(s.make(w, h));
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const dark = isDark();
    let alive = 0;
    for (const q of this.ps) {
      q.phase += dt;
      q.vy += q.gravity * dt;
      q.x += (q.vx + Math.sin(q.phase * 1.3) * q.sway) * dt;
      q.y += q.vy * dt;
      q.rot += q.vr * dt;
      q.life -= dt;
      if (q.life <= 0 || q.y > h + 80 || q.y < -120 || q.x < -120 || q.x > w + 120) continue;
      this.ps[alive++] = q;
      const cos = Math.cos(q.rot) * dpr;
      const sin = Math.sin(q.rot) * dpr;
      ctx.setTransform(cos, sin, -sin, cos, q.x * dpr, q.y * dpr);
      ctx.globalAlpha =
        q.alpha *
        (q.kind === "glow" ? 0.55 + 0.45 * Math.sin(q.phase * 3 + q.size) : 1) *
        (Number.isFinite(q.life) ? Math.min(1, q.life / 0.6) : 1);
      if (q.kind === "confetti") {
        ctx.fillStyle = q.color!;
        ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2);
        continue;
      }
      const img = spriteFor(q, dark)!;
      const size = q.kind === "flake" ? q.size * 2.4 : q.kind === "glow" ? q.size * 6 : q.size;
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
    }
    this.ps.length = alive;
    ctx.globalAlpha = 1;
    if (!alive && !this.spawners.length) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.running = false;
      return;
    }
    requestAnimationFrame((n) => this.tick(n));
  }
}

let engine: Engine | null = null;
const fx = () => (engine ??= new Engine());
const top = (w: number) => ({ x: rand(-20, w + 20), y: -30 });
const falling =
  (chars: string[], speed: [number, number], size: [number, number], sway: [number, number]): Make =>
  (w) =>
    p({
      kind: "emoji",
      char: pick(chars),
      ...top(w),
      vy: rand(...speed),
      vx: rand(-15, 15),
      size: rand(...size),
      vr: rand(-1.5, 1.5),
      sway: rand(...sway),
      alpha: 0.9,
    });
const rising =
  (chars: string[], size: [number, number]): Make =>
  (w, h) =>
    p({
      kind: "emoji",
      char: pick(chars),
      x: rand(0, w),
      y: h + 30,
      vy: -rand(30, 60),
      size: rand(...size),
      sway: rand(15, 35),
      alpha: 0.85,
    });

const PRESETS: Record<string, () => void> = {
  snow: () =>
    fx().spawn(9, 70, (w) =>
      p({ kind: "flake", ...top(w), vy: rand(25, 60), vx: rand(-10, 10), size: rand(1.2, 3.4), sway: rand(10, 30), alpha: rand(0.4, 0.9) }),
    ),
  petals: () => fx().spawn(1.4, 16, falling(["🌸", "🌸", "🌼", "🍃"], [30, 55], [14, 22], [20, 40])),
  leaves: () => fx().spawn(1.3, 16, falling(["🍂", "🍁", "🍂"], [40, 70], [16, 26], [30, 60])),
  hearts: () => fx().spawn(1.2, 14, rising(["💗", "💖", "💕"], [14, 24])),
  balloons: () => {
    fx().spawn(1, 12, rising(["🎈", "🎈", "🎈", "🎁", "🎉"], [22, 36]));
    if (!S.read("sessionStorage", "tsd:cake")) {
      S.write("sessionStorage", "tsd:cake", "1");
      setTimeout(() => confetti(), 700);
    }
  },
  founder: () => {
    PRESETS.planes();
    fx().spawn(0.6, 8, rising(["🎈", "🎂", "🎉"], [22, 32]));
  },
  fireflies: () =>
    fx().spawn(1.5, 22, (w, h) =>
      p({
        kind: "glow",
        x: rand(0, w),
        y: h + 10,
        vy: -rand(12, 30),
        vx: rand(-6, 6),
        size: rand(1.5, 3),
        sway: rand(8, 20),
        life: rand(8, 16),
        alpha: 0.9,
      }),
    ),
  planes: () =>
    fx().spawn(0.6, 8, (_w, h) =>
      p({
        kind: "plane",
        x: -40,
        y: rand(h * 0.15, h * 0.9),
        vx: rand(90, 160),
        vy: -rand(10, 40),
        size: rand(18, 30),
        rot: -0.15,
        sway: 10,
        color: pick(["#2aa3ef", "#54c3ff", "#f7c62f"]),
        alpha: 0.8,
      }),
    ),
  binary: () =>
    fx().spawn(7, 60, (w) =>
      p({
        kind: "binary",
        char: pick(["0", "1"]),
        x: Math.round(rand(0, w) / 22) * 22,
        y: -20,
        vy: rand(60, 140),
        size: rand(11, 15),
        alpha: rand(0.15, 0.4),
      }),
    ),
  bats: () =>
    fx().spawn(0.45, 6, (w, h) => {
      const dir = Math.random() < 0.5 ? 1 : -1;
      return p({
        kind: "emoji",
        char: Math.random() < 0.85 ? "🦇" : "👻",
        x: dir > 0 ? -40 : w + 40,
        y: rand(h * 0.1, h * 0.6),
        vx: dir * rand(80, 150),
        vy: rand(-10, 10),
        size: rand(22, 34),
        sway: rand(30, 60),
        alpha: 0.9,
      });
    }),
  bugs: () => {
    const crawl = () => {
      if (!fxOn() || S.current().mode.fx !== "bugs" || document.querySelectorAll(".tsd-bug").length >= 3) return;
      const bug = Object.assign(document.createElement("button"), {
        className: "tsd-bug",
        type: "button",
        textContent: "🐛",
        title: "Squash it!",
      });
      bug.style.setProperty("--dur", `${rand(14, 24)}s`);
      bug.style.bottom = `${rand(8, 40)}px`;
      bug.onclick = () => {
        bug.textContent = "💥";
        bug.classList.add("squashed");
        const n = Number(S.read("localStorage", "tsd:bugs") ?? 0) + 1;
        S.write("localStorage", "tsd:bugs", String(n));
        toast(`Bug fixed! ${n} squashed so far. Ship it 🚀`, { icon: "🔧", key: "bug" });
        setTimeout(() => bug.remove(), 500);
      };
      bug.onanimationend = () => bug.remove();
      document.body.appendChild(bug);
    };
    setTimeout(crawl, 1500);
    setInterval(crawl, 9000);
  },
};

const COLORS = ["#2aa3ef", "#f7c62f", "#ff6b6b", "#3ddc84", "#c792ea", "#ffffff"];
const burst = (make: (angle: number) => P, n: number) => fx().add(...Array.from({ length: n }, () => make(rand(0, Math.PI * 2))));
function confetti(x = innerWidth / 2, y = innerHeight / 3, n = 120) {
  burst((a) => {
    const s = rand(150, 520);
    return p({
      kind: "confetti",
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 200,
      gravity: 520,
      size: rand(6, 11),
      vr: rand(-10, 10),
      color: pick(COLORS),
      life: rand(1.8, 3),
    });
  }, n);
}
function emojiBurst(chars: string[], x: number, y: number, n = 14) {
  burst((a) => {
    const s = rand(80, 300);
    return p({
      kind: "emoji",
      char: pick(chars),
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 120,
      gravity: 380,
      size: rand(16, 28),
      vr: rand(-4, 4),
      life: rand(1.2, 2.2),
    });
  }, n);
}
function parrots() {
  for (let i = 0; i < 9; i++)
    setTimeout(
      () =>
        fx().add(
          p({
            kind: "emoji",
            char: "🦜",
            x: -50,
            y: rand(innerHeight * 0.2, innerHeight * 0.8),
            vx: rand(260, 420),
            vy: rand(-40, 20),
            size: rand(28, 52),
            sway: 40,
            life: 8,
          }),
        ),
      i * 160,
    );
}

let box: HTMLElement | null = null;
function toast(
  text: string,
  o: { icon?: string; title?: string; bot?: boolean; key?: string; ms?: number; link?: { text: string; href: string } } = {},
) {
  if (classic()) return;
  if (!box) {
    box = Object.assign(document.createElement("div"), { className: "tsd-toasts" });
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    document.body.appendChild(box);
  }
  if (o.key) box.querySelector(`[data-key="${o.key}"]`)?.remove();
  const el = Object.assign(document.createElement("div"), { className: "tsd-toast" + (o.bot ? " tsd-toast-bot" : "") });
  if (o.key) el.dataset.key = o.key;
  const body = Object.assign(document.createElement("div"), { className: "tsd-toast-body" });
  if (o.title) body.append(Object.assign(document.createElement("strong"), { textContent: o.title }));
  body.append(Object.assign(document.createElement("span"), { textContent: text }));
  if (o.link)
    body.append(
      Object.assign(document.createElement("a"), { textContent: o.link.text, href: o.link.href, target: "_blank", rel: "noreferrer" }),
    );
  const close = Object.assign(document.createElement("button"), { className: "tsd-toast-close", type: "button", textContent: "×" });
  close.setAttribute("aria-label", "Dismiss");
  const remove = () => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 250);
  };
  close.onclick = remove;
  el.append(Object.assign(document.createElement("span"), { className: "tsd-toast-icon", textContent: o.icon ?? "✨" }), body, close);
  box.appendChild(el);
  setTimeout(remove, o.ms ?? 6500);
}

const EGG_GOAL = 7;
const eggs = (): string[] => {
  try {
    return JSON.parse(S.read("localStorage", "tsd:eggs") ?? "[]");
  } catch {
    return [];
  }
};
const eggSvg = (hue: number) =>
  `<svg viewBox="0 0 40 50" width="26" height="32" aria-hidden="true"><clipPath id="egg${hue}"><path d="M20 2C9 2 2 20 2 31a18 18 0 0 0 36 0C38 20 31 2 20 2Z"/></clipPath><path d="M20 2C9 2 2 20 2 31a18 18 0 0 0 36 0C38 20 31 2 20 2Z" fill="hsl(${hue} 80% 72%)"/><g clip-path="url(#egg${hue})"><path d="M0 24 8 20l8 4 8-4 8 4 8-4v6l-8 4-8-4-8 4-8-4-8 4Z" fill="hsl(${(hue + 140) % 360} 75% 60%)"/><circle cx="12" cy="38" r="3" fill="#fff" opacity=".8"/><circle cx="27" cy="40" r="2.5" fill="#fff" opacity=".8"/></g></svg>`;

function hideEgg() {
  const page = location.pathname;
  if (eggs().includes(page) || document.querySelector(".tsd-egg")) return;
  const spots = [
    ...document.querySelectorAll<HTMLElement>(".sl-markdown-content p, .sl-markdown-content h2, .sl-markdown-content li, .hero .tagline"),
  ].filter((e) => e.offsetParent);
  if (!spots.length) return;
  const egg = Object.assign(document.createElement("button"), {
    type: "button",
    className: "tsd-egg",
    title: "An Easter egg!",
    innerHTML: eggSvg(Math.floor(rand(0, 360))),
  });
  egg.onclick = (e) => {
    const list = [...new Set([...eggs(), page])];
    S.write("localStorage", "tsd:eggs", JSON.stringify(list));
    emojiBurst(["✨", "🐣", "🌸"], e.clientX, e.clientY, 12);
    egg.remove();
    if (list.length === EGG_GOAL) {
      confetti();
      toast("You found all the eggs! You are officially an Egg Master 🏆", {
        icon: "🐰",
        title: `${EGG_GOAL}/${EGG_GOAL} eggs`,
        key: "egg",
        ms: 10000,
      });
    } else toast("Keep looking on other pages…", { icon: "🥚", title: `${list.length}/${EGG_GOAL} eggs found`, key: "egg" });
  };
  spots[Math.floor(Math.random() * Math.min(spots.length, 40))].appendChild(egg);
}

const GREET_EVERY_DAYS = 7;

function greet(mode: Mode, force: boolean) {
  const [lastId, lastDay] = (S.read("localStorage", "tsd:greeted") ?? "").split("|");
  const age = lastDay ? (Date.parse(today()) - Date.parse(lastDay)) / 864e5 : Infinity;
  if (!force && lastId === mode.id && age < GREET_EVERY_DAYS) return;
  S.write("localStorage", "tsd:greeted", `${mode.id}|${today()}`);
  setTimeout(() => toast(mode.greeting, { icon: mode.emoji, title: mode.label, key: "season" }), force ? 0 : 900);
}

function startSeason(greeting: "auto" | "force" | "none" = "auto") {
  const { id, mode } = S.current();
  engine?.clear();
  document.querySelectorAll(".tsd-bug").forEach((b) => b.remove());
  if (classic()) return void document.querySelectorAll(".tsd-egg, .tsd-toast").forEach((e) => e.remove());
  if (fxOn()) PRESETS[mode.fx]?.();
  if (greeting !== "none") greet(mode, greeting === "force");
  if (id === "easter") hideEgg();
  else document.querySelectorAll(".tsd-egg").forEach((e) => e.remove());
}

const daysUntil = (month: number, dayOfMonth: number) => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(now.getFullYear(), month - 1, dayOfMonth);
  if (target < start) target = new Date(now.getFullYear() + 1, month - 1, dayOfMonth);
  return Math.round((target.getTime() - start.getTime()) / 864e5);
};
const inDays = (n: number) => (n === 0 ? "today! 🎉" : n === 1 ? "tomorrow" : `in ${n} days`);

function countdown() {
  const els = document.querySelectorAll<HTMLElement>("[data-tsd-countdown]");
  if (!els.length) return;
  const update = () => {
    const now = new Date();
    const next = now.getFullYear() + 1;
    const ms = new Date(next, 0, 1).getTime() - now.getTime();
    const text =
      now.getMonth() === 0
        ? `🎆 Happy ${now.getFullYear()}!`
        : `🎆 ${Math.floor(ms / 864e5)}d ${Math.floor((ms / 36e5) % 24)}h ${Math.floor((ms / 6e4) % 60)}m until ${next}`;
    els.forEach((e) => (e.textContent = text));
  };
  update();
  setInterval(update, 30_000);
}

function party() {
  root.classList.add("tsd-party");
  confetti();
  parrots();
  toast("Party parrot mode unlocked! 🎉", { icon: "🦜", title: "↑↑↓↓←→←→BA", key: "party" });
  setTimeout(() => root.classList.remove("tsd-party"), 9000);
}

const bot = (text: string) => toast(text, { icon: "🤖", title: "@TelegramsjsBot", bot: true, key: "bot", ms: 8000 });

const COMMANDS: Record<string, () => void> = {
  "/start": () => bot("Hi! 👋 I'm a bot built with telegramsjs. Send /help to see what I can do."),
  "/help": () =>
    bot("Commands: /start /help /parrot /party /snow /confetti /season /eggs /bday /donate. (Psst… there is also a Konami code.)"),
  "/parrot": () => (parrots(), bot("Kraa! 🦜")),
  "/party": party,
  "/confetti": () => confetti(),
  "/snow": () => {
    PRESETS.snow();
    bot("Let it snow ❄️ (for 15 seconds)");
    setTimeout(() => {
      engine?.clear();
      if (fxOn()) PRESETS[S.current().mode.fx]?.();
    }, 15_000);
  },
  "/season": () => {
    const { mode, auto } = S.current();
    bot(`Current mode: ${mode.emoji} ${mode.label}. By the calendar it is ${S.MODES[auto].emoji} ${S.MODES[auto].label}.`);
  },
  "/eggs": () => {
    const n = eggs().length;
    bot(n ? `You have found ${n} Easter egg${n === 1 ? "" : "s"} 🥚` : "No eggs found yet. They only hide around Easter… 🐣");
  },
  "/bday": () => {
    const dates: [string, number, number][] = [
      ["🎂 Author (Nov 2)", 11, 2],
      ["🎊 Pavel Durov (Oct 10)", 10, 10],
      ["✈️ Telegram (Aug 14)", 8, 14],
    ];
    if (dates.some(([, m, d]) => daysUntil(m, d) === 0)) confetti();
    bot(dates.map(([who, m, d]) => `${who}: ${inDays(daysUntil(m, d))}`).join(" · "));
  },
  "/donate": () => {
    const { emoji, title, cta, lines } = donateCopy(S.current().id);
    toast(lines[0], { icon: emoji, title, bot: true, key: "bot", ms: 12_000, link: { text: `${cta} →`, href: DONATE_URL } });
  },
};

window.TSDFun = {
  commands: Object.keys(COMMANDS),
  run(cmd) {
    const fn = classic() ? undefined : COMMANDS[cmd.trim().toLowerCase()];
    fn?.();
    return !!fn;
  },
};

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

function keys() {
  const konami = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let k = 0;
  let typed = "";
  addEventListener("keydown", (e) => {
    if (classic() || typing(e.target) || document.querySelector("dialog[open]")) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    k = key === konami[k] ? k + 1 : key === konami[0] ? 1 : 0;
    if (k === konami.length) ((k = 0), party());
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    typed = (typed + key).slice(-12);
    const cmd = Object.keys(COMMANDS).find((c) => typed.endsWith(c));
    if (cmd) ((typed = ""), COMMANDS[cmd]());
  });
}

function logo() {
  const el = document.querySelector<HTMLElement>(".site-title");
  if (!el) return;
  let clicks: number[] = [];
  el.addEventListener("click", (e) => {
    if (classic()) return;
    const now = Date.now();
    clicks = [...clicks.filter((t) => now - t < 1500), now];
    if (clicks.length > 1) e.preventDefault();
    if (clicks.length < 5) return;
    clicks = [];
    const r = el.getBoundingClientRect();
    emojiBurst(["🪶", "🪶", "🦜", "💙", "💛"], r.left + 24, r.top + r.height / 2, 18);
    el.classList.add("tsd-squawk");
    setTimeout(() => el.classList.remove("tsd-squawk"), 1600);
  });
  const hero = document.querySelector<HTMLElement>(".tsd-hero-logo");
  hero?.addEventListener("dblclick", () => {
    if (classic()) return;
    hero.classList.add("tsd-fly");
    setTimeout(() => hero.classList.remove("tsd-fly"), 2600);
  });
  const lost = document.querySelector<HTMLElement>(".tsd-404-parrot");
  const lines = [
    "Kraa! Not here!",
    "I ate that page. Sorry.",
    "404? More like 4-oh-tweet.",
    "Try the search, human.",
    "🎶 Polly wants a valid URL",
  ];
  let i = 0;
  lost?.addEventListener("click", (e) => {
    if (classic()) return;
    emojiBurst(["🪶", "🪶", "❓"], e.clientX, e.clientY, 10);
    toast(lines[i++ % lines.length], { icon: "🦜", title: "Lost parrot", key: "lost" });
  });
}

function nightOwl() {
  const now = new Date();
  if (now.getHours() >= 5 || S.read("sessionStorage", "tsd:owl")) return;
  S.write("sessionStorage", "tsd:owl", "1");
  const time = `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`;
  setTimeout(
    () => toast("Coding at night? The docs will still be here tomorrow. Go to sleep 😴", { icon: "🦉", title: time, key: "owl" }),
    4000,
  );
}

function menus() {
  const sync = () => {
    const { id, auto, chosen, mode } = S.current();
    const off = classic();
    const set = (sel: string, text: string) => document.querySelectorAll(sel).forEach((e) => (e.textContent = text));
    set("[data-tsd-emoji]", off ? "✨" : mode.emoji);
    set("[data-tsd-label]", off ? "Classic" : mode.label);
    set("[data-tsd-greeting]", off ? "Seasonal themes and events are turned off." : mode.greeting);
    set("[data-tsd-hint]", off ? "" : mode.hint);
    document.querySelectorAll<HTMLInputElement>("[data-tsd-season-toggle]").forEach((i) => (i.checked = !off));
    set("[data-tsd-auto]", `${S.MODES[auto].emoji} ${S.MODES[auto].label}`);
    document
      .querySelectorAll<HTMLElement>("[data-mode-choice]")
      .forEach((b) => b.setAttribute("aria-pressed", String(chosen ? b.dataset.modeChoice === id : b.dataset.modeChoice === "auto")));
    document.querySelectorAll<HTMLInputElement>("[data-tsd-fx-toggle]").forEach((i) => (i.checked = fxOn()));
    const perfPref = S.read("localStorage", "tsd:perf") ?? "auto";
    document
      .querySelectorAll<HTMLElement>("[data-perf-choice]")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.perfChoice === perfPref)));
  };
  document.addEventListener("tsd:mode", sync);
  document.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const mode = t.closest<HTMLElement>("[data-mode-choice]");
    const perf = t.closest<HTMLElement>("[data-perf-choice]");
    if (mode) (S.setClassic(false), S.choose(mode.dataset.modeChoice!));
    else if (perf) (S.setPerf(perf.dataset.perfChoice!), engine?.resize());
    else return;
    startSeason(mode ? "force" : "none");
    emit();
  });
  document.addEventListener("change", (e) => {
    const i = e.target as HTMLInputElement;
    if (i.matches("[data-tsd-season-toggle]")) S.setClassic(!i.checked);
    else if (i.matches("[data-tsd-fx-toggle]")) S.setEffects(i.checked);
    else return;
    startSeason("none");
    emit();
  });
  sync();
}

function sampleFps() {
  if (S.read("localStorage", "tsd:perf") || root.dataset.perf === "low") return;
  let frames = 0;
  let first = 0;
  const step = (t: number) => {
    if (document.hidden) return;
    first ||= t;
    if (++frames < 90) return void requestAnimationFrame(step);
    if (((frames - 1) * 1000) / (t - first) >= 32) return;
    S.write("sessionStorage", "tsd:perf-auto", root.dataset.perf === "high" ? "mid" : "low");
    S.apply();
    engine?.resize();
    startSeason("none");
  };
  setTimeout(() => requestAnimationFrame(step), 1500);
}

function checkCodeStyles() {
  const block = document.querySelector(".expressive-code");
  if (block && !getComputedStyle(block).getPropertyValue("--ec-brdRad").trim()) root.classList.add("ec-missing");
}

function init() {
  if (window.__tsdReady) return;
  addEventListener("load", checkCodeStyles, { once: true });
  window.__tsdReady = true;
  S.apply();
  menus();
  startSeason();
  countdown();
  logo();
  keys();
  nightOwl();
  sampleFps();
  console.log(
    "%c🦜 Telegramsjs%c\n\nHey, fellow developer! Try typing /start anywhere on the page, or the Konami code ↑↑↓↓←→←→BA.\n",
    "font: 700 22px Inter, sans-serif; color: #2aa3ef; text-shadow: 1px 1px 0 #f7c62f",
    "font: 13px Inter, sans-serif",
  );
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
else init();
export {};
