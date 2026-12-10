import fs from "node:fs";
import path from "node:path";

export const toList = (value) => [].concat(value ?? []).filter(Boolean);

/** The first path (resolved against `cwd`) that exists and is a file or a directory. */
export function findExisting(cwd, paths, type = "dir") {
  return (
    toList(paths)
      .map((p) => path.resolve(cwd, p))
      .find((abs) => fs.existsSync(abs) && (type === "dir" ? fs.statSync(abs).isDirectory() : fs.statSync(abs).isFile())) ?? null
  );
}

/** package.json in `dir` or its parent (src/, dist/ and typings/ sit next to it). */
export function readPackageJson(dir) {
  const file = findExisting(dir, ["package.json", "../package.json"], "file");
  try {
    return file ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  } catch {
    return {};
  }
}

export function writeIfChanged(file, content) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === content) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return true;
}

export const toJson = (data, pretty = true) => JSON.stringify(data, null, pretty ? 2 : undefined) + "\n";
