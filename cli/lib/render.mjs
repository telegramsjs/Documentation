import path from "node:path";
import { clip, yamlStr } from "./files.mjs";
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
  return clip(m ? m[1] : plain, 180);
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

const newLabel = (version, L) => `<span class="tsd-badge tsd-badge-new">${escHtml(`${L.new} ${version}`)}</span>`;
const newBadge = (item, L) => (item.newIn ? newLabel(item.newIn, L) : "");

/** Badge with the new properties of an inline type: "new 4.18.0 atLeastOnce, timeout" */
function newFields(item, L) {
  if (!item.newFields) return "";
  const { version, names } = item.newFields;
  return `${newLabel(version, L)} ${names.map((name) => `<code>${escHtml(name)}</code>`).join(", ")}`;
}

function badges(m, L) {
  const b = [];
  if (m.static) b.push(["static", L.static]);
  if (m.abstract) b.push(["abstract", L.abstract]);
  if (m.protected) b.push(["protected", L.protected]);
  if (m.readonly) b.push(["readonly", L.readonly]);
  if (m.optional) b.push(["optional", L.optional]);
  if (m.doc?.tags.some((t) => t.tag === "deprecated")) b.push(["deprecated", L.deprecated]);
  return [newBadge(m, L), ...b.map(([cls, text]) => `<span class="tsd-badge tsd-badge-${cls}">${escHtml(text)}</span>`)]
    .filter(Boolean)
    .join(" ");
}

/** `import("pkg").Name` → `Name` in code blocks: the name is linked to its own page below. */
const cleanCode = (s) => String(s).replace(/\bimport\(\s*(["'])[^"']+\1\s*\)\./g, "");
const tsBlock = (s) => "```ts\n" + cleanCode(s) + "\n```";

function sourceUrl(config, decl, line) {
  const template = decl.package ? config.packages?.[decl.package]?.sourceUrl : config.sourceUrl;
  if (!template || decl.noSource) return null;
  return template.replace("{file}", decl.srcFile ?? decl.file).replace("{line}", String(line));
}

function sourceLink(config, decl, line, L) {
  const url = sourceUrl(config, decl, line);
  if (!url) return "";
  const file = decl.srcFile ?? decl.file;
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
      const badge = newBadge(p, L) || newFields(p, L);
      rows.push(`- <code class="tsd-p">${escHtml(name)}</code>${type}${badge && ` ${badge}`}${doc}`);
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
    if (m.newFields) out.push(newFields(m, L));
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

function renderPage(page, index, config, L) {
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
      editUrl: sourceUrl(config, decl, decl.line) ?? false,
    }),
  );

  const kindBadges = [
    `<span class="tsd-kind tsd-kind-${decl.kind}">${escHtml(kindLabel)}</span>`,
    newBadge(decl, L),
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
  else {
    const members = namespaceMembers(decl, index);
    if (members) {
      out.push(`Namespace object with everything exported from \`${members.from}\`:`);
      out.push(
        members.pages
          .map((p) => {
            const doc = firstSentence(p.decl.doc?.summary ?? "");
            return `- [\`${p.decl.name}\`](${p.href})${doc ? " — " + escapeOutsideCode(doc) : ""}`;
          })
          .join("\n"),
      );
    }
  }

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

  // A function's tags (examples, @deprecated…) are already rendered with its signatures.
  const tags = decl.kind === "function" ? "" : renderTags(decl.doc, ctx, resolver, L);
  if (tags) out.push(tags);

  if (decl.kind === "enum" && decl.members.length) {
    out.push(`## ${L.members}`);
    const rows = [`| ${L.name} | ${L.value} | ${L.description} |`, "| --- | --- | --- |"];
    for (const m of decl.members) {
      rows.push(
        `| <span id="${escAttr(page.anchors.get(m.name))}"></span>\`${m.name}\` ${newBadge(m, L)} | ${m.value ? "`" + m.value.replace(/\|/g, "\\|") + "`" : ""} | ${renderDocText(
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

const byName = (a, b) => a.decl.name.localeCompare(b.decl.name, "en");
const sortPages = (pages) => pages.sort(byName);
const isDeprecated = (p) => p.decl.doc?.tags.some((t) => t.tag === "deprecated") ?? false;
const isInternal = (p) => !p.decl.exported && !p.decl.namespace;

function countKinds(pages) {
  const kinds = {};
  for (const p of pages) kinds[p.decl.kind] = (kinds[p.decl.kind] ?? 0) + 1;
  return kinds;
}

/** "3 classes, 1 function" */
function kindSummary(pages, L) {
  const kinds = countKinds(pages);
  return KIND_ORDER.filter((k) => kinds[k])
    .map((k) => `${kinds[k]} ${L.kinds[k][kinds[k] === 1 ? 0 : 1].toLowerCase()}`)
    .join(", ");
}

/** Pages split by their folder (one per source file), sorted by file */
function byFolder(pages) {
  const folders = new Map();
  for (const p of pages) {
    if (!folders.has(p.group.folder)) folders.set(p.group.folder, { label: p.group.file, folder: p.group.folder, pages: [] });
    folders.get(p.group.folder).pages.push(p);
  }
  return [...folders.values()].sort((a, b) => a.label.localeCompare(b.label)).map((c) => ({ ...c, pages: sortPages(c.pages) }));
}

/** API Reference: one section per kind for the core files, one per typings sub-folder (with a child per file) */
function groupSections(pages, config, L) {
  const tops = new Map();
  for (const p of pages.filter((p) => p.group.top)) tops.set(p.group.top, [...(tops.get(p.group.top) ?? []), p]);
  const core = pages.filter((p) => !p.group.top);
  return [
    ...KIND_ORDER.map((kind) => ({ kind, pages: core.filter((p) => p.decl.kind === kind) }))
      .filter((s) => s.pages.length)
      .map((s) => ({ label: L.kinds[s.kind][1], folder: KIND_FOLDERS[s.kind], pages: sortPages(s.pages) })),
    ...[...tops.entries()]
      .sort()
      .map(([top, topPages]) => ({ label: config.groupLabels?.[top] ?? top, top, children: byFolder(topPages) })),
  ];
}

/** Packages: one section per package with a child per file; `single` when the package is one file */
function packageSections(index, packages) {
  return packages
    .map((pkg) => {
      const pages = index.pages.filter((p) => p.decl.package === pkg.name);
      const children = byFolder(pages);
      return { pkg, pages, children, single: children.length === 1 && children[0].folder === pkg.folder };
    })
    .filter((s) => s.pages.length);
}

const linkCard = (title, description, href) =>
  `  <LinkCard title=${JSON.stringify(title)} description=${JSON.stringify(description)} href=${JSON.stringify(href)} />`;

function folderIndex(section, parentLabel) {
  return (
    frontmatter({
      title: section.label,
      description: `${parentLabel ? parentLabel + " · " : ""}${section.label} — ${section.pages.length}`,
      editUrl: false,
      tableOfContents: false,
    }) + `import CategoryBoard from "@components/CategoryBoard.astro";\n\n<CategoryBoard folder=${JSON.stringify(section.folder)} />\n`
  );
}

/** /packages/<folder>/: description, install command and sections of a package */
function packageIndex(s, L, href) {
  const { pkg } = s;
  const links = [
    `<span class="tsd-badge tsd-badge-package">${escHtml(pkg.name)}</span>`,
    pkg.version && `<span class="tsd-badge">v${escHtml(pkg.version)}</span>`,
    `<a class="tsd-src tsd-ext" href="https://www.npmjs.com/package/${pkg.name}" target="_blank" rel="noopener">npm ↗</a>`,
    pkg.jsr && `<a class="tsd-src tsd-ext" href="https://jsr.io/${pkg.jsr}" target="_blank" rel="noopener">JSR ↗</a>`,
    pkg.changelog && `<a class="tsd-src" href="${href(pkg.folder)}changelog/">📝 Changelog</a>`,
  ];
  const install = [
    ["npm", "seti:npm", "npm install"],
    ["pnpm", "pnpm", "pnpm add"],
    ["yarn", "seti:yarn", "yarn add"],
    pkg.jsr && ["deno", "deno", "deno add", `jsr:${pkg.jsr}`],
  ]
    .filter(Boolean)
    .map(
      ([label, icon, cmd, name = pkg.name]) =>
        `  <TabItem label="${label}" icon="${icon}">\n    \`\`\`sh\n    ${cmd} ${name}\n    \`\`\`\n  </TabItem>`,
    );
  const sample = (pages) =>
    listNames(
      pages.map((p) => p.decl.name),
      4,
    );
  const body = s.single
    ? [`<CategoryBoard folder=${JSON.stringify(s.children[0].folder)} />`]
    : [
        "## Sections",
        "",
        "<CardGrid>",
        ...s.children.map((c) => linkCard(c.label, `${kindSummary(c.pages, L)} — ${sample(c.pages)}`, href(c.folder))),
        "</CardGrid>",
      ];
  const lines = [
    `import { LinkCard, CardGrid, Tabs, TabItem } from "@astrojs/starlight/components";`,
    s.single && `import CategoryBoard from "@components/CategoryBoard.astro";`,
    `import Downloads from "@components/Downloads.astro";`,
    "",
    `<p class="tsd-meta">${links.filter(Boolean).join(" ")}</p>`,
    "",
    pkg.description && escapeOutsideCode(pkg.description) + "\n",
    `<Tabs syncKey="pkg">`,
    ...install,
    `</Tabs>`,
    "",
    `**${kindSummary(s.pages, L)}**`,
    "",
    ...body,
    "",
    "## Downloads",
    "",
    `<Downloads package=${JSON.stringify(pkg.name)} />`,
  ].filter((l) => l !== false && l !== undefined);
  const head = frontmatter({
    title: pkg.label,
    description: pkg.description || `${pkg.name} — ${s.pages.length} declarations`,
    editUrl: false,
    tableOfContents: false,
  });
  return head + lines.filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n") + "\n";
}

/** /packages/: the list of packages */
function packagesOverview(pkgSections, L, href) {
  const cards = pkgSections.map((s) =>
    linkCard(
      s.pkg.label,
      `${s.pkg.name}${s.pkg.version ? ` v${s.pkg.version}` : ""} — ${s.pkg.description || kindSummary(s.pages, L)}`,
      href(s.pkg.folder),
    ),
  );
  return (
    frontmatter({
      title: L.packages,
      description: "Companion libraries of telegramsjs: Bot API types, text formatters and the Collection class.",
      editUrl: false,
      tableOfContents: false,
    }) +
    `import { LinkCard, CardGrid } from "@astrojs/starlight/components";\n\n` +
    `Besides the main library, telegramsjs is built on a few standalone packages. ` +
    `You can use them on their own, and every type they export has its own page here.\n\n` +
    `<CardGrid>\n${cards.join("\n")}\n</CardGrid>\n`
  );
}

const oneLine = (s, max = 96) => {
  const t = cleanCode(s)
    .replace(/\s+/g, " ")
    .replace(/^(export\s+)?(declare\s+)?/, "")
    .replace(/;\s*$/, "")
    .trim();
  return clip(t, max);
};
const listNames = (names, max = 5) => names.slice(0, max).join(", ") + (names.length > max ? ", …" : "");
const shortName = (name) => name.split(".").pop();

/** One-line signature shown on cards of declarations without JSDoc */
function shortSignature(decl) {
  switch (decl.kind) {
    case "function": {
      const s = decl.signatures[0];
      const params = s.params.map((p) => `${p.rest ? "..." : ""}${p.name}${p.optional ? "?" : ""}: ${p.type}`).join(", ");
      return oneLine(`${shortName(decl.name)}${s.typeParams}(${params}): ${s.returns || "void"}`);
    }
    case "variable":
    case "type":
      return oneLine(decl.text);
    case "class":
    case "interface": {
      const names = (decl.members ?? []).filter((m) => m.kind !== "constructor" && m.kind !== "index").map((m) => m.name);
      const inherits = decl.heritage?.extends.length || decl.heritage?.implements.length;
      return names.length && !inherits ? `{ ${listNames(names)} }` : oneLine(decl.header);
    }
    case "enum":
      return `{ ${listNames(decl.members.map((m) => m.name))} }`;
    case "namespace":
      return `{ ${listNames(decl.children.map((c) => shortName(c.name)))} }`;
    default:
      return "";
  }
}

/** `const html: typeof htmlFormatters` with `import * as htmlFormatters from "./html"` → the pages of ./html */
function namespaceMembers(decl, index) {
  if (decl.kind !== "variable") return null;
  const m = /^typeof\s+([A-Za-z_$][\w$]*)$/.exec((decl.type ?? "").trim());
  const imp = m && index.imports?.[decl.file]?.[m[1]];
  if (!imp || imp.name !== "*" || !imp.from.startsWith(".")) return null;
  const stem = (file) => file.replace(/\.d\.[mc]?ts$|\.[mc]?[jt]s$/, "");
  const dir = stem(path.posix.normalize(path.posix.join(path.posix.dirname(decl.file), imp.from))).replace(/\/index$/, "");
  const pages = sortPages(index.pages.filter((p) => stem(p.decl.file) === dir && p.decl.exported && !p.decl.namespace));
  return pages.length ? { from: imp.from.replace(/^\.\//, ""), pages } : null;
}

/** "Namespace object of html: 14 functions — bold, italic, …" */
function autoSummary(page, index, L) {
  const found = namespaceMembers(page.decl, index);
  return found && `Namespace object of ${found.from}: ${kindSummary(found.pages, L)} — ${listNames(found.pages.map((p) => p.decl.name))}`;
}

function renderIndexes(index, config, L, meta, packages = []) {
  const corePages = index.pages.filter((p) => !p.decl.package);
  const sections = groupSections(corePages, config, L);
  const pkgSections = packageSections(index, packages);
  const apiHref = (folder) => `${index.base}${config.basePath}/${folder}/`;
  const pkgHref = (folder) => `${index.base}${config.packagesBasePath}/${folder}/`;

  const cardOf = (c, href) => ({
    label: c.label,
    parent: c.parent,
    top: c.top,
    kind: c.kind,
    pkg: c.pkg,
    folder: c.folder,
    href,
    count: c.pages.length,
    kinds: countKinds(c.pages),
    sample: [...c.pages]
      .sort((a, b) => (b.decl.members?.length ?? 0) - (a.decl.members?.length ?? 0))
      .slice(0, 5)
      .map((p) => ({ n: p.decl.name, h: p.href, k: p.decl.kind })),
  });
  const cards = [
    ...sections.flatMap((s) =>
      s.children
        ? s.children.map((c) => cardOf({ ...c, parent: s.label, top: s.top }, apiHref(c.folder)))
        : [cardOf({ ...s, kind: s.pages[0]?.decl.kind }, apiHref(s.folder))],
    ),
    // Package folders get cards too (CategoryBoard looks them up); `pkg` keeps them off the API page
    ...pkgSections.flatMap((s) =>
      s.children.map((c) =>
        cardOf(
          { ...c, label: s.single ? s.pkg.label : c.label, parent: s.pkg.label, top: s.pkg.folder, pkg: s.pkg.name },
          pkgHref(c.folder),
        ),
      ),
    ),
  ];

  const groupLabel = (p) => {
    const top = config.groupLabels?.[p.group.top] ?? p.group.top;
    if (!p.group.top) return "Library";
    return p.decl.package && p.group.folder === p.group.top ? top : `${top} › ${p.group.file}`;
  };
  const explorer = index.pages
    .map((p) => {
      const summary = p.decl.doc?.summary;
      return {
        n: p.decl.name,
        k: p.decl.kind,
        h: p.href,
        d: firstSentence(summary ?? ""),
        a: summary ? undefined : (autoSummary(p, index, L) ?? undefined),
        s: summary ? undefined : shortSignature(p.decl),
        g: groupLabel(p),
        f: p.group.folder,
        m: (p.decl.members ?? []).length,
        pkg: p.decl.package,
        new: p.decl.newIn && `${L.new} ${p.decl.newIn}`,
        dep: isDeprecated(p) || undefined,
        int: isInternal(p) || undefined,
      };
    })
    .sort((a, b) => a.n.localeCompare(b.n, "en"));

  const stats = {
    packageName: meta.packageName,
    version: meta.version,
    files: meta.fileCount,
    date: meta.date,
    total: corePages.length,
    members: corePages.reduce((n, p) => n + (p.decl.members ?? []).length, 0),
    kinds: countKinds(corePages),
    kindLabels: Object.fromEntries(KIND_ORDER.map((k) => [k, L.kinds[k]])),
    sections: cards,
    packages: pkgSections.map((s) => ({
      name: s.pkg.name,
      label: s.pkg.label,
      version: s.pkg.version,
      href: pkgHref(s.pkg.folder),
      count: s.pages.length,
    })),
    labels: { apiReference: L.apiReference, generatedFrom: L.generatedFrom(meta.fileCount, meta.date) },
  };

  const page = (root, rel, content) => ({ root, rel, content });
  const files = [
    page(
      "api",
      "index.mdx",
      frontmatter({
        title: L.apiReference,
        description: `${L.apiReference} — ${meta.packageName ?? ""}`.trim(),
        editUrl: false,
        tableOfContents: false,
      }) + `import ApiExplorer from "@components/ApiExplorer.astro";\n\n<ApiExplorer />\n`,
    ),
    ...sections.flatMap((s) =>
      s.children
        ? s.children.map((c) => page("api", `${c.folder}/index.mdx`, folderIndex(c, s.label)))
        : [page("api", `${s.folder}/index.mdx`, folderIndex(s))],
    ),
  ];
  if (pkgSections.length) files.push(page("packages", "index.mdx", packagesOverview(pkgSections, L, pkgHref)));
  for (const s of pkgSections) {
    files.push(page("packages", `${s.pkg.folder}/index.mdx`, packageIndex(s, L, pkgHref)));
    if (!s.single) files.push(...s.children.map((c) => page("packages", `${c.folder}/index.mdx`, folderIndex(c, s.pkg.label))));
  }

  const badgeOf = (p) => {
    if (isDeprecated(p)) return { text: "deprecated", variant: "caution" };
    if (p.decl.newIn) return { text: `${L.new} ${p.decl.newIn}`, variant: "success" };
    if (isInternal(p)) return { text: "internal", variant: "note" };
  };
  const linkItem = (p) => {
    const badge = badgeOf(p);
    return { label: p.decl.name, slug: p.slug, attrs: { "data-kind": p.decl.kind }, ...(badge && { badge }) };
  };
  const overview = (slug) => ({ label: L.overview, slug, attrs: { "data-overview": "" } });
  const group = (label, items) => ({ label, collapsed: config.collapsed, items });
  // Links of the plain groups, loaded by the sidebar on demand instead of being repeated in every page
  const sidebarLinks = {};
  const pagesGroup = (label, slug, pages, extra = []) => {
    if (!extra.length && pages.every((p) => p.slug.startsWith(`${slug}/`)))
      sidebarLinks[slug] = pages.map((p) => {
        const badge = badgeOf(p);
        return [p.decl.name, p.slug.slice(slug.length + 1), p.decl.kind, ...(badge ? [badge.text, badge.variant] : [])];
      });
    return group(label, [overview(slug), ...extra, ...pages.map(linkItem)]);
  };
  const changelogItem = (pkg) =>
    pkg.changelog
      ? [{ label: "Changelog", slug: `${config.packagesBasePath}/${pkg.folder}/changelog`, attrs: { "data-emoji": "📜" } }]
      : [];

  // Keyed, so that config.sidebarSections can move groups into a section of their own
  const apiGroups = sections.map((s) => ({
    key: s.top ?? s.folder,
    item: s.children
      ? group(
          s.label,
          s.children.map((c) => pagesGroup(c.label, `${config.basePath}/${c.folder}`, c.pages)),
        )
      : pagesGroup(s.label, `${config.basePath}/${s.folder}`, s.pages),
  }));
  const pkgGroups = pkgSections.map((s) => {
    const slug = `${config.packagesBasePath}/${s.pkg.folder}`;
    return {
      key: s.pkg.name,
      item: s.single
        ? pagesGroup(s.pkg.label, slug, s.children[0].pages, changelogItem(s.pkg))
        : group(s.pkg.label, [
            overview(slug),
            ...changelogItem(s.pkg),
            ...s.children.map((c) => pagesGroup(c.label, `${config.packagesBasePath}/${c.folder}`, c.pages)),
          ]),
    };
  });
  const take = (groups, keys = []) =>
    keys.flatMap((key) => {
      const i = groups.findIndex((g) => g.key === key);
      return i < 0 ? [] : groups.splice(i, 1).map((g) => g.item);
    });
  const extraSidebar = (config.sidebarSections ?? [])
    .map((sec) => ({ label: sec.label, items: [...take(apiGroups, sec.api), ...take(pkgGroups, sec.packages)] }))
    .filter((sec) => sec.items.length);

  return {
    files,
    sidebar: { label: L.apiReference, items: [overview(config.basePath), ...apiGroups.map((g) => g.item)] },
    extraSidebar,
    sidebarLinks,
    packagesSidebar: pkgGroups.length
      ? { label: L.packages, items: [overview(config.packagesBasePath), ...pkgGroups.map((g) => g.item)] }
      : null,
    stats,
    explorer,
  };
}

export { renderPage, renderIndexes };
