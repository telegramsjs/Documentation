import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const printer = ts.createPrinter({
  removeComments: true,
  newLine: ts.NewLineKind.LineFeed,
});

function collectFiles(rootDir, test) {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "node_modules" && !entry.name.startsWith(".")) walk(full);
      } else if (entry.isFile() && test(entry.name)) out.push(full);
    }
  };
  walk(rootDir);
  const files = out.map((abs) => ({ abs, rel: path.relative(rootDir, abs).split(path.sep).join("/") }));
  // `index.mts` / `index.d.mts` next to `index.ts` / `index.d.ts` is the same module for ESM: keep one.
  const rels = new Set(files.map((f) => f.rel));
  return files
    .filter((f) => !/\.(d\.)?[mc]ts$/.test(f.rel) || !rels.has(f.rel.replace(/\.(d\.)?[mc]ts$/, (_, d) => `.${d ?? ""}ts`)))
    .sort((a, b) => a.rel.localeCompare(b.rel));
}

const isDeclarationFile = (name) => /\.d\.(ts|mts|cts)$/.test(name);
const isSourceFile = (name) => /\.(ts|mts|cts)$/.test(name) && !isDeclarationFile(name) && !/\.(test|spec)\.[mc]?ts$/.test(name);

/**
 * For a package that ships TypeScript sources instead of .d.ts (e.g. a local checkout of
 * @telegram.ts/formatters), emit the declarations in memory with the compiler. JSDoc is kept;
 * `src` holds the original source so line numbers can point at it.
 */
function emitDeclarations(rootDir, sources) {
  const outDir = path.join(rootDir, "__tsdocs_dts__");
  const options = {
    declaration: true,
    emitDeclarationOnly: true,
    removeComments: false,
    stripInternal: true,
    skipLibCheck: true,
    noEmitOnError: false,
    strict: true,
    esModuleInterop: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    rootDir,
    outDir,
  };
  const emitted = new Map();
  const program = ts.createProgram(
    sources.map((f) => f.abs),
    options,
  );
  program.emit(undefined, (fileName, text) => emitted.set(path.normalize(fileName), text), undefined, true);
  return sources.flatMap(({ abs, rel }) => {
    const dtsRel = rel.replace(/\.([mc]?)ts$/, ".d.$1ts");
    const text = emitted.get(path.normalize(path.join(outDir, dtsRel)));
    return text == null ? [] : [{ abs, rel: dtsRel, srcRel: rel, text, src: fs.readFileSync(abs, "utf8") }];
  });
}

/** Line numbers of top-level declarations and their members in a source file: "Name" / "Name#member". */
function sourceLines(abs, text) {
  const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const lines = new Map();
  const lineOf = (node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
  const set = (key, node) => {
    if (!lines.has(key)) lines.set(key, lineOf(node));
  };
  const visit = (statements, prefix) => {
    for (const st of statements) {
      if (ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) set(prefix + d.name.text, st);
        continue;
      }
      if (!st.name || !ts.isIdentifier(st.name)) continue;
      const name = prefix + st.name.text;
      set(name, st);
      if (ts.isClassDeclaration(st) || ts.isInterfaceDeclaration(st)) {
        for (const m of st.members) if (m.name && !ts.isComputedPropertyName(m.name)) set(`${name}#${m.name.getText(sf)}`, m);
        for (const m of st.members) if (ts.isConstructorDeclaration(m)) set(`${name}#constructor`, m);
      } else if (ts.isModuleDeclaration(st) && st.body && ts.isModuleBlock(st.body)) visit(st.body.statements, name + ".");
    }
  };
  visit(sf.statements, "");
  return lines;
}

/** Point a parsed declaration (and its members) at the lines of the original source file. */
function mapLines(decl, lines) {
  const line = lines.get(decl.name);
  if (line) decl.line = line;
  for (const m of decl.members ?? []) {
    const ml = lines.get(`${decl.name}#${m.name}`);
    m.line = ml ?? decl.line;
    for (const s of m.signatures ?? []) s.line = m.line;
  }
  for (const s of decl.signatures ?? []) s.line = decl.line;
}

const hasModifier = (node, kind) => !!(ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((m) => m.kind === kind));

function normalizeType(text) {
  if (!text) return "";
  text = text.replace(/^\s*\|\s*/, "");
  const lines = text.replace(/\r/g, "").split("\n");
  if (lines.length === 1) return text.trim();
  const rest = lines.slice(1).filter((l) => l.trim());
  const indent = Math.min(...rest.map((l) => l.match(/^\s*/)[0].length), Infinity);
  return [lines[0].trimEnd(), ...rest.map((l) => l.slice(Number.isFinite(indent) ? indent : 0).trimEnd())]
    .filter((l) => l.trim())
    .join("\n")
    .trim();
}

function commentText(comment) {
  if (!comment) return "";
  return (ts.getTextOfJSDocComment(comment) ?? "").trim();
}

const KNOWN_TAGS = new Set(
  (
    "param arg argument returns return example deprecated see since default defaultValue remarks throws throw " +
    "template typeParam typeparam property prop type typedef callback link inheritDoc inheritdoc override internal " +
    "public private protected readonly abstract static virtual async function method memberof class constructor " +
    "extends augments implements event fires listens emits hidden ignore beta alpha experimental category group " +
    "module namespace enum const satisfies author version license todo note warning summary description returnsDoc"
  ).split(" "),
);

function readDoc(node) {
  const blocks = (node.jsDoc ?? []).filter(Boolean);
  if (!blocks.length) return null;
  const block = blocks[blocks.length - 1];
  const doc = { summary: commentText(block.comment), tags: [] };
  for (const tag of block.tags ?? []) {
    let name = tag.tagName.text;
    if (/^re?t[a-z]*rns?$/i.test(name) && name !== "returns") name = "returns";
    if (!KNOWN_TAGS.has(name)) {
      const glued = `@${name}${tag.comment ? " " + commentText(tag.comment) : ""}`;
      const prev = doc.tags[doc.tags.length - 1];
      if (prev) prev.text = `${prev.text} ${glued}`.trim();
      else doc.summary = `${doc.summary} ${glued}`.trim();
      continue;
    }
    const entry = { tag: name, text: commentText(tag.comment) };
    if (ts.isJSDocParameterTag(tag) || ts.isJSDocPropertyTag(tag)) {
      entry.name = tag.name.getText();
      if (tag.typeExpression) entry.type = tag.typeExpression.type.getText();
    }
    doc.tags.push(entry);
  }
  if (!doc.summary && !doc.tags.length) return null;
  return doc;
}

function memberName(node, sf) {
  if (!node.name) return "";
  const raw = node.name.getText(sf);
  if (ts.isStringLiteral(node.name) || ts.isNoSubstitutionTemplateLiteral(node.name)) return node.name.text;
  return raw;
}

function printNode(node, sf) {
  return normalizeType(printer.printNode(ts.EmitHint.Unspecified, node, sf));
}

/** Names of the properties written right inside a type: `{ polling?: { limit?: number } }` → polling, limit. */
function inlineFields(typeNode, sf) {
  const names = [];
  const visit = (node) => {
    if (ts.isPropertySignature(node)) names.push(memberName(node, sf));
    ts.forEachChild(node, visit);
  };
  if (typeNode) visit(typeNode);
  return names;
}

function typeParamsText(node, sf) {
  if (!node.typeParameters?.length) return "";
  return "<" + node.typeParameters.map((p) => printNode(p, sf)).join(", ") + ">";
}

function parseSignature(node, sf) {
  const doc = readDoc(node);
  const paramDocs = new Map();
  for (const t of doc?.tags ?? []) if (t.tag === "param" && t.name) paramDocs.set(t.name, t.text);
  const params = (node.parameters ?? []).map((p) => {
    const name = p.name.getText(sf);
    const nested = [...paramDocs.entries()].filter(([k]) => k.startsWith(name + ".")).map(([k, v]) => ({ name: k, doc: v }));
    return {
      name,
      type: p.type ? normalizeType(p.type.getText(sf)) : "any",
      fields: inlineFields(p.type, sf),
      optional: !!p.questionToken || !!p.initializer,
      rest: !!p.dotDotDotToken,
      doc: paramDocs.get(name) ?? "",
      nested,
    };
  });
  const returnsTag = doc?.tags.find((t) => t.tag === "returns" || t.tag === "return");
  return {
    text: printNode(node, sf),
    typeParams: typeParamsText(node, sf),
    params,
    returns: node.type ? normalizeType(node.type.getText(sf)) : "",
    returnsDoc: returnsTag?.text ?? "",
    doc,
    line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
  };
}

function parseMembers(members, sf) {
  const result = [];
  const byKey = new Map();
  const push = (key, m) => {
    if (byKey.has(key)) {
      const prev = byKey.get(key);
      prev.signatures.push(...m.signatures);
      if (!prev.doc && m.doc) prev.doc = m.doc;
      if (m.kind === "accessor" && m.hasSetter) prev.readonly = false;
      return;
    }
    byKey.set(key, m);
    result.push(m);
  };

  for (const node of members) {
    if (hasModifier(node, ts.SyntaxKind.PrivateKeyword)) continue;
    if (node.name && ts.isPrivateIdentifier(node.name)) continue;
    const isStatic = hasModifier(node, ts.SyntaxKind.StaticKeyword);
    const base = {
      static: isStatic,
      protected: hasModifier(node, ts.SyntaxKind.ProtectedKeyword),
      abstract: hasModifier(node, ts.SyntaxKind.AbstractKeyword),
      readonly: hasModifier(node, ts.SyntaxKind.ReadonlyKeyword),
      line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
    };
    const name = memberName(node, sf);

    if (ts.isPropertyDeclaration(node) || ts.isPropertySignature(node)) {
      push(`p:${isStatic}:${name}`, {
        ...base,
        kind: "property",
        name,
        optional: !!node.questionToken,
        type: node.type ? normalizeType(node.type.getText(sf)) : "any",
        fields: inlineFields(node.type, sf),
        text: printNode(node, sf),
        doc: readDoc(node),
        signatures: [],
      });
    } else if (ts.isMethodDeclaration(node) || ts.isMethodSignature(node)) {
      const sig = parseSignature(node, sf);
      push(`m:${isStatic}:${name}`, {
        ...base,
        kind: "method",
        name,
        optional: !!node.questionToken,
        doc: sig.doc,
        signatures: [sig],
      });
    } else if (ts.isConstructorDeclaration(node) || ts.isConstructSignatureDeclaration(node)) {
      const sig = parseSignature(node, sf);
      push("ctor", { ...base, kind: "constructor", name: "constructor", doc: sig.doc, signatures: [sig] });
    } else if (ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
      const isGet = ts.isGetAccessorDeclaration(node);
      const type = isGet
        ? node.type
          ? normalizeType(node.type.getText(sf))
          : "any"
        : node.parameters[0]?.type
          ? normalizeType(node.parameters[0].type.getText(sf))
          : "any";
      push(`a:${isStatic}:${name}`, {
        ...base,
        kind: "accessor",
        name,
        type,
        readonly: isGet,
        hasSetter: !isGet,
        text: printNode(node, sf),
        doc: readDoc(node),
        signatures: [],
      });
    } else if (ts.isCallSignatureDeclaration(node)) {
      const sig = parseSignature(node, sf);
      push(`call:${result.length}`, { ...base, kind: "call", name: "(call)", doc: sig.doc, signatures: [sig] });
    } else if (ts.isIndexSignatureDeclaration(node)) {
      const text = printNode(node, sf);
      push(`index:${text}`, {
        ...base,
        kind: "index",
        name: "[" + node.parameters.map((p) => p.getText(sf)).join(", ") + "]",
        type: node.type ? normalizeType(node.type.getText(sf)) : "any",
        text,
        doc: readDoc(node),
        signatures: [],
      });
    }
  }
  return result;
}

function heritage(node, sf) {
  const h = { extends: [], implements: [] };
  for (const clause of node.heritageClauses ?? []) {
    const list = clause.types.map((t) => normalizeType(t.getText(sf)));
    if (clause.token === ts.SyntaxKind.ExtendsKeyword) h.extends.push(...list);
    else h.implements.push(...list);
  }
  return h;
}

function unwrapTypeLiteral(typeNode) {
  let t = typeNode;
  while (t && (ts.isParenthesizedTypeNode(t) || ts.isTypeOperatorNode(t))) t = t.type;
  return t && ts.isTypeLiteralNode(t) ? t : null;
}

function collectImports(sf) {
  const map = {};
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause) continue;
    const from = st.moduleSpecifier.text;
    const clause = st.importClause;
    if (clause.name) map[clause.name.text] = { from, name: "default" };
    const nb = clause.namedBindings;
    if (nb && ts.isNamedImports(nb)) {
      for (const el of nb.elements) map[el.name.text] = { from, name: (el.propertyName ?? el.name).text };
    } else if (nb && ts.isNamespaceImport(nb)) {
      map[nb.name.text] = { from, name: "*" };
    }
  }
  return map;
}

function parseFile(abs, rel, text = fs.readFileSync(abs, "utf8")) {
  const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const declarations = [];
  parseStatements(sf.statements, "");
  // `declare function bold(…); export { bold };` — exported by a separate export list.
  const exportedNames = new Set();
  for (const st of sf.statements) {
    if (ts.isExportDeclaration(st) && !st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause)) {
      for (const el of st.exportClause.elements) exportedNames.add((el.propertyName ?? el.name).text);
    }
  }
  for (const d of declarations) if (!d.namespace && exportedNames.has(d.name)) d.exported = true;
  return { file: rel, imports: collectImports(sf), declarations };

  function parseStatements(statements, prefix) {
    const common = (node, kind, name) => ({
      kind,
      name: prefix + name,
      namespace: prefix ? prefix.slice(0, -1) : undefined,
      file: rel,
      line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
      exported: hasModifier(node, ts.SyntaxKind.ExportKeyword),
      abstract: hasModifier(node, ts.SyntaxKind.AbstractKeyword),
      doc: readDoc(node),
      typeParams: typeParamsText(node, sf),
    });

    for (const st of statements) {
      if (ts.isClassDeclaration(st) && st.name) {
        const ctorless = ts.factory.updateClassDeclaration(st, st.modifiers, st.name, st.typeParameters, st.heritageClauses, []);
        declarations.push({
          ...common(st, "class", st.name.text),
          heritage: heritage(st, sf),
          header: printNode(ctorless, sf).replace(/\s*\{\s*\}\s*$/, ""),
          members: parseMembers(st.members, sf),
        });
      } else if (ts.isInterfaceDeclaration(st)) {
        const empty = ts.factory.updateInterfaceDeclaration(st, st.modifiers, st.name, st.typeParameters, st.heritageClauses, []);
        declarations.push({
          ...common(st, "interface", st.name.text),
          heritage: heritage(st, sf),
          header: printNode(empty, sf).replace(/\s*\{\s*\}\s*$/, ""),
          members: parseMembers(st.members, sf),
        });
      } else if (ts.isTypeAliasDeclaration(st)) {
        const lit = unwrapTypeLiteral(st.type);
        declarations.push({
          ...common(st, "type", st.name.text),
          type: normalizeType(st.type.getText(sf)),
          text: printNode(st, sf),
          members: lit ? parseMembers(lit.members, sf) : [],
        });
      } else if (ts.isEnumDeclaration(st)) {
        declarations.push({
          ...common(st, "enum", st.name.text),
          text: printNode(st, sf),
          members: st.members.map((m) => ({
            kind: "enumMember",
            name: memberName(m, sf),
            value: m.initializer ? m.initializer.getText(sf) : "",
            doc: readDoc(m),
            line: sf.getLineAndCharacterOfPosition(m.getStart(sf)).line + 1,
            signatures: [],
          })),
        });
      } else if (ts.isFunctionDeclaration(st) && st.name) {
        const sig = parseSignature(st, sf);
        const prev = declarations.find((d) => d.kind === "function" && d.name === prefix + st.name.text);
        if (prev) {
          prev.signatures.push(sig);
          if (!prev.doc && sig.doc) prev.doc = sig.doc;
        } else {
          declarations.push({ ...common(st, "function", st.name.text), signatures: [sig] });
        }
      } else if (ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations) {
          if (!ts.isIdentifier(d.name)) continue;
          const lit = unwrapTypeLiteral(d.type);
          const isConst = (st.declarationList.flags & ts.NodeFlags.Const) !== 0;
          declarations.push({
            ...common(st, "variable", d.name.text),
            constant: isConst,
            type: d.type ? normalizeType(d.type.getText(sf)) : "any",
            text: normalizeType(`declare ${isConst ? "const" : "let"} ${printNode(d, sf)};`),
            members: lit ? parseMembers(lit.members, sf) : [],
          });
        }
      } else if (ts.isModuleDeclaration(st) && st.name && ts.isIdentifier(st.name)) {
        const ns = { ...common(st, "namespace", st.name.text), children: [], members: [] };
        declarations.push(ns);
        const before = declarations.length;
        if (st.body && ts.isModuleBlock(st.body)) parseStatements(st.body.statements, ns.name + ".");
        ns.children = declarations
          .slice(before)
          .filter((d) => d.namespace === ns.name)
          .map((d) => ({ kind: d.kind, name: d.name }));
      }
    }
  }
}

function mergeDeclarations(decls) {
  const out = [];
  const seen = new Map();
  for (const d of decls) {
    const key = `${d.file}::${d.name}`;
    const prev = seen.get(key);
    const mergeable =
      prev &&
      ((prev.kind === "class" && d.kind === "interface") || (prev.kind === "interface" && (d.kind === "interface" || d.kind === "class")));
    if (mergeable) {
      if (d.kind === "class") {
        Object.assign(prev, { ...d, members: [...d.members, ...prev.members], doc: d.doc ?? prev.doc });
      } else {
        prev.members.push(...d.members);
        prev.heritage.extends.push(...d.heritage.extends.filter((e) => !prev.heritage.extends.includes(e)));
        if (!prev.doc) prev.doc = d.doc;
      }
      continue;
    }
    if (!prev) seen.set(key, d);
    out.push(d);
  }
  return out;
}

function parseProject(rootDir) {
  let files = collectFiles(rootDir, isDeclarationFile).map(({ abs, rel }) => parseFile(abs, rel));
  if (!files.length) {
    // No .d.ts: a package checked out as TypeScript sources.
    files = emitDeclarations(rootDir, collectFiles(rootDir, isSourceFile)).map(({ abs, rel, srcRel, text, src }) => {
      const parsed = parseFile(abs, rel, text);
      const lines = sourceLines(abs, src);
      for (const d of parsed.declarations) {
        d.srcFile = srcRel;
        mapLines(d, lines);
      }
      return parsed;
    });
  }
  const declarations = mergeDeclarations(files.flatMap((f) => f.declarations));
  const imports = Object.fromEntries(files.map((f) => [f.file, f.imports]));
  return { files: files.map((f) => f.file), imports, declarations };
}

export { parseProject };
