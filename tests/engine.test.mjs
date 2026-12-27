import assert from "node:assert/strict";
import { test } from "node:test";

import { fileCoverage, newTypes, tableCoverage } from "../tools/lib/coverage.mjs";
import { engineSettings, iconSize, panelFacts, styleFacts, tidy } from "../tools/lib/engine.mjs";
import { parseVdf } from "../tools/lib/settings.mjs";

test("a key that comes several times keeps every value", () => {
  assert.deepEqual(parseVdf('"pad" { "group" { "id" "1" } "group" { "id" "2" } "group" { "id" "3" } }').pad.group, [{ id: "1" }, { id: "2" }, { id: "3" }]);
});

test("the folders to load from never get into the engine settings", () => {
  const text = '"GameInfo"\n{\n\tgame "citadel"\n\tFileSystem { SearchPaths { Game citadel/addons } }\n\tConVars { "rate" "1" }\n}';
  assert.deepEqual(engineSettings(text), { game: "citadel", ConVars: { rate: "1" } });
});

test("editor notes, empty values and colour tables are dropped, zero and false are not", () => {
  assert.deepEqual(tidy({ m_vPosition: [1, 2], m_lut: [1], a: "", b: null, c: {}, d: 0, e: false, f: [{ editor_pos: 1, g: 1 }] }), { d: 0, e: false, f: [{ g: 1 }] });
});

test("a screen gives its parts and names, a style sheet its colours and animations", () => {
  const xml = '<root><styles><include src="s2r://panorama/styles/a.vcss" /></styles><Panel id="bar"><Label text="#Health" /><Label text="{i:shield}" /></Panel></root>';
  assert.deepEqual(panelFacts(xml), { elements: { Panel: 1, Label: 2 }, ids: ["bar"], texts: ["#Health"], values: ["i:shield"], includes: ["panorama/styles/a.vcss"] });
  assert.deepEqual(styleFacts("@define hot: #ff0000;\n.a { color: rgba(1, 2, 3, 0.5); font-size: 12px; }\n@keyframes 'Pulse' { }"), {
    defines: { hot: "#ff0000" },
    colors: ["#ff0000", "rgba(1, 2, 3, 0.5)"],
    font_sizes: ["12px"],
    animations: ["Pulse"],
  });
  assert.deepEqual(iconSize('<svg width="1" height="2" viewBox="0 0 128 64">'), [128, 64]);
});

test("a file type nobody has looked at is reported", () => {
  const coverage = fileCoverage(["a/x.vmat_c", "a/secret.vmat_c", "b/y.vnew_c"], (path) => path.includes("secret"));
  assert.deepEqual([coverage.vmat.files, coverage.vmat.released], [2, 1]);
  assert.deepEqual(newTypes(coverage), ["vnew"]);
});

test("table coverage names the fields that did not come over, but not those of unreleased entries", () => {
  const source = { a: { m_x: 1, m_draft: 2 }, hidden: { m_secret: 1 } };
  assert.deepEqual(tableCoverage(source, { a: { m_x: 1 } }), { entries: 2, released: 1, fields: 2, fields_in_data: 1, fields_not_in_data: ["m_draft"] });
});
