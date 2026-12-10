import { KIND_ORDER, KIND_FOLDERS, baseName, ctxFor } from "./model.mjs";

const escHtml = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\*/g, "&#42;")
    .replace(/_/g, "&#95;")
    .replace(/`/g, "&#96;")
    .replace(/\[/g, "&#91;")
    .replace(/\]/g, "&#93;")
    .replace(/\\/g, "&#92;")
    .replace(/\|/g, "&#124;")
    .replace(/~/g, "&#126;")
    .replace(/\$/g, "&#36;")
    .replace(/\{/g, "&#123;")
    .replace(/\}/g, "&#125;");

const escAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const escMd = (s) => String(s).replace(/([\\`*_[\]<>|#])/g, "\\$1");

const yamlStr = (s) => JSON.stringify(String(s));

const firstSentence = (text) => {
  if (!text) return "";
  const plain = text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/\{@link(?:code|plain)?\s+([^}|\s]+)(?:[\s|]+([^}]*))?\}/g, (_, a, b) => b || a)
    .replace(/\\([<>\[\]_*`|{}])/g, "$1")
    .replace(/[`*_]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const m = plain.match(/^(.{20,}?[.!?])(\s|$)/);
  const s = m ? m[1] : plain;
  return s.length > 180 ? s.slice(0, 177).trimEnd() + "…" : s;
};

const KEYWORDS = new Set(
  (
    "string number boolean any unknown never void undefined null object symbol bigint true false " +
    "keyof typeof infer extends readonly unique is asserts in out const new this import " +
    "Promise Array ReadonlyArray Record Partial Required Readonly Pick Omit Exclude Extract " +
    "NonNullable ReturnType Parameters InstanceType Awaited Map Set WeakMap WeakSet Date RegExp Error Function " +
    "Uint8Array ArrayBuffer Iterable AsyncIterable IterableIterator Iterator Symbol"
  ).split(" "),
);

function linkType(text, ctx, resolver) {
  let out = "";
  let i = 0;
  let prevWord = "";
  while (i < text.length) {
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
      out += `<span class="tsd-str">${escHtml(text.slice(i, j + 1))}</span>`;
      i = j + 1;
      continue;
    }
    if (c === "i" && text.startsWith("import(", i)) {
      const im = /^import\(\s*(["'])([^"']+)\1\s*\)\.([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)/.exec(text.slice(i));
      if (im) {
        const r = resolver.linkImport(im[2], im[3], ctx);
        const title = escAttr(`${im[3]} — ${im[2]}`);
        if (r) {
          const ext = r.external ? ' class="tsd-ext" target="_blank" rel="noopener"' : "";
          out += `<a href="${escAttr(r.href)}"${ext} title="${title}">${escHtml(im[3])}</a>`;
        } else out += `<abbr title="${title}">${escHtml(im[3])}</abbr>`;
        i += im[0].length;
        prevWord = "";
        continue;
      }
    }
    if (/[A-Za-z_$]/.test(c)) {
      const m = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*/.exec(text.slice(i));
      const word = m[0];
      const before = text.slice(0, i).trimEnd();
      const isMember = before.endsWith(".") || /^\s*\??:/.test(text.slice(i + word.length));
      let consumed = 0;
      if (!isMember && !KEYWORDS.has(word.split(".")[0])) {
        const r = resolver.link(word, ctx, { preferValue: prevWord === "typeof" });
        if (r && !(r.page && r.page.decl.name === ctx.self && !word.includes("."))) {
          const ext = r.external ? ' class="tsd-ext" target="_blank" rel="noopener"' : "";
          out += `<a href="${escAttr(r.href)}"${ext}>${escHtml(r.consumed)}</a>`;
          consumed = r.consumed.length;
        } else if (r && r.page) {
          out += `<span class="tsd-self">${escHtml(r.consumed)}</span>`;
          consumed = r.consumed.length;
        }
      }
      if (!consumed) {
        const kw = KEYWORDS.has(word) ? ' class="tsd-kw"' : "";
        out += kw ? `<span${kw}>${escHtml(word)}</span>` : escHtml(word);
        consumed = word.length;
      }
      prevWord = word;
      i += consumed;
      continue;
    }
    if (!/\s/.test(c)) prevWord = "";
    out += escHtml(c);
    i++;
  }
  return out;
}

const ALLOWED_TAGS = /^<\/?(b|i|u|s|em|strong|code|br|p|ul|ol|li|a|kbd|sup|sub)(\s[^>]*)?\/?>$/i;

function escapeOutsideCode(md) {
  const parts = md.split(/(```[\s\S]*?```|`[^`\n]*`)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      return part
        .replace(/<[^<>\n]*>|<|>/g, (m) => (ALLOWED_TAGS.test(m) ? m : m.replace(/</g, "&lt;").replace(/>/g, "&gt;")))
        .replace(/\{/g, "&#123;")
        .replace(/\}/g, "&#125;");
    })
    .join("");
}

function renderDocText(text, ctx, resolver) {
  if (!text) return "";
  const links = [];
  let s = text.replace(/\{@link(code|plain)?\s+([^}|\s]+)(?:\s*\|\s*|\s+)?([^}]*)\}/g, (_, mode, target, label) => {
    const lbl = (label || target).trim();
    let md;
    if (/^(https?:|mailto:)/.test(target)) md = `[${escMd(lbl)}](${target})`;
    else {
      const r = resolver.link(target.replace(/#/g, "."), ctx);
      const shown = mode === "plain" ? escMd(lbl) : "`" + lbl.replace(/`/g, "") + "`";
      md = r ? `[${shown}](${r.href})` : shown;
    }
    links.push(md);
    return `\u0000${links.length - 1}\u0000`;
  });
  s = escapeOutsideCode(s);
  s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => links[+n]);
  return s.trim();
}

function renderExample(text) {
  const t = text.replace(/^\s*\n/, "").trimEnd();
  if (!t) return "";
  if (/```/.test(t)) return t;
  return "```ts\n" + t + "\n```";
}

const SILENT_TAGS = new Set(
  "example deprecated param returns return template typeParam typeparam override internal public private protected inheritDoc inheritdoc virtual readonly async function method memberof class constructor type typedef callback extends augments implements abstract static hidden ignore property prop name kind".split(
    " ",
  ),
);
const stripDash = (s) => (s || "").replace(/^\s*-\s+/, "");

function renderTags(doc, ctx, resolver, L, { skip = [] } = {}) {
  if (!doc) return "";
  const out = [];
  const examples = doc.tags.filter((t) => t.tag === "example");
  const deprecated = doc.tags.find((t) => t.tag === "deprecated");
  if (deprecated) {
    out.push(`:::caution[${L.deprecated}]\n${renderDocText(deprecated.text, ctx, resolver) || L.deprecated}\n:::`);
  }
  for (const t of doc.tags) {
    if (SILENT_TAGS.has(t.tag) || skip.includes(t.tag)) continue;
    if (t.tag === "remarks") out.push(renderDocText(t.text, ctx, resolver));
    else if (t.tag === "see") out.push(`**${L.seeAlso}:** ${renderDocText(t.text, ctx, resolver)}`);
    else if (t.tag === "default" || t.tag === "defaultValue") {
      const v = t.text.replace(/^`|`$/g, "");
      out.push(`**Default:** \`${v}\``);
    } else if (t.tag === "throws") out.push(`**Throws:** ${renderDocText(t.text, ctx, resolver)}`);
    else if (t.tag === "since") out.push(`**Since:** ${escMd(t.text)}`);
    else if (["note", "warning", "todo"].includes(t.tag))
      out.push(`:::${t.tag === "warning" ? "caution" : "note"}\n${renderDocText(t.text, ctx, resolver)}\n:::`);
    else if (["beta", "alpha", "experimental"].includes(t.tag))
      out.push(`:::caution[${t.tag}]\n${renderDocText(t.text, ctx, resolver) || t.tag}\n:::`);
    else if (t.tag === "property" || t.tag === "prop") continue;
    else out.push(`**@${t.tag}**${t.text ? " " + renderDocText(t.text, ctx, resolver) : ""}`);
  }
  if (examples.length) {
    out.push(`**${examples.length > 1 ? L.examples : L.example}:**`);
    for (const ex of examples) out.push(renderExample(ex.text));
  }
  return out.filter(Boolean).join("\n\n");
}

function typeBlock(type, ctx, resolver) {
  const single = !type.includes("\n") && type.length <= 110;
  const html = linkType(type, ctx, resolver);
  return single ? `<code class="tsd-t">${html}</code>` : `<pre class="tsd-type"><code>${html}</code></pre>`;
}

function badges(m, L) {
  const b = [];
  if (m.static) b.push(["static", L.static]);
  if (m.abstract) b.push(["abstract", L.abstract]);
  if (m.protected) b.push(["protected", L.protected]);
  if (m.readonly) b.push(["readonly", L.readonly]);
  if (m.optional) b.push(["optional", L.optional]);
  if (m.doc?.tags.some((t) => t.tag === "deprecated")) b.push(["deprecated", L.deprecated]);
  return b.map(([cls, text]) => `<span class="tsd-badge tsd-badge-${cls}">${escHtml(text)}</span>`).join(" ");
}

/** `import("pkg").Name` → `Name` in code blocks: the name is linked to its own page below. */
const cleanCode = (s) => String(s).replace(/\bimport\(\s*(["'])[^"']+\1\s*\)\./g, "");
const tsBlock = (s) => "```ts\n" + cleanCode(s) + "\n```";

function sourceLink(config, decl, line, L) {
  const template = decl.package ? config.packages?.[decl.package]?.sourceUrl : config.sourceUrl;
  if (!template) return "";
  const file = decl.srcFile ?? decl.file;
  const url = template.replace("{file}", file).replace("{line}", String(line));
  return `<a class="tsd-src" href="${escAttr(url)}" target="_blank" rel="noopener" title="${escAttr(L.source)}">${escHtml(file)}:${line}</a>`;
}

/** For a type from a local package: link to the official docs (externalLinks). */
function apiLink(config, decl) {
  const fn = decl.package && config.externalLinks?.[decl.package];
  if (typeof fn !== "function") return "";
  try {
    const href = fn(decl.name.split(".")[0]);
    return href ? `<a class="tsd-src tsd-ext" href="${escAttr(href)}" target="_blank" rel="noopener">Bot API ↗</a>` : "";
  } catch {
    return "";
  }
}

function renderSignature(sig, ctx, resolver, L, { showDoc = true, showTypes = true } = {}) {
  const sctx = { ...ctx, typeParams: new Set([...ctx.typeParams, ...ctxFor({ typeParams: sig.typeParams }).typeParams]) };
  const out = [];
  if (showDoc && sig.doc?.summary) out.push(renderDocText(sig.doc.summary, sctx, resolver));
  if (sig.params.length) {
    const rows = [`**${L.parameters}:**`, ""];
    for (const p of sig.params) {
      const name = (p.rest ? "..." : "") + p.name + (p.optional ? "?" : "");
      const doc = p.doc ? " — " + renderDocText(stripDash(p.doc), sctx, resolver).replace(/\n+/g, " ") : "";
      const type = showTypes ? `: ${typeBlockInline(p.type, sctx, resolver)}` : "";
      rows.push(`- <code class="tsd-p">${escHtml(name)}</code>${type}${doc}`);
      for (const n of p.nested) {
        rows.push(
          `  - <code class="tsd-p">${escHtml(n.name)}</code> — ${renderDocText(stripDash(n.doc), sctx, resolver).replace(/\n+/g, " ")}`,
        );
      }
    }
    out.push(rows.join("\n"));
  }
  if (showTypes && sig.returns && sig.returns !== "void" && sig.returns !== "this") {
    const doc = sig.returnsDoc ? " — " + renderDocText(stripDash(sig.returnsDoc), sctx, resolver).replace(/\n+/g, " ") : "";
    out.push(`**${L.returns}:** ${typeBlockInline(sig.returns, sctx, resolver)}${doc}`);
  } else if (sig.returnsDoc) {
    out.push(`**${L.returns}:** ${renderDocText(stripDash(sig.returnsDoc), sctx, resolver)}`);
  }
  const tags = renderTags(sig.doc, sctx, resolver, L);
  if (tags) out.push(tags);
  return out.join("\n\n");
}

function typeBlockInline(type, ctx, resolver) {
  const flat = type.replace(/\s*\n\s*/g, " ");
  if (flat.length <= 90 || !type.includes("\n")) return `<code class="tsd-t">${linkType(flat, ctx, resolver)}</code>`;
  const html = linkType(type, ctx, resolver)
    .split("\n")
    .map((line) => line.replace(/^ +/, (sp) => "&nbsp;".repeat(sp.length)))
    .join("<br/>");
  return `<code class="tsd-t tsd-block">${html}</code>`;
}

function renderMember(entry, page, ctx, resolver, config, L) {
  const m = entry.member;
  const out = [`### ${escMd(entry.heading)}`];
  const meta = [badges(m, L), sourceLink(config, page.decl, m.line, L)].filter(Boolean).join(" ");
  if (meta) out.push(`<p class="tsd-member-meta">${meta}</p>`);

  if (m.kind === "property" || m.kind === "accessor" || m.kind === "index") {
    out.push(`**${L.type}:** ${typeBlock(m.type, ctx, resolver)}`);
    if (m.doc?.summary) out.push(renderDocText(m.doc.summary, ctx, resolver));
    const tags = renderTags(m.doc, ctx, resolver, L);
    if (tags) out.push(tags);
    return out.join("\n\n");
  }

  const sigs = m.signatures;
  out.push(tsBlock(sigs.map((s) => s.text).join("\n")));
  const docs = sigs.map((s) => s.doc?.summary ?? "");
  const sameDoc = sigs.length === 1 || docs.every((d) => d === docs[0]);
  if (sameDoc) {
    const main = [...sigs].sort((a, b) => b.params.length - a.params.length)[0];
    const withDoc = { ...main, doc: main.doc ?? m.doc };
    if (!withDoc.doc?.summary && m.doc?.summary) withDoc.doc = m.doc;
    out.push(renderSignature(withDoc, ctx, resolver, L, { showTypes: sigs.length === 1 }));
  } else {
    sigs.forEach((s, i) => {
      out.push(`<p class="tsd-overload">Overload ${i + 1}</p>\n\n${tsBlock(s.text)}`);
      out.push(renderSignature(s, ctx, resolver, L));
    });
  }
  return out.filter(Boolean).join("\n\n");
}

function inheritedSection(page, index, L) {
  const seen = new Set((page.decl.members ?? []).map((m) => m.name));
  const out = [];
  const visited = new Set([page]);
  let queue = [page];
  while (queue.length) {
    const next = [];
    for (const p of queue) {
      for (const t of p.decl.heritage?.extends ?? []) {
        const parent = index.resolver.page(baseName(t), ctxFor(p.decl), {});
        if (!parent || visited.has(parent)) continue;
        visited.add(parent);
        next.push(parent);
        const items = [];
        for (const s of parent.plan) {
          for (const e of s.members) {
            if (seen.has(e.member.name) || e.member.kind === "constructor") continue;
            seen.add(e.member.name);
            items.push(`[${escMd(e.heading)}](${parent.href}#${e.slug})`);
          }
        }
        if (items.length)
          out.push(
            `<details class="tsd-inherited"><summary>${escHtml(L.inherited)} <code>${escHtml(parent.decl.name)}</code> (${items.length})</summary>\n\n${items.join(" · ")}\n\n</details>`,
          );
      }
    }
    queue = next;
  }
  return out.join("\n\n");
}

function frontmatter(fields) {
  const lines = ["---"];
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    if (typeof v === "object") {
      lines.push(`${k}:`);
      for (const [k2, v2] of Object.entries(v)) lines.push(`  ${k2}: ${typeof v2 === "string" ? yamlStr(v2) : v2}`);
    } else lines.push(`${k}: ${typeof v === "string" ? yamlStr(v) : v}`);
  }
  lines.push("---", "");
  return lines.join("\n");
}

export function renderPage(page, index, config, L) {
  const { decl } = page;
  const { resolver } = index;
  const ctx = ctxFor(decl);
  const kindLabel = L.kinds[decl.kind]?.[0] ?? decl.kind;
  const summary = decl.doc?.summary ?? "";
  const out = [];

  out.push(
    frontmatter({
      title: decl.name,
      description: firstSentence(summary) || `${kindLabel} ${decl.name}`,
      editUrl: false,
    }),
  );

  const kindBadges = [
    `<span class="tsd-kind tsd-kind-${decl.kind}">${escHtml(kindLabel)}</span>`,
    decl.abstract ? `<span class="tsd-badge tsd-badge-abstract">${escHtml(L.abstract)}</span>` : "",
    !decl.exported && !decl.namespace ? `<span class="tsd-badge tsd-badge-internal">${escHtml(L.internal)}</span>` : "",
    decl.doc?.tags.some((t) => t.tag === "deprecated")
      ? `<span class="tsd-badge tsd-badge-deprecated">${escHtml(L.deprecated)}</span>`
      : "",
    decl.package ? `<span class="tsd-badge tsd-badge-package">${escHtml(decl.package)}</span>` : "",
    sourceLink(config, decl, decl.line, L),
    apiLink(config, decl),
  ].filter(Boolean);
  out.push(`<p class="tsd-meta">${kindBadges.join(" ")}</p>`);

  if (summary) out.push(renderDocText(summary, ctx, resolver));

  if (decl.kind === "class" || decl.kind === "interface") {
    out.push(tsBlock(decl.header));
  } else if (decl.kind === "type") {
    out.push(tsBlock(decl.text));
  } else if (decl.kind === "variable") {
    out.push(tsBlock(decl.text));
  } else if (decl.kind === "enum") {
    out.push(tsBlock(decl.text));
  } else if (decl.kind === "function") {
    out.push(tsBlock(decl.signatures.map((s) => s.text).join("\n")));
  }

  const h = decl.heritage;
  const linkList = (list) => list.map((t) => typeBlockInline(t, ctx, resolver)).join(", ");
  const pageList = (list) =>
    list
      .sort((a, b) => a.decl.name.localeCompare(b.decl.name))
      .map((p) => `<a href="${escAttr(p.href)}"><code>${escHtml(p.decl.name)}</code></a>`)
      .join(", ");
  const her = [];
  if (h?.extends.length) her.push(`**${L.extends}:** ${linkList(h.extends)}`);
  if (h?.implements.length) her.push(`**${L.implements}:** ${linkList(h.implements)}`);
  if (page.extendedBy.length) her.push(`**${L.extendedBy}:** ${pageList(page.extendedBy)}`);
  if (page.implementedBy.length) her.push(`**${L.implementedBy}:** ${pageList(page.implementedBy)}`);
  if (her.length) out.push(her.join("<br/>\n"));

  if ((decl.kind === "type" || decl.kind === "variable") && !decl.members.length) {
    out.push(`**${L.type}:** ${typeBlock(decl.type, ctx, resolver)}`);
  }

  if (decl.kind === "function") {
    for (const sig of decl.signatures) out.push(renderSignature(sig, ctx, resolver, L, { showDoc: decl.signatures.length > 1 }));
  }

  const tags = renderTags(decl.doc, ctx, resolver, L);
  if (tags) out.push(tags);

  if (decl.kind === "enum" && decl.members.length) {
    out.push(`## ${L.members}`);
    const rows = [`| ${L.name} | ${L.value} | ${L.description} |`, "| --- | --- | --- |"];
    for (const m of decl.members) {
      rows.push(
        `| <span id="${escAttr(page.anchors.get(m.name))}"></span>\`${m.name}\` | ${m.value ? "`" + m.value.replace(/\|/g, "\\|") + "`" : ""} | ${renderDocText(
          m.doc?.summary ?? "",
          ctx,
          resolver,
        )
          .replace(/\n+/g, " ")
          .replace(/\|/g, "\\|")} |`,
      );
    }
    out.push(rows.join("\n"));
  }

  if (decl.kind === "namespace" && decl.children?.length) {
    out.push(`## ${L.members}`);
    out.push(
      decl.children
        .map((c) => {
          const p = index.byName.get(c.name)?.find((x) => x.decl.kind === c.kind && x.decl.package === decl.package);
          const doc = p ? firstSentence(p.decl.doc?.summary ?? "") : "";
          return p ? `- [\`${c.name}\`](${p.href})${doc ? " — " + escapeOutsideCode(doc) : ""}` : `- \`${c.name}\``;
        })
        .join("\n"),
    );
  }

  for (const section of page.plan) {
    out.push(`## ${section.title}`);
    for (const entry of section.members) out.push(renderMember(entry, page, ctx, resolver, config, L));
  }

  if (decl.kind === "class" || decl.kind === "interface") {
    const inh = inheritedSection(page, index, L);
    if (inh) out.push(inh);
  }

  return out.filter(Boolean).join("\n\n") + "\n";
}

function groupSections(index, config, L) {
  const core = new Map();
  const subs = new Map();
  for (const p of index.pages) {
    if (!p.group.top) {
      if (!core.has(p.decl.kind)) core.set(p.decl.kind, []);
      core.get(p.decl.kind).push(p);
    } else {
      if (!subs.has(p.group.top)) subs.set(p.group.top, new Map());
      const m = subs.get(p.group.top);
      if (!m.has(p.group.folder)) m.set(p.group.folder, { file: p.group.file, pages: [] });
      m.get(p.group.folder).pages.push(p);
    }
  }
  const sortPages = (arr) => arr.sort((a, b) => a.decl.name.localeCompare(b.decl.name, "en"));
  const sections = [];
  for (const kind of KIND_ORDER) {
    if (!core.has(kind)) continue;
    sections.push({ label: L.kinds[kind][1], folder: KIND_FOLDERS[kind], pages: sortPages(core.get(kind)) });
  }
  for (const [top, folders] of [...subs.entries()].sort()) {
    sections.push({
      label: config.groupLabels?.[top] ?? top,
      top,
      children: [...folders.entries()]
        .sort((a, b) => a[1].file.localeCompare(b[1].file))
        .map(([folder, { file, pages }]) => ({ label: file, folder, pages: sortPages(pages) })),
    });
  }
  return sections;
}

function folderIndex(section, index, config, L, parentLabel) {
  return (
    frontmatter({
      title: section.label,
      description: `${parentLabel ? parentLabel + " · " : ""}${section.label} — ${section.pages.length}`,
      editUrl: false,
      tableOfContents: false,
    }) + `import CategoryBoard from "@components/CategoryBoard.astro";\n\n<CategoryBoard folder=${JSON.stringify(section.folder)} />\n`
  );
}

export function renderIndexes(index, config, L, meta) {
  const sections = groupSections(index, config, L);
  const files = [];
  const base = index.base;

  const kinds = {};
  for (const p of index.pages) kinds[p.decl.kind] = (kinds[p.decl.kind] ?? 0) + 1;
  const cards = [];
  for (const s of sections) {
    const list = s.children
      ? s.children.map((c) => ({ label: c.label, parent: s.label, top: s.top, folder: c.folder, pages: c.pages }))
      : [{ label: s.label, folder: s.folder, pages: s.pages, kind: s.pages[0]?.decl.kind }];
    for (const c of list) {
      const kinds = {};
      for (const p of c.pages) kinds[p.decl.kind] = (kinds[p.decl.kind] ?? 0) + 1;
      const featured = [...c.pages].sort((a, b) => (b.decl.members?.length ?? 0) - (a.decl.members?.length ?? 0)).slice(0, 5);
      cards.push({
        label: c.label,
        parent: c.parent,
        top: c.top,
        kind: c.kind,
        folder: c.folder,
        href: `${base}${config.basePath}/${c.folder}/`,
        count: c.pages.length,
        kinds,
        sample: featured.map((p) => ({ n: p.decl.name, h: p.href, k: p.decl.kind })),
      });
    }
  }
  const groupLabel = (p) => (p.group.top ? `${config.groupLabels?.[p.group.top] ?? p.group.top} › ${p.group.file}` : "Library");
  const explorer = index.pages
    .map((p) => ({
      n: p.decl.name,
      k: p.decl.kind,
      h: p.href,
      d: firstSentence(p.decl.doc?.summary ?? ""),
      g: groupLabel(p),
      f: p.group.folder,
      m: (p.decl.members ?? []).length,
      dep: p.decl.doc?.tags.some((t) => t.tag === "deprecated") || undefined,
      int: (!p.decl.exported && !p.decl.namespace) || undefined,
    }))
    .sort((a, b) => a.n.localeCompare(b.n, "en"));
  const stats = {
    packageName: meta.packageName,
    version: meta.version,
    files: meta.fileCount,
    date: meta.date,
    total: index.pages.length,
    members: index.pages.reduce((n, p) => n + (p.decl.members ?? []).length, 0),
    kinds,
    kindLabels: Object.fromEntries(KIND_ORDER.map((k) => [k, L.kinds[k]])),
    sections: cards,
    labels: { apiReference: L.apiReference, generatedFrom: L.generatedFrom(meta.fileCount, meta.date) },
  };
  files.push({
    rel: "index.mdx",
    content:
      frontmatter({
        title: L.apiReference,
        description: `${L.apiReference} — ${meta.packageName ?? ""}`.trim(),
        editUrl: false,
        tableOfContents: false,
      }) + `import ApiExplorer from "@components/ApiExplorer.astro";\n\n<ApiExplorer />\n`,
  });

  for (const s of sections) {
    if (s.children)
      for (const c of s.children) files.push({ rel: `${c.folder}/index.mdx`, content: folderIndex(c, index, config, L, s.label) });
    else files.push({ rel: `${s.folder}/index.mdx`, content: folderIndex(s, index, config, L) });
  }

  const badgeFor = (p) => {
    if (p.decl.doc?.tags.some((t) => t.tag === "deprecated")) return { text: "deprecated", variant: "caution" };
    if (!p.decl.exported && !p.decl.namespace) return { text: "internal", variant: "note" };
    return undefined;
  };
  const linkItem = (p) => {
    const item = { label: p.decl.name, slug: p.slug, attrs: { "data-kind": p.decl.kind } };
    const b = badgeFor(p);
    if (b) item.badge = b;
    return item;
  };
  const group = (label, folder, pages) => ({
    label,
    collapsed: config.collapsed,
    items: [{ label: L.overview, slug: `${config.basePath}/${folder}`, attrs: { "data-overview": "" } }, ...pages.map(linkItem)],
  });
  const sidebar = {
    label: L.apiReference,
    items: [
      { label: L.overview, slug: config.basePath, attrs: { "data-overview": "" } },
      ...sections.map((s) =>
        s.children
          ? { label: s.label, collapsed: config.collapsed, items: s.children.map((c) => group(c.label, c.folder, c.pages)) }
          : group(s.label, s.folder, s.pages),
      ),
    ],
  };
  return { files, sidebar, stats, explorer };
}
