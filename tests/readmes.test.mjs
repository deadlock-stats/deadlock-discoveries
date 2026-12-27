import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "data");
const folders = readdirSync(DATA, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
const read = (...path) => readFileSync(join(ROOT, ...path), "utf8");

// The maps have the same files in a folder each, which their README names once as `*/entities.json`.
const filesIn = (folder) => readdirSync(join(DATA, folder), { recursive: true }).filter((file) => file.endsWith(".json")).map((file) => file.replace(/^.*[\\/]/, "*/"));

test("every folder's README lists exactly the files it has", () => {
  for (const folder of folders) {
    const cells = [...read("data", folder, "README.md").matchAll(/^\| (`[^|]*`) \|/gm)].map(([, cell]) => cell);
    const listed = cells.flatMap((cell) => [...cell.matchAll(/`([^`]+\.json)`/g)].map(([, file]) => file));
    assert.deepEqual(listed.sort(), [...new Set(filesIn(folder))].sort(), folder);
  }
});

test("links between the README files lead somewhere, and the main one has every folder", () => {
  for (const file of ["README.md", "data/README.md", ...folders.map((folder) => `data/${folder}/README.md`)]) {
    for (const [, target] of read(file).matchAll(/\]\(([^)#:]+)(?:#[^)]*)?\)/g)) assert.ok(existsSync(join(ROOT, dirname(file), target)), `${file}: ${target}`);
  }
  for (const folder of folders) assert.ok(read("README.md").includes(`](data/${folder}/README.md)`), folder);
});
