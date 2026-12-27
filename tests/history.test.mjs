import assert from "node:assert/strict";
import { test } from "node:test";

import { byUpdate, changedFields, entryTexts, flat, follower, HIDDEN } from "../tools/lib/history.mjs";

const table = (entries) => `<!-- kv3 -->\n{\n\tgeneric_data_type = "X"\n${Object.entries(entries).map(([key, body]) => `\t${key} = \n\t{\n${body.map((line) => `\t\t${line}`).join("\n")}\n\t}`).join("\n")}\n}\n`;

test("splits a table into the text of its entries", () => {
  const found = entryTexts(table({ a: ["x = 1", "y = ", "[", "\t1,", "]"], b: ["x = 2"] }));
  assert.deepEqual([...found.keys()], ["generic_data_type", "a", "b"]);
  assert.match(found.get("a"), /\t1,\n\t\t\]\n\t\}$/);
});

test("compares lists by the name of their items when they have one", () => {
  assert.deepEqual(flat({ ups: [{ m_strPropertyName: "Damage", m_strBonus: "5" }], more: [{ v: 1 }, { v: 0.30000001192 }], tags: ["a", "b"] }), {
    "ups.Damage.m_strPropertyName": "Damage",
    "ups.Damage.m_strBonus": "5",
    "more.0.v": 1,
    "more.1.v": 0.3,
    tags: ["a", "b"],
  });
});

test("follows values, new fields, gone fields and gone entries", () => {
  const history = follower();
  history.add({ client: 1, date: "2024-08-10", text: table({ a: ["x = 1", "y = 1"], b: ["x = 1"] }) });
  history.add({ client: 2, date: "2024-08-11", text: table({ a: ["x = 1.000000", "z = 3"], b: ["x = 1"] }) });
  history.add({ client: 2, date: "2024-08-11", text: table({ a: ["x = 5", "z = 3"], c: ["x = 1"] }) });
  history.add({ client: 3, date: "2024-08-12", text: table({ a: ["x = 1", "z = 3"], c: ["x = 1"] }) });
  assert.deepEqual(history.entries.a, { since: 1, fields: { x: [[1, 1], [2, 5], [3, 1]], y: [[1, 1], [2, null]], z: [[2, 3]] } });
  assert.equal(history.entries.b.until, 2);
  assert.equal(history.entries.c.since, 2);
});

test("a number that was text before is no change", () => {
  const history = follower();
  for (const [client, x] of [[1, '"20"'], [2, "20"], [3, "21.5"]]) history.add({ client, date: "2024-08-10", text: table({ a: [`x = ${x}`] }) });
  assert.deepEqual(history.entries.a.fields, { x: [[1, "20"], [3, 21.5]] });
});

test("a build that takes a change of the same version back leaves nothing behind", () => {
  const history = follower();
  for (const [client, x] of [[1, 1], [2, 5], [2, 1]]) history.add({ client, date: "2024-08-10", text: table({ a: [`x = ${x}`] }) });
  assert.deepEqual(history.entries.a.fields, { x: [[1, 1]] });
});

test("lists released entries with what changed, without naming what is not released", () => {
  const entries = {
    a: { since: 1, fields: { x: [[1, 1]], gun: [[1, "secret_gun"], [2, "gun"]], "secret.y": [[1, 1], [2, 2]], list: [[1, ["secret"]], [2, null]], "m_mapWIPAbilities.q": [[1, 1], [2, 2]] } },
    b: { since: 2, fields: { x: [[2, 1]] } },
    secret: { since: 1, fields: { x: [[1, 1], [2, 2]] } },
    old: { since: 1, until: 2, fields: {} },
  };
  const found = changedFields(entries, ["a", "b", "old", "none"], (text) => text.startsWith("secret"));
  assert.deepEqual(found, { a: { since: 1, fields: { gun: [[1, HIDDEN], [2, "gun"]] } }, b: { since: 2 } });
  assert.deepEqual(byUpdate({ items: found }, { 1: "2024-08-10", 2: "2024-08-11" }), { 2: { date: "2024-08-11", items: { changed: { a: 1 }, added: ["b"] } } });
});
