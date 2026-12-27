import assert from "node:assert/strict";
import { test } from "node:test";

import { navGraph, navMesh, navSettings } from "../tools/lib/nav.mjs";

const int = (value) => Buffer.from(Uint32Array.of(value).buffer);
const point = (...values) => Buffer.from(Float32Array.from(values).buffer);
const block = Buffer.concat([Buffer.from("0533564b", "hex"), Buffer.alloc(20), Buffer.from("00ddeeff", "hex")]);

function file(version) {
  const area = (id, shape, edges) =>
    Buffer.concat([int(id), Buffer.alloc(8), Buffer.from([1]), int(shape), int(0), ...edges.flatMap((to) => (to ? [int(1), int(to), int(0)] : [int(0)])), Buffer.alloc(5), int(0), int(0)]);
  const shape = (...corners) => Buffer.concat([Buffer.from([corners.length]), ...corners.map(int), int(0xffffffff)]);
  return Buffer.concat([
    int(0xfeedface), int(version), int(0), int(1),
    ...(version >= 36 ? [block] : []),
    int(4), point(0, 0, 0), point(10, 0, 0), point(10, 10, 0.26), point(0, 10, 0),
    int(2), shape(0, 1, 2), shape(0, 2, 3),
    ...(version >= 36 ? [Buffer.alloc(14), block] : [Buffer.alloc(8)]),
    int(2), area(7, 0, [0, 0, 9]), area(9, 1, [7, 0, 0]),
  ]);
}

test("both known versions of the mesh give the same corners, areas and connections", () => {
  for (const version of [35, 36]) {
    const { corners, areas } = navMesh(file(version));
    assert.deepEqual(corners[2], [10, 10, 0.3]);
    assert.deepEqual(areas, { 7: { hull: 1, corners: [0, 1, 2], edges: [[], [], [9]] }, 9: { hull: 1, corners: [0, 2, 3], edges: [[7], [], []] } });
  }
});

test("an unknown version stops the refresh instead of giving wrong areas", () => {
  assert.throws(() => navMesh(file(37)), /version 37/);
});

test("settings are grouped by hull and graph nodes named by hull and number", () => {
  assert.deepEqual(navSettings("Tile Size: 128\r\nHull Preset Name: \r\nHull 0 Enabled: True\r\nHull 0 Max Climb: 17.5\r\n"), {
    tile_size: 128,
    hulls: { 0: { enabled: true, max_climb: 17.5 } },
  });
  const text = 'x\n<!-- kv3 -->\n{ hulls = [ { hull_index = 2 nodes = [ { i = 5 center = [ 1.04, 2.0, 3.0 ] nav_ids = [ 7 ] connections = [ { cost = 9.99 node_index = 6 nav_id = 9 }, ] flow_map = [ 1 ] }, ] }, ] }';
  assert.deepEqual(navGraph(text), { "2/5": { center: [1, 2, 3], areas: [7], connections: [{ node: 6, area: 9, cost: 10 }], flow_map: [1] } });
});
