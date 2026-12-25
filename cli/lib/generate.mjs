import fs from "node:fs";
import path from "node:path";
import { parseProject } from "./parser.mjs";
import { buildIndex } from "./model.mjs";
import { renderPage, renderIndexes } from "./render.mjs";
import { labelsFor } from "./i18n.mjs";
import { resolveInput, resolvePackages } from "./config.mjs";
import { markNew } from "./baseline.mjs";
import { resolveChangelog, renderChangelog, placeholderChangelog } from "./changelog.mjs";
import { readPackageJson, toJson, writeIfChanged } from "./files.mjs";

const MANIFEST = ".tsdocs-manifest.json";

function analyze(config) {
  const inputDir = resolveInput(config);
  const project = parseProject(inputDir);
  markNew(project.declarations, config);
  const packages = resolvePackages(config);
  for (const pkg of packages) addPackage(project, pkg);
  const L = labelsFor(config.lang);
  const index = buildIndex(project, config, L);
  return { inputDir, project, index, L, packages };
}

/** Merge a dependency's declarations into the project under `<folder>/…`. */
function addPackage(project, pkg) {
  const sub = parseProject(pkg.dir);
  markNew(sub.declarations, pkg);
  const declarations = sub.declarations.filter((d) => d.name !== "_default");
  const prefix = (file) => `${pkg.folder}/${file}`;
  const noSource = path.basename(pkg.dir) === "dist";
  const single = pkg.flat || new Set(declarations.map((d) => d.file)).size === 1;
  for (const d of declarations) {
    Object.assign(d, { srcFile: d.srcFile ?? d.file, file: prefix(d.file), package: pkg.name });
    if (noSource) d.noSource = true;
    if (single) d.pkgSingle = true;
  }
  project.declarations.push(...declarations);
  for (const [file, imports] of Object.entries(sub.imports)) project.imports[prefix(file)] = imports;
  project.files.push(...sub.files.map(prefix));
  project.packages = [...(project.packages ?? []), pkg];
}

/** Absolute output folder; it has to be inside src/content/docs. */
function contentDir(config, key, contentRoot) {
  const dir = path.resolve(config.cwd, config[key]);
  if (!dir.startsWith(contentRoot + path.sep)) throw new Error(`${key} must be inside ${contentRoot} (got ${dir})`);
  return dir;
}

/** CHANGELOG.md as a page; `**Name:**` prefixes link to the pages of that package. */
function changelogPage(index, source, { packageName, githubUrl, ctx }) {
  const link = (name) => {
    const r = index.resolver.link(name, { typeParams: new Set(), ...ctx });
    return r && !r.external && r.consumed === name ? r.href : null;
  };
  return renderChangelog(fs.readFileSync(source, "utf8"), { link, packageName, githubUrl });
}

function generate(config, { clean = false, json = false } = {}) {
  const t0 = performance.now();
  const { inputDir, project, index, L, packages } = analyze(config);
  const pkg = readPackageJson(inputDir);
  const meta = {
    fileCount: project.files.length,
    date: new Date().toISOString().slice(0, 10),
    version: pkg.version,
    packageName: pkg.name,
  };

  const contentRoot = path.resolve(config.cwd, "src", "content", "docs");
  const roots = { api: contentDir(config, "outDir", contentRoot), packages: contentDir(config, "packagesOutDir", contentRoot) };
  const dataDir = path.resolve(config.cwd, config.dataDir);

  const {
    files: indexFiles,
    sidebar,
    sidebarLinks,
    extraSidebar,
    packagesSidebar,
    stats,
    explorer,
  } = renderIndexes(index, config, L, meta, packages);
  const files = [
    ...index.pages.map((page) => ({ root: page.root, rel: page.rel + ".md", content: renderPage(page, index, config, L) })),
    ...indexFiles,
    ...packages
      .filter((p) => p.changelog)
      .map((p) => ({
        root: "packages",
        rel: `${p.folder}/changelog.md`,
        content: changelogPage(index, p.changelog, {
          packageName: p.name,
          githubUrl: p.changelogUrl,
          ctx: { file: `${p.folder}/index.ts`, package: p.name },
        }),
      })),
  ];

  let written = 0;
  let removed = 0;
  for (const [root, dir] of Object.entries(roots)) {
    const r = writeTree(
      dir,
      files.filter((f) => f.root === root),
      clean,
    );
    written += r.written;
    removed += r.removed;
  }

  const changelog = config.changelogPage === false ? null : resolveChangelog(config.cwd, config.changelog, inputDir);
  if (config.changelogPage !== false) {
    writeIfChanged(
      path.join(contentRoot, config.changelogPage ?? "changelog.md"),
      changelog
        ? changelogPage(index, changelog, { packageName: pkg.name, githubUrl: config.changelogUrl, ctx: { file: "index.d.ts" } })
        : placeholderChangelog(config.changelogUrl),
    );
  }

  const data = (name) => path.join(dataDir, name);
  writeIfChanged(data("stats.json"), toJson(stats));
  writeIfChanged(data("explorer.json"), toJson(explorer, false));
  writeIfChanged(data("sidebar-links.json"), toJson(sidebarLinks, false));
  // Sidebar sections; astro.config.mjs puts Packages after Guide and the extra sections after API Reference
  let sidebarChanged = false;
  for (const [name, value] of [
    ["sidebar.json", sidebar],
    ["extra-sidebar.json", extraSidebar],
    ["packages-sidebar.json", packagesSidebar],
  ]) {
    if (value) sidebarChanged = writeIfChanged(data(name), toJson(value)) || sidebarChanged;
    else if (fs.existsSync(data(name))) {
      fs.rmSync(data(name));
      sidebarChanged = true;
    }
  }
  if (json) {
    writeIfChanged(
      data("api.json"),
      JSON.stringify({ ...meta, input: path.relative(config.cwd, inputDir), declarations: project.declarations }, null, 1) + "\n",
    );
  } else fs.rmSync(data("api.json"), { force: true });

  return {
    inputDir,
    outDir: roots.api,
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

/** Write files into one output folder and delete the ones a previous run wrote but this one did not. */
function writeTree(outDir, files, clean) {
  const manifestFile = path.join(outDir, MANIFEST);
  const previous = fs.existsSync(manifestFile) ? (JSON.parse(fs.readFileSync(manifestFile, "utf8")).files ?? []) : [];
  if (clean) fs.rmSync(outDir, { recursive: true, force: true });

  const written = files.filter((f) => writeIfChanged(path.join(outDir, f.rel), f.content)).length;
  const current = new Set(files.map((f) => f.rel));
  const stale = previous.filter((rel) => !current.has(rel) && fs.existsSync(path.join(outDir, rel)));
  for (const rel of stale) fs.rmSync(path.join(outDir, rel));

  const prune = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) prune(path.join(dir, e.name));
    if (dir !== outDir && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
  };
  prune(outDir);

  if (files.length) writeIfChanged(manifestFile, toJson({ generator: "tsdocs", files: [...current].sort() }));
  else fs.rmSync(outDir, { recursive: true, force: true });
  return { written, removed: stale.length };
}

function coverage(config) {
  const { index } = analyze(config);
  const missing = [];
  let total = 0;
  let documented = 0;
  const count = (has, item) => {
    total++;
    if (has) documented++;
    else missing.push(item);
  };
  for (const { decl: d } of index.pages) {
    count(d.doc?.summary, { name: d.name, kind: d.kind, file: d.file, line: d.line });
    for (const m of d.members ?? []) {
      if (m.kind === "index") continue;
      count(m.doc?.summary || m.signatures?.some((s) => s.doc?.summary), {
        name: `${d.name}${m.static ? "." : "#"}${m.name}`,
        kind: m.kind,
        file: d.file,
        line: m.line,
      });
    }
  }
  return { total, documented, percent: total ? (documented / total) * 100 : 100, missing };
}

export { generate, coverage };
