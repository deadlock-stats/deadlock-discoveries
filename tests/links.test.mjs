import assert from "node:assert/strict";
import { test } from "node:test";

import { closure, filesOf, namedFiles, references, reversed, unreferenced } from "../tools/lib/links.mjs";

test("reads the list of references", () => {
  const text = "[1/2] a.vpcf_c\n--- Resource External Refs: ---\n\tId:               Resource Name:   \n\tD6F3187A16F05D58  materials/a b.vtex      \n\t58E6C6FB26BF1703  graph/hero.vnmgraph+lash.vnmgraph\n\tD6F3187A16F05D58  materials/a b.vtex\n\n--- Resource Blocks: Count 3 ---\n\t-- Block: RERL  Size: 71\n";
  assert.deepEqual(references(text), ["materials/a b.vtex", "graph/hero.vnmgraph+lash.vnmgraph"]);
});

test("finds files in the spelling of the interface", () => {
  assert.deepEqual([...namedFiles('src="file://{images}/hud/a.svg" b="file://{resources}/layout/x.xml"')], ["panorama/images/hud/a.svg", "panorama/images/hud/a.vsvg", "panorama/layout/x.xml", "panorama/layout/x.vxml"]);
  assert.deepEqual([...namedFiles("{images}/heroes/kelvin.psd")], ["panorama/images/heroes/kelvin.psd", "panorama/images/heroes/kelvin_psd.vtex"]);
  assert.deepEqual([...namedFiles("models/a.vmdl_c")], ["models/a.vmdl"]);
});

test("turns links around and follows them", () => {
  const uses = { "b.vmdl": ["m.vmat"], "a.vmdl": ["m.vmat"], "m.vmat": ["t.vtex", "m.vmat"] };
  assert.deepEqual(reversed(uses)["m.vmat"], ["a.vmdl", "b.vmdl", "m.vmat"]);
  assert.deepEqual([...closure(["a.vmdl"], uses)], ["a.vmdl", "m.vmat", "t.vtex"]);
  assert.deepEqual(unreferenced(["a.vmdl", "m.vmat"], new Set(["m.vmat"])), { vmdl: ["a.vmdl"] });
});

test("separates what only one owner uses", () => {
  assert.deepEqual(filesOf({ x: ["a.vmdl", "s.vtex"], y: ["s.vtex"] }), { x: { own: { vmdl: ["a.vmdl"] }, shared: { vtex: ["s.vtex"] } }, y: { own: {}, shared: { vtex: ["s.vtex"] } } });
});
