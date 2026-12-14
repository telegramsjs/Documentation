import path from "node:path";
import GithubSlugger from "github-slugger";

const KIND_FOLDERS = {
  class: "classes",
  interface: "interfaces",
  type: "types",
  enum: "enums",
  function: "functions",
  variable: "constants",
  namespace: "namespaces",
};
const KIND_ORDER = ["class", "interface", "type", "enum", "function", "variable", "namespace"];

const kebab = (s) =>
  s
    .replace(/\./g, "--")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .replace(/[^A-Za-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

const fileStem = (rel) => rel.replace(/\.d\.(ts|mts|cts)$/, "");

function groupOf(decl) {
  const stem = fileStem(decl.file);
  if (decl.package) {
    const parts = stem.split("/");
    // A one-file package (collection) has no per-file level: /packages/collection/<page>.
    return {
      id: "pkg:" + stem,
      // An `index.ts` file would become …/index/, which Starlight serves as the parent folder: call it exports.
      folder: decl.pkgSingle ? kebab(parts[0]) : parts.map((x, i) => (i > 0 && kebab(x) === "index" ? "exports" : kebab(x))).join("/"),
      top: parts[0],
      file: parts[parts.length - 1],
    };
  }
  if (!stem.includes("/")) return { id: "core:" + decl.kind, folder: KIND_FOLDERS[decl.kind], kind: decl.kind, top: null };
  const parts = stem.split("/");
  return {
    id: "sub:" + stem,
    folder: parts.map(kebab).join("/"),
    top: parts[0],
    file: parts[parts.length - 1],
  };
}

function planPage(decl, L) {
  const slugger = new GithubSlugger();
  const sections = [];
  const add = (title, members, headingOf) => {
    if (!members.length) return;
    sections.push({
      title,
      slug: slugger.slug(title),
      members: members.map((m) => {
        const heading = headingOf(m);
        return { member: m, heading, slug: slugger.slug(heading) };
      }),
    });
  };
  const ms = decl.members ?? [];
  const label = (m) => (m.static ? `${decl.name.split(".").pop()}.` : "") + m.name;
  add(
    L.constructor,
    ms.filter((m) => m.kind === "constructor"),
    () => "new " + decl.name.split(".").pop() + "()",
  );
  add(
    L.properties,
    ms.filter((m) => m.kind === "property" || m.kind === "accessor"),
    (m) => label(m),
  );
  add(
    L.methods,
    ms.filter((m) => m.kind === "method"),
    (m) => label(m) + "()",
  );
  add(
    L.callSignatures,
    ms.filter((m) => m.kind === "call"),
    (m) => "(call)",
  );
  add(
    L.indexSignatures,
    ms.filter((m) => m.kind === "index"),
    (m) => m.name,
  );
  return sections;
}

function buildIndex(project, config, L) {
  const base = ("/" + (config.siteBase ?? "/").replace(/^\/|\/$/g, "") + "/").replace(/\/+/g, "/");
  const declarations = project.declarations.filter((d) => config.includeInternal || d.exported || d.namespace);
  const pages = [];
  const usedSlugs = new Set();
  const byName = new Map();
  const packages = new Set((project.packages ?? []).map((p) => p.name));
  for (const pkg of project.packages ?? []) {
    config.groupLabels = { ...config.groupLabels, [pkg.folder]: config.groupLabels?.[pkg.folder] ?? pkg.label };
  }

  for (const decl of declarations) {
    const group = groupOf(decl);
    let stem = kebab(decl.name) || "unnamed";
    const root = decl.package ? "packages" : "api";
    const taken = (r) => usedSlugs.has(root + ":" + r);
    let rel = `${group.folder}/${stem}`;
    if (taken(rel)) {
      rel = `${group.folder}/${stem}-${decl.kind}`;
      let i = 2;
      while (taken(rel)) rel = `${group.folder}/${stem}-${i++}`;
    }
    usedSlugs.add(root + ":" + rel);
    const slug = `${decl.package ? config.packagesBasePath : config.basePath}/${rel}`;
    const page = {
      decl,
      group,
      root,
      rel,
      slug,
      href: `${base}${slug}/`,
      plan: planPage(decl, L),
    };
    page.anchors = new Map();
    for (const s of page.plan) for (const m of s.members) if (!page.anchors.has(m.member.name)) page.anchors.set(m.member.name, m.slug);
    for (const m of decl.members ?? []) if (m.kind === "enumMember") page.anchors.set(m.name, kebab(m.name));
    pages.push(page);
    if (!byName.has(decl.name)) byName.set(decl.name, []);
    byName.get(decl.name).push(page);
  }

  const resolver = createResolver({ byName, imports: project.imports, config, packages });

  for (const page of pages) {
    page.extendedBy = [];
    page.implementedBy = [];
  }
  for (const page of pages) {
    const h = page.decl.heritage;
    if (!h) continue;
    const ctx = ctxFor(page.decl);
    for (const [list, key] of [
      [h.extends, "extendedBy"],
      [h.implements, "implementedBy"],
    ]) {
      for (const t of list) {
        const target = resolver.page(baseName(t), ctx, { preferType: true });
        if (target && target !== page) target[key].push(page);
      }
    }
  }

  return { pages, byName, resolver, base, imports: project.imports };
}

const baseName = (typeText) => typeText.replace(/<[\s\S]*$/, "").trim();

function ctxFor(decl, extraTypeParams = "") {
  const tp = new Set();
  const grab = (s) => {
    for (const m of (s || "").matchAll(/(?:^<|,)\s*(?:const\s+|in\s+|out\s+)*([A-Za-z_$][\w$]*)/g)) tp.add(m[1]);
  };
  grab(decl.typeParams);
  grab(extraTypeParams);
  return { file: decl.file, package: decl.package, namespace: decl.namespace, typeParams: tp, self: decl.name };
}

function createResolver({ byName, imports, config, packages }) {
  const pick = (candidates, ctx, opts) => {
    // A name only resolves inside its own package, unless it was imported from another one.
    const pkg = opts.package ?? ctx.package;
    candidates = candidates?.filter((p) => p.decl.package === pkg);
    if (!candidates?.length) return null;
    if (candidates.length === 1) return candidates[0];
    let list = candidates;
    const filter = (fn) => {
      const f = list.filter(fn);
      if (f.length) list = f;
    };
    if (opts.preferValue) filter((p) => p.decl.kind === "variable" || p.decl.kind === "function" || p.decl.kind === "class");
    else filter((p) => p.decl.kind !== "variable" && p.decl.kind !== "function");
    if (opts.preferDir) filter((p) => fileStem(p.decl.file) === opts.preferDir || p.decl.file.startsWith(opts.preferDir + "/"));
    filter((p) => p.decl.file === ctx.file);
    const ctxTop = ctx.file.includes("/") ? ctx.file.split("/")[0] : "";
    filter((p) => (p.decl.file.includes("/") ? p.decl.file.split("/")[0] : "") === ctxTop);
    return list[0];
  };

  const page = (name, ctx, opts = {}) => {
    if (ctx.typeParams?.has(name)) return null;
    if (ctx.namespace) {
      const nsHit = byName.get(ctx.namespace + "." + name);
      if (nsHit) return pick(nsHit, ctx, opts);
    }
    const first = name.split(".")[0];
    const imp = imports[ctx.file]?.[first];
    if (imp) {
      if (!imp.from.startsWith(".")) {
        if (!packages.has(imp.from)) return null;
        const realName =
          imp.name === "*" ? name.split(".").slice(1).join(".") : imp.name === "default" ? name : name.replace(first, imp.name);
        return realName ? pick(byName.get(realName), ctx, { ...opts, package: imp.from }) : null;
      }
      const dir = path.posix
        .normalize(path.posix.join(path.posix.dirname(ctx.file), imp.from))
        .replace(/\.d\.ts$|\.js$|\.ts$/, "")
        .replace(/\/index$/, "");
      const realName = imp.name === "default" || imp.name === "*" ? name : name.replace(first, imp.name);
      return pick(byName.get(realName), ctx, { ...opts, preferDir: dir });
    }
    return pick(byName.get(name), ctx, opts);
  };

  const external = (name, ctx) => {
    const first = name.split(".")[0];
    const imp = imports[ctx.file]?.[first];
    if (!imp || imp.from.startsWith(".")) return null;
    const fn = config.externalLinks?.[imp.from];
    if (typeof fn !== "function") return null;
    try {
      return fn(imp.name === "default" || imp.name === "*" ? name : imp.name) || null;
    } catch {
      return null;
    }
  };

  const link = (qualified, ctx, opts = {}) => {
    const parts = qualified.split(/[.#]/);
    for (let i = parts.length; i >= 1; i--) {
      const head = parts.slice(0, i).join(".");
      const p = page(head, ctx, opts);
      if (p) {
        const rest = parts.slice(i);
        if (!rest.length) return { href: p.href, page: p, consumed: head };
        const anchor = p.anchors.get(rest[0]);
        if (anchor) return { href: `${p.href}#${anchor}`, page: p, consumed: parts.slice(0, i + 1).join(".") };
        return { href: p.href, page: p, consumed: head };
      }
    }
    const ext = external(parts[0], ctx);
    if (ext) return { href: ext, external: true, consumed: parts[0] };
    return null;
  };

  const linkImport = (mod, name, ctx) => {
    if (mod.startsWith(".")) {
      const dir = path.posix
        .normalize(path.posix.join(path.posix.dirname(ctx.file), mod))
        .replace(/\.d\.ts$|\.js$|\.ts$/, "")
        .replace(/\/index$/, "");
      const p = pick(byName.get(name), ctx, { preferDir: dir });
      return p ? { href: p.href, page: p } : null;
    }
    if (packages.has(mod)) {
      const parts = name.split(".");
      for (let i = parts.length; i >= 1; i--) {
        const p = pick(byName.get(parts.slice(0, i).join(".")), ctx, { package: mod });
        if (!p) continue;
        const anchor = i < parts.length ? p.anchors.get(parts[i]) : null;
        return { href: anchor ? `${p.href}#${anchor}` : p.href, page: p };
      }
    }
    const fn = config.externalLinks?.[mod];
    if (typeof fn !== "function") return null;
    try {
      const href = fn(name.split(".")[0]);
      return href ? { href, external: true } : null;
    } catch {
      return null;
    }
  };

  return { page, link, external, linkImport };
}

export { KIND_FOLDERS, KIND_ORDER, buildIndex, baseName, ctxFor };
