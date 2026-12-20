import config from "../../tsdocs.config.mjs";

/** Day (YYYY-MM-DD, UTC) → downloads. `null` when the registry could not be reached. */
type Series = Record<string, number> | null;

interface PackageDownloads {
  npm: string;
  jsr?: string;
  fromNpm: Series;
  fromJsr: Series;
}

interface Downloads {
  updated: string;
  days: string[];
  packages: PackageDownloads[];
}

type Period = 7 | 30 | 90;

const PERIODS: Period[] = [7, 30, 90];
// JSR keeps about three months of daily numbers, so the window stops there for both registries
const DAYS = 90;

const LIBRARY = "telegramsjs";
const PACKAGES = [{ npm: LIBRARY, jsr: config.jsr }, ...Object.entries(config.packages).map(([npm, pkg]) => ({ npm, jsr: pkg.jsr }))];

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** The last DAYS full days: npm publishes a day only after it is over. */
function lastDays() {
  const day = new Date();
  return Array.from({ length: DAYS }, (_, i) => {
    const d = new Date(day);
    d.setUTCDate(day.getUTCDate() - DAYS + i);
    return isoDay(d);
  });
}

async function getJson(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json();
}

async function fromNpm(name: string, days: string[]): Promise<Series> {
  const data = await getJson(`https://api.npmjs.org/downloads/range/${days[0]}:${days.at(-1)}/${name}`);
  return Object.fromEntries(data.downloads.map((d: { day: string; downloads: number }) => [d.day, d.downloads]));
}

/** JSR counts native installs and installs through its npm compatibility layer separately: both are downloads. */
async function fromJsr(name: string): Promise<Series> {
  const [, scope, pkg] = name.match(/^@([^/]+)\/(.+)$/)!;
  const data = await getJson(`https://api.jsr.io/scopes/${scope}/packages/${pkg}/downloads`);
  const series: Record<string, number> = {};
  for (const { timeBucket, count } of data.total as { timeBucket: string; count: number }[]) {
    const day = timeBucket.slice(0, 10);
    series[day] = (series[day] ?? 0) + count;
  }
  return series;
}

const orNull = (promise: Promise<Series>) => promise.catch(() => null);

/** Numbers of the given npm packages (all of them by default) for the last DAYS days. */
async function loadDownloads(names?: string[]): Promise<Downloads> {
  const days = lastDays();
  const packages = await Promise.all(
    PACKAGES.filter((p) => !names || names.includes(p.npm)).map(async ({ npm, jsr }) => ({
      npm,
      jsr,
      fromNpm: await orNull(fromNpm(npm, days)),
      fromJsr: jsr ? await orNull(fromJsr(jsr)) : {},
    })),
  );
  return { updated: new Date().toISOString(), days, packages };
}

// Every page of the build shares one round of requests
let everything: Promise<Downloads> | undefined;
const loadAll = () => (everything ??= loadDownloads());

/** Keeps only the given packages; the days and the update time stay. */
const only = (data: Downloads, names?: string[]) =>
  names ? { ...data, packages: data.packages.filter((p) => names.includes(p.npm)) } : data;

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const format = (n: number) => n.toLocaleString("en-US");
const compact = (n: number) => n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 });
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const sum = (series: Series, days: string[]) => (series ? days.reduce((n, day) => n + (series[day] ?? 0), 0) : 0);
const shownSum = (series: Series, days: string[]) => (series ? format(sum(series, days)) : "—");

function tile(value: string, label: string, main = false) {
  return `<div class="tsd-stat${main ? " main" : ""}"><b>${value}</b><span>${label}</span></div>`;
}

/** Stacked bars: npm below, JSR on top, one bar per day. */
function chart(data: Downloads, days: string[]) {
  const totals = days.map((day) => ({
    day,
    npm: data.packages.reduce((n, p) => n + (p.fromNpm?.[day] ?? 0), 0),
    jsr: data.packages.reduce((n, p) => n + (p.fromJsr?.[day] ?? 0), 0),
  }));
  const max = Math.max(1, ...totals.map((t) => t.npm + t.jsr));
  const width = 100 / days.length;
  const bars = totals
    .map(({ day, npm, jsr }, i) => {
      const x = (i * width).toFixed(3);
      const w = (width * 0.78).toFixed(3);
      const npmH = (npm / max) * 100;
      const jsrH = (jsr / max) * 100;
      const title = `${day}: ${format(npm + jsr)} (npm ${format(npm)}, JSR ${format(jsr)})`;
      return `<g><title>${title}</title><rect class="npm" x="${x}" y="${100 - npmH}" width="${w}" height="${npmH}"/><rect class="jsr" x="${x}" y="${100 - npmH - jsrH}" width="${w}" height="${jsrH}"/><rect class="hit" x="${x}" y="0" width="${width.toFixed(3)}" height="100"/></g>`;
    })
    .join("");
  return `<figure class="tsd-dl-chart">
  <div class="tsd-dl-axis"><span>${compact(max)}</span><span>0</span></div>
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Downloads per day">${bars}</svg>
  <figcaption><span>${days[0]}</span><span class="tsd-dl-legend"><i class="npm"></i>npm <i class="jsr"></i>JSR</span><span>${days.at(-1)}</span></figcaption>
</figure>`;
}

function table(data: Downloads, days: string[]) {
  const rows = data.packages.map((p) => ({ ...p, total: sum(p.fromNpm, days) + sum(p.fromJsr, days) }));
  const top = Math.max(1, ...rows.map((r) => r.total));
  const link = (href: string, text: string) => `<a href="${href}" target="_blank" rel="noopener">${escapeHtml(text)}</a>`;
  const body = rows
    .sort((a, b) => b.total - a.total)
    .map(
      (r) => `<tr>
  <th scope="row">${link(`https://www.npmjs.com/package/${r.npm}`, r.npm)}${r.jsr ? `<small>${link(`https://jsr.io/${r.jsr}`, r.jsr)}</small>` : ""}</th>
  <td>${shownSum(r.fromNpm, days)}</td>
  <td>${r.jsr ? shownSum(r.fromJsr, days) : "—"}</td>
  <td><b>${format(r.total)}</b><i class="tsd-dl-bar" style="--w:${percent(r.total, top)}%"></i></td>
</tr>`,
    )
    .join("");
  return `<div class="tsd-dl-table"><table>
  <thead><tr><th scope="col">Package</th><th scope="col">npm</th><th scope="col">JSR</th><th scope="col">Together</th></tr></thead>
  <tbody>${body}</tbody>
</table></div>`;
}

/** The whole block as HTML: used for the built page and again in the browser with fresh numbers. */
function renderDownloads(data: Downloads, period: Period, compact = false) {
  const days = data.days.slice(-period);
  const npm = data.packages.reduce((n, p) => n + sum(p.fromNpm, days), 0);
  const jsr = data.packages.reduce((n, p) => n + sum(p.fromJsr, days), 0);
  const total = npm + jsr;
  const failed = data.packages.some((p) => !p.fromNpm || !p.fromJsr);
  return `<div class="tsd-stats">
  ${tile(format(total), `downloads in ${period} days`, true)}
  ${tile(format(npm), `npm · ${percent(npm, total)}%`)}
  ${tile(format(jsr), `JSR · ${percent(jsr, total)}%`)}
  ${tile(format(Math.round(total / period)), "per day")}
</div>
${chart(data, days)}
${data.packages.length > 1 && !compact ? table(data, days) : ""}
${failed ? `<p class="tsd-dl-warn">One of the registries did not answer, its numbers are missing (—).</p>` : ""}`;
}

export { PERIODS, loadAll, loadDownloads, only, renderDownloads };
export type { Downloads, Period };
