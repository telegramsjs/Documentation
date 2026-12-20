import fs from "node:fs";
import path from "node:path";

const toList = (value) => [].concat(value ?? []).filter(Boolean);

/** The first path (resolved against `cwd`) that exists and is a file or a directory. */
function findExisting(cwd, paths, type = "dir") {
  return (
    toList(paths)
      .map((p) => path.resolve(cwd, p))
      .find((abs) => fs.existsSync(abs) && (type === "dir" ? fs.statSync(abs).isDirectory() : fs.statSync(abs).isFile())) ?? null
  );
}

/** package.json in `dir` or its parent (src/, dist/ and typings/ sit next to it). */
function readPackageJson(dir) {
  const file = findExisting(dir, ["package.json", "../package.json"], "file");
  try {
    return file ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  } catch {
    return {};
  }
}

function writeIfChanged(file, content) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === content) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return true;
}

/** Cuts `text` to `max` characters, ending with "…". */
const clip = (text, max) => (text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text);

const yamlStr = (s) => JSON.stringify(String(s));

const toJson = (data, pretty = true) => JSON.stringify(data, null, pretty ? 2 : undefined) + "\n";

export { toList, findExisting, readPackageJson, writeIfChanged, clip, yamlStr, toJson };
