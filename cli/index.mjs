#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { loadConfig, resolveInput, CONFIG_FILES } from "./lib/config.mjs";
import { generate, coverage } from "./lib/generate.mjs";
import { resolveChangelog, fetchChangelog } from "./lib/changelog.mjs";
import { createBaseline, stringifyBaseline } from "./lib/baseline.mjs";

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const USER_CWD = process.cwd();

const VERSION = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;

const c =
  process.stdout.isTTY && !process.env.NO_COLOR
    ? {
        dim: (s) => `\x1b[2m${s}\x1b[0m`,
        green: (s) => `\x1b[32m${s}\x1b[0m`,
        red: (s) => `\x1b[31m${s}\x1b[0m`,
        cyan: (s) => `\x1b[36m${s}\x1b[0m`,
        bold: (s) => `\x1b[1m${s}\x1b[0m`,
        yellow: (s) => `\x1b[33m${s}\x1b[0m`,
      }
    : Object.fromEntries(["dim", "green", "red", "cyan", "bold", "yellow"].map((k) => [k, (s) => s]));

const tag = c.cyan("[tsdocs]");
const log = (...a) => console.log(tag, ...a);

const HELP = `
${c.bold("tsdocs")} ${c.dim("v" + VERSION)} — API docs for Astro Starlight from a typings/ folder

${c.bold("Usage")}
  tsdocs <command> [options] [-- <astro args>]

${c.bold("Commands")}
  generate, gen     Parse typings and write Markdown pages + sidebar
  watch             Regenerate on every change in typings/
  dev               generate + watch + astro dev  (live docs)
  build             generate --clean + astro build (production site in dist/)
  preview           astro preview of the built site
  coverage          Show JSDoc coverage and undocumented members
  baseline [pkg]    Remember the current API: later versions get "new" badges for everything else
  info              Show which docs project / typings / output folders are used
  init              Create tsdocs.config.mjs
  help              Show this help

${c.bold("Options")}
  -i, --input <dir>     Typings folder (overrides config "input")
  -o, --out <dir>       Output folder for pages (default src/content/docs/api)
  -c, --config <file>   Path to config file
      --lang <en|ru|uk> Language of generated labels
      --clean           Remove the output folder before generating
      --json            Also write src/generated/api.json (full parsed model)
      --limit <n>       coverage: how many missing items to print (default 30)
      --min <percent>   coverage: exit with code 1 if below this value (for CI)
  -v, --version         Print version

${c.bold("Typings lookup")} (first match wins)
  1. --input <dir>                 (relative to the current folder)
  2. ./typings in the current folder  → just run \`tsdocs build\` inside the library repo
  3. "input" from tsdocs.config.mjs  (relative to the docs project)

${c.bold("Examples")}
  tsdocs gen -i ../telegramsjs/typings
  tsdocs dev -- --port 4322 --host
  tsdocs coverage --min 80
`;

const OPTIONS = {
  input: { type: "string", short: "i" },
  out: { type: "string", short: "o" },
  config: { type: "string", short: "c" },
  lang: { type: "string" },
  clean: { type: "boolean", default: false },
  json: { type: "boolean", default: false },
  limit: { type: "string" },
  min: { type: "string" },
  help: { type: "boolean", short: "h" },
  version: { type: "boolean", short: "v" },
};

function parse(argv) {
  const shorts = Object.fromEntries(
    Object.entries(OPTIONS)
      .filter(([, o]) => o.short)
      .map(([k, o]) => [o.short, k]),
  );
  const own = [];
  const passthrough = [];
  let command;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") {
      passthrough.push(...argv.slice(i + 1));
      break;
    }
    const m = /^--([^=]+)(=.*)?$/.exec(a) || /^-([a-zA-Z])$/.exec(a);
    if (!m) {
      if (command === undefined) own.push((command = a));
      else passthrough.push(a);
      continue;
    }
    const name = a.startsWith("--") ? m[1] : shorts[m[1]];
    const opt = name && OPTIONS[name];
    if (!opt) {
      passthrough.push(a);
      if (!m[2] && argv[i + 1] && !argv[i + 1].startsWith("-")) passthrough.push(argv[++i]);
      continue;
    }
    own.push(a);
    if (opt.type === "string" && !m[2] && i + 1 < argv.length) own.push(argv[++i]);
  }
  const { values, positionals } = parseArgs({ args: own, allowPositionals: true, options: OPTIONS });
  return { values, command: positionals[0] ?? (values.version ? "version" : "help"), passthrough };
}

async function getConfig(values) {
  const config = await loadConfig(PROJECT_ROOT, values.config && path.resolve(USER_CWD, values.config));
  if (values.input) {
    config.input = [path.resolve(USER_CWD, values.input)];
  } else if (path.resolve(USER_CWD) !== PROJECT_ROOT && fs.existsSync(path.join(USER_CWD, "typings"))) {
    config.input = [path.join(USER_CWD, "typings"), ...[].concat(config.input)];
  }
  if (values.out) config.outDir = path.resolve(USER_CWD, values.out);
  if (values.lang) config.lang = values.lang;
  let inputDir = null;
  try {
    inputDir = resolveInput(config);
  } catch {}
  const downloaded = await fetchChangelog(config, inputDir);
  if (downloaded) config.changelog = [...[].concat(config.changelog ?? []), downloaded];
  return config;
}

function runGenerate(config, opts = {}) {
  const r = generate(config, opts);
  log(
    `${c.green("✓")} ${r.declarations} declarations → ${r.pages} pages ` +
      c.dim(`(${r.written} written, ${r.removed} removed, ${r.ms} ms)`) +
      (r.meta.version ? c.dim(` · ${r.meta.packageName}@${r.meta.version}`) : ""),
  );
  return r;
}

function astroEntry() {
  const entry = path.join(PROJECT_ROOT, "node_modules", "astro", "bin", "astro.mjs");
  if (!fs.existsSync(entry)) {
    throw new Error(`Astro is not installed in ${PROJECT_ROOT}\nRun:  cd "${PROJECT_ROOT}" && npm install`);
  }
  return entry;
}

function runAstro(args, { quiet = false } = {}) {
  const entry = astroEntry();
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [entry, ...args], { stdio: quiet ? "ignore" : "inherit", cwd: PROJECT_ROOT });
    const stop = () => child.kill("SIGINT");
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    child.on("exit", (code) => resolve(code ?? 0));
  });
}

function startWatcher(config, { onRegenerated } = {}) {
  const inputDir = resolveInput(config);
  const watchTargets = [inputDir];
  const changelogFile = resolveChangelog(config.cwd, config.changelog, inputDir);
  if (changelogFile) watchTargets.push(changelogFile);
  if (config.configFile) watchTargets.push(config.configFile);
  let timer = null;
  let running = false;
  let pending = false;
  const changed = new Set();

  const run = async () => {
    if (running) {
      pending = true;
      return;
    }
    running = true;
    const files = [...changed];
    changed.clear();
    try {
      log(c.dim(`change: ${files.slice(0, 3).join(", ")}${files.length > 3 ? ` +${files.length - 3}` : ""}`));
      const fresh = files.some((f) => config.configFile && path.resolve(f) === config.configFile)
        ? Object.assign(config, await loadConfig(config.cwd, config.configFile))
        : config;
      const r = runGenerate(fresh);
      onRegenerated?.(r);
    } catch (err) {
      console.error(tag, c.red("✗ generation failed:"), err.message);
    } finally {
      running = false;
      if (pending) {
        pending = false;
        run();
      }
    }
  };

  const watchers = watchTargets.map((target) => {
    const isDir = fs.statSync(target).isDirectory();
    const w = fs.watch(target, { recursive: isDir }, (_event, filename) => {
      if (process.env.DEBUG) log(c.dim(`fs event: ${_event} ${filename}`));
      const f = isDir ? path.join(target, String(filename ?? "")) : target;
      if (isDir && filename && !/\.d\.(ts|mts|cts)$/.test(String(filename))) return;
      changed.add(path.relative(USER_CWD, f));
      clearTimeout(timer);
      timer = setTimeout(run, 150);
    });
    w.on("error", (err) => console.error(tag, c.red("watcher error:"), err.message));
    return w;
  });
  log(`watching ${c.bold(path.relative(USER_CWD, inputDir) || ".")} ${c.dim("(Ctrl+C to stop)")}`);
  return () => watchers.forEach((w) => w.close());
}

function clearCaches(...extra) {
  for (const dir of [...extra.map((d) => (d === ".vite" ? "node_modules/.vite" : d)), ".astro", "node_modules/.astro"]) {
    fs.rmSync(path.join(PROJECT_ROOT, dir), { recursive: true, force: true });
  }
}

function touchAstroConfig() {
  for (const name of ["astro.config.mjs", "astro.config.ts", "astro.config.js"]) {
    const f = path.join(PROJECT_ROOT, name);
    if (fs.existsSync(f)) {
      const now = new Date();
      fs.utimesSync(f, now, now);
      return;
    }
  }
}

const CONFIG_TEMPLATE = `// @ts-check
export default {
  input: ["../telegramsjs/typings", "./typings", "node_modules/telegramsjs/typings"],
  outDir: "src/content/docs/api",
  basePath: "api",
  siteBase: "/",
  dataDir: "src/generated",
  lang: "en",
  sourceUrl: "https://github.com/Telegramsjs/telegramsjs/blob/main/typings/{file}#L{line}",
  groupLabels: { telegram: "Telegram Bot API" },
  includeInternal: true,
  collapsed: true,
  externalLinks: {
    "@telegram.ts/types": (name) => \`https://core.telegram.org/bots/api#\${name.toLowerCase()}\`,
  },
};
`;

async function main() {
  const { values, command, passthrough } = parse(process.argv.slice(2));
  if (values.help || command === "help") return console.log(HELP);
  if (values.version || command === "version") return console.log(VERSION);

  switch (command) {
    case "init": {
      const exists = CONFIG_FILES.find((f) => fs.existsSync(path.join(PROJECT_ROOT, f)));
      if (exists) return log(c.yellow(`${path.join(PROJECT_ROOT, exists)} already exists`));
      fs.writeFileSync(path.join(PROJECT_ROOT, "tsdocs.config.mjs"), CONFIG_TEMPLATE);
      return log(c.green(`✓ created ${path.join(PROJECT_ROOT, "tsdocs.config.mjs")}`));
    }
    case "gen":
    case "generate": {
      const config = await getConfig(values);
      runGenerate(config, { clean: values.clean, json: values.json });
      return;
    }
    case "watch": {
      const config = await getConfig(values);
      runGenerate(config, { clean: values.clean });
      startWatcher(config);
      return;
    }
    case "dev": {
      const config = await getConfig(values);
      runGenerate(config, { clean: values.clean });
      await runAstro(["dev", "stop"], { quiet: true });
      clearCaches(".vite");
      const stop = startWatcher(config, { onRegenerated: (r) => r.sidebarChanged && touchAstroConfig() });
      const started = Date.now();
      const code = await runAstro(["dev", ...passthrough]);
      if (code === 0 && Date.now() - started < 30_000) {
        log(
          c.dim(
            "astro dev is running in the background — tsdocs keeps watching typings/. Ctrl+C to stop watching, `npx astro dev stop` to stop the server.",
          ),
        );
        process.once("SIGINT", () => process.exit(0));
        return;
      }
      stop();
      process.exit(code);
    }
    case "build": {
      const config = await getConfig(values);
      runGenerate(config, { clean: true, json: values.json });
      clearCaches("dist");
      const code = await runAstro(["build", ...passthrough]);
      if (code === 0) log(c.green(`✓ site built → ${path.join(PROJECT_ROOT, "dist")}`));
      process.exit(code);
    }
    case "info": {
      const config = await getConfig(values);
      let input;
      let changelog = null;
      try {
        input = resolveInput(config);
        changelog = resolveChangelog(config.cwd, config.changelog, input);
      } catch (e) {
        input = c.red(e.message.split("\n")[0]);
      }
      console.log(`  docs project : ${PROJECT_ROOT}`);
      console.log(`  typings      : ${input}`);
      console.log(`  changelog    : ${changelog ?? c.dim("(not found — placeholder page)")}`);
      console.log(`  pages        : ${path.resolve(PROJECT_ROOT, config.outDir)}`);
      console.log(`  site (build) : ${path.join(PROJECT_ROOT, "dist")}`);
      console.log(`  config       : ${config.configFile ?? c.dim("(defaults)")}`);
      return;
    }
    case "preview":
      process.exit(await runAstro(["preview", ...passthrough]));
    case "coverage": {
      const config = await getConfig(values);
      const r = coverage(config);
      const pct = r.percent.toFixed(1) + "%";
      const color = r.percent >= 90 ? c.green : r.percent >= 70 ? c.yellow : c.red;
      log(`JSDoc coverage: ${color(c.bold(pct))} ${c.dim(`(${r.documented}/${r.total})`)}`);
      const limit = Number(values.limit ?? 30);
      if (r.missing.length && limit > 0) {
        console.log(c.dim(`\n  undocumented (${r.missing.length}, showing ${Math.min(limit, r.missing.length)}):`));
        for (const m of r.missing.slice(0, limit)) console.log(`  ${c.dim(m.kind.padEnd(11))} ${m.name} ${c.dim(`${m.file}:${m.line}`)}`);
      }
      if (values.min && r.percent < Number(values.min)) {
        console.error(tag, c.red(`coverage ${pct} is below --min ${values.min}%`));
        process.exit(1);
      }
      return;
    }
    case "baseline": {
      const config = await getConfig(values);
      const [name] = passthrough;
      const { newIn, input } = name ? { ...config.packages[name], ...(values.input && { input: config.input }) } : config;
      if (!newIn) throw new Error(`Set \`newIn: { version, baseline }\`${name ? ` of ${name}` : ""} in tsdocs.config.mjs`);
      const baseline = createBaseline(resolveInput({ ...config, input }));
      fs.writeFileSync(path.resolve(config.cwd, newIn.baseline), stringifyBaseline(baseline));
      return log(c.green(`✓ ${newIn.baseline}: API of ${baseline.version}`));
    }
    default:
      console.error(tag, c.red(`unknown command "${command}"`));
      console.log(HELP);
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(tag, c.red("✗"), err.message);
  if (process.env.DEBUG) console.error(err);
  process.exit(1);
});
