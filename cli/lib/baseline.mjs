import fs from "node:fs";
import path from "node:path";
import { parseProject } from "./parser.mjs";
import { readPackageJson } from "./files.mjs";

/** Key of a function's own parameters, next to the names of members */
const OWN = "()";

/** With the file: the class `Audio` and the Bot API type `Audio` are different declarations */
const declKey = (d) => `${d.file}#${d.name}`;
const fieldKey = (name, field) => `${name}.${field}`;
const paramsOf = (item) => (item.signatures ?? []).flatMap((s) => s.params);
const paramCount = (item) => Math.max(0, ...(item.signatures ?? []).map((s) => s.params.length));
const isDeprecated = (item) => item.doc?.tags.some((t) => t.tag === "deprecated") ?? false;

/**
 * Everything a typings folder declares: { "index.d.ts#Chat": { fetchAdmins: 2, id: 0, … } }, the number is the count of parameters.
 * Properties of inline types are listed too: { "index.d.ts#Message": { pin: 1, "pin.disableNotification": 0 } }.
 */
function createBaseline(dir) {
  const api = {};
  for (const d of parseProject(dir).declarations) {
    const known = (api[declKey(d)] ??= {});
    const add = (name, item) => {
      known[name] = paramCount(item);
      for (const { fields = [] } of [item, ...paramsOf(item)]) for (const field of fields) known[fieldKey(name, field)] = 0;
    };
    if (d.signatures) add(OWN, d);
    for (const m of d.members ?? []) add(m.name, m);
  }
  return { version: readPackageJson(dir).version, api };
}

/** One declaration per line: small, and readable in a git diff */
function stringifyBaseline({ version, api }) {
  const rows = Object.entries(api).map(([name, members]) => `    ${JSON.stringify(name)}: ${JSON.stringify(members)}`);
  return `{\n  "version": ${JSON.stringify(version)},\n  "api": {\n${rows.join(",\n")}\n  }\n}\n`;
}

/**
 * Compares the declarations with the baseline of the previous version. What is missing there gets `newIn`
 * (declarations, members, parameters) or is listed in `newFields` (properties of inline types).
 */
function markNew(declarations, config) {
  if (!config.newIn) return;
  const { version, baseline } = config.newIn;
  const { api } = JSON.parse(fs.readFileSync(path.resolve(config.cwd, baseline), "utf8"));

  const markFields = (target, known, name) => {
    const names = (target.fields ?? []).filter((field) => !Object.hasOwn(known, fieldKey(name, field)));
    if (names.length) target.newFields = { version, names };
  };
  const markInside = (item, known, name) => {
    markFields(item, known, name);
    for (const s of item.signatures ?? []) {
      s.params.forEach((p, i) => {
        // Compared by position: a renamed parameter is not a new one
        if (i >= known[name]) p.newIn = version;
        else markFields(p, known, name);
      });
    }
  };

  for (const d of declarations) {
    if (!Object.hasOwn(api, declKey(d))) {
      d.newIn = version;
      continue;
    }
    const known = api[declKey(d)];
    if (d.signatures) markInside(d, known, OWN);
    for (const m of d.members ?? []) {
      if (Object.hasOwn(known, m.name)) markInside(m, known, m.name);
      else if (!isDeprecated(m)) m.newIn = version;
    }
  }
}

export { createBaseline, stringifyBaseline, markNew };
