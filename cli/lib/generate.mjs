import fs from "node:fs";
import path from "node:path";
import { parseProject } from "./parser.mjs";
import { buildIndex } from "./model.mjs";
import { renderPage, renderIndexes } from "./render.mjs";
import { labelsFor } from "./i18n.mjs";
import { resolveInput, resolvePackages } from "./config.mjs";
import { resolveChangelog, renderChangelog, placeholderChangelog } from "./changelog.mjs";

const MANIFEST = ".tsdocs-manifest.json";

function readPackageInfo(inputDir) {
  for (const dir of [path.dirname(inputDir), inputDir]) {
    const pkg = path.join(dir, "package.json");
    if (fs.existsSync(pkg)) {
      try {
        const json = JSON.parse(fs.readFileSync(pkg, "utf8"));
        return { name: json.name, version: json.version };
      } catch {}
    }
  }
  return {};
}

function writeIfChanged(file, content) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === content) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return true;
}

function analyze(config) {
  const inputDir = resolveInput(config);
  const project = parseProject(inputDir);
  const packages = resolvePackages(config);
  for (const pkg of packages) addPackage(project, pkg);
  const L = labelsFor(config.lang);
  const index = buildIndex(project, config, L);
  return { inputDir, project, index, L, packages };
}

/** Parse a dependency's .d.ts files and merge them into the project under `<folder>/…`. */
function addPackage(project, pkg) {
  const sub = parseProject(pkg.dir);
  // `export default { … }` objects add nothing to the reference.
  sub.declarations = sub.declarations.filter((d) => d.name !== "_default");
  // Compiled output (dist/) has no matching file in the repository: no source links then.
  const compiled = path.basename(pkg.dir) === "dist";
  const prefix = (f) => `${pkg.folder}/${f}`;
  const single = new Set(sub.declarations.map((d) => d.file)).size === 1;
  for (const d of sub.declarations) {
    d.srcFile ??= d.file;
    d.file = prefix(d.file);
    d.package = pkg.name;
    if (compiled) d.noSource = true;
    if (single) d.pkgSingle = true;
  }
  project.declarations.push(...sub.declarations);
  for (const [f, imports] of Object.entries(sub.imports)) project.imports[prefix(f)] = imports;
  project.files.push(...sub.files.map(prefix));
  project.packages = [...(project.packages ?? []), pkg];
}

export function generate(config, { clean = false, json = false } = {}) {
  const t0 = performance.now();
  const { inputDir, project, index, L, packages } = analyze(config);
  const pkg = readPackageInfo(inputDir);
  const meta = {
    fileCount: project.files.length,
    date: new Date().toISOString().slice(0, 10),
    version: pkg.version,
    packageName: pkg.name,
  };

  const outDir = path.resolve(config.cwd, config.outDir);
  const contentRoot = path.resolve(config.cwd, "src", "content", "docs");
  if (!outDir.startsWith(contentRoot + path.sep)) {
    throw new Error(`outDir must be inside ${contentRoot} (got ${outDir})`);
  }
  const pkgOutDir = path.resolve(config.cwd, config.packagesOutDir ?? "src/content/docs/packages");
  if (!pkgOutDir.startsWith(contentRoot + path.sep)) {
    throw new Error(`packagesOutDir must be inside ${contentRoot} (got ${pkgOutDir})`);
  }
  const dataDir = path.resolve(config.cwd, config.dataDir);

  const files = [];
  for (const page of index.pages) files.push({ root: page.root, rel: page.rel + ".md", content: renderPage(page, index, config, L) });
  const { files: indexFiles, sidebar, extraSidebar, packagesSidebar, stats, explorer } = renderIndexes(index, config, L, meta, packages);
  files.push(...indexFiles);

  let written = 0;
  let removed = 0;
  for (const [root, dir] of [
    ["api", outDir],
    ["packages", pkgOutDir],
  ]) {
    const r = writeTree(
      dir,
      files.filter((f) => f.root === root),
      clean,
    );
    written += r.written;
    removed += r.removed;
  }

  const changelog = writeChangelog(config, inputDir, index, contentRoot, pkg);

  writeIfChanged(path.join(dataDir, "stats.json"), JSON.stringify(stats, null, 2) + "\n");
  writeIfChanged(path.join(dataDir, "explorer.json"), JSON.stringify(explorer) + "\n");
  let sidebarChanged = writeIfChanged(path.join(dataDir, "sidebar.json"), JSON.stringify(sidebar, null, 2) + "\n");
  // Sections after API Reference (Telegram, Packages…), spread into the Starlight sidebar by astro.config.mjs.
  const extraFile = path.join(dataDir, "extra-sidebar.json");
  sidebarChanged = writeIfChanged(extraFile, JSON.stringify(extraSidebar, null, 2) + "\n") || sidebarChanged;
  const pkgSidebarFile = path.join(dataDir, "packages-sidebar.json");
  if (packagesSidebar) sidebarChanged = writeIfChanged(pkgSidebarFile, JSON.stringify(packagesSidebar, null, 2) + "\n") || sidebarChanged;
  else if (fs.existsSync(pkgSidebarFile)) {
    fs.rmSync(pkgSidebarFile);
    sidebarChanged = true;
  }
  const apiJson = path.join(dataDir, "api.json");
  if (json) {
    writeIfChanged(
      apiJson,
      JSON.stringify({ ...meta, input: path.relative(config.cwd, inputDir), declarations: project.declarations }, null, 1) + "\n",
    );
  } else fs.rmSync(apiJson, { force: true });

  return {
    inputDir,
    outDir,
    pages: files.length,
    declarations: index.pages.length,
    written,
    removed,
    sidebarChanged,
    changelog,
    ms: Math.round(performance.now() - t0),
    meta,
  };
}

/** Write generated files into one output folder; drop the ones a previous run wrote and this one did not. */
function writeTree(outDir, files, clean) {
  const manifestFile = path.join(outDir, MANIFEST);
  const previous = fs.existsSync(manifestFile) ? (JSON.parse(fs.readFileSync(manifestFile, "utf8")).files ?? []) : [];
  if (clean && fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });

  let written = 0;
  for (const f of files) if (writeIfChanged(path.join(outDir, f.rel), f.content)) written++;

  const current = new Set(files.map((f) => f.rel));
  let removed = 0;
  for (const rel of previous) {
    if (current.has(rel)) continue;
    const abs = path.join(outDir, rel);
    if (fs.existsSync(abs)) {
      fs.rmSync(abs);
      removed++;
    }
  }
  const prune = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) prune(path.join(dir, e.name));
    if (dir !== outDir && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
  };
  prune(outDir);

  if (files.length) writeIfChanged(manifestFile, JSON.stringify({ generator: "tsdocs", files: [...current].sort() }, null, 2) + "\n");
  else if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
  return { written, removed };
}

/** src/content/docs/changelog.md from the library's CHANGELOG.md (a placeholder if there is none). */
function writeChangelog(config, inputDir, index, contentRoot, pkg) {
  if (config.changelogPage === false) return null;
  const target = path.join(contentRoot, config.changelogPage ?? "changelog.md");
  const source = resolveChangelog(config, inputDir);
  const ctx = { file: "index.d.ts", typeParams: new Set() };
  const link = (name) => {
    const r = index.resolver.link(name, ctx);
    return r && !r.external && r.consumed === name ? r.href : null;
  };
  const content = source
    ? renderChangelog(fs.readFileSync(source, "utf8"), { link, packageName: pkg.name, githubUrl: config.changelogUrl })
    : placeholderChangelog(config.changelogUrl);
  writeIfChanged(target, content);
  return source;
}

export function coverage(config) {
  const { index } = analyze(config);
  const missing = [];
  let total = 0;
  let documented = 0;
  for (const page of index.pages) {
    const d = page.decl;
    total++;
    if (d.doc?.summary) documented++;
    else missing.push({ name: d.name, kind: d.kind, file: d.file, line: d.line });
    for (const m of d.members ?? []) {
      if (m.kind === "index") continue;
      total++;
      const has = m.doc?.summary || m.signatures?.some((s) => s.doc?.summary);
      if (has) documented++;
      else missing.push({ name: `${d.name}${m.static ? "." : "#"}${m.name}`, kind: m.kind, file: d.file, line: m.line });
    }
  }
  return { total, documented, percent: total ? (documented / total) * 100 : 100, missing };
}
