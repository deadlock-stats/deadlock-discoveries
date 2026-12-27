import assert from "node:assert/strict";
import { test } from "node:test";
import { toJson } from "../tools/lib/layout.mjs";

test("a short entry stays on one line, a long one gets a line for each part", () => {
  const long = "x".repeat(3000);
  const table = { short: { a: [1, 2] }, long: { a: long, b: [long, long], c: 1 } };
  const text = toJson(table);
  assert.deepEqual(JSON.parse(text), table);
  assert.equal(text.replaceAll(long, "…"), '{\n"short": {"a":[1,2]},\n"long": {\n  "a": "…",\n  "b": [\n    "…",\n    "…"\n  ],\n  "c": 1\n}\n}\n');
});
