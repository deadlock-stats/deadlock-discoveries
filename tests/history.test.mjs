import assert from "node:assert/strict";
import { test } from "node:test";

import { parseKv3 } from "../tools/lib/parse.mjs";
import { byUpdate, changedFields, entryTexts, fileFollower, fileHistory, flat, follower, HIDDEN, settingEntries } from "../tools/lib/history.mjs";

const source = { entries: (_, text) => entryTexts(text), read: (block) => parseKv3(`{ value = ${block}\n}`).value };
const table = (entries) => `<!-- kv3 -->\n{\n\tgeneric_data_type = "X"\n${Object.entries(entries).map(([key, body]) => `\t${key} = \n\t{\n${body.map((line) => `\t\t${line}`).join("\n")}\n\t}`).join("\n")}\n}\n`;

test("splits a table into the text of its entries", () => {
  const found = entryTexts(table({ a: ["x = 1", "y = ", "[", "\t1,", "]"], b: ["x = 2"] }));
  assert.deepEqual([...found.keys()], ["generic_data_type", "a", "b"]);
  assert.match(found.get("a"), /\t1,\n\t\t\]\n\t\}$/);
});

test("an apostrophe in a name reads the same with and without its backslash", () => {
  assert.deepEqual([...entryTexts('{\n\t"You\\\'re Welcome" = \n\t{\n\t}\n}\n').keys()], ["You're Welcome"]);
});

test("whole numbers stay exact, and the largest float is one value however it was printed", () => {
  assert.deepEqual(flat({ id: 2598089373, a: 3.40282346638529e38, b: 3.4028234663852886e38 }), { id: 2598089373, a: 3.40282e38, b: 3.40282e38 });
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
  const history = follower(source);
  history.add({ client: 1, date: "2024-08-10", files: [{ path: "x.vdata", text: table({ a: ["x = 1", "y = 1"], b: ["x = 1"] }) }] });
  history.add({ client: 2, date: "2024-08-11", files: [{ path: "x.vdata", text: table({ a: ["x = 1.000000", "z = 3"], b: ["x = 1"] }) }] });
  history.add({ client: 2, date: "2024-08-11", files: [{ path: "x.vdata", text: table({ a: ["x = 5", "z = 3"], c: ["x = 1"] }) }] });
  history.add({ client: 3, date: "2024-08-12", files: [{ path: "x.vdata", text: table({ a: ["x = 1", "z = 3"], c: ["x = 1"] }) }] });
  assert.deepEqual(history.entries.a, { since: 1, fields: { x: [[1, 1], [2, 5], [3, 1]], y: [[1, 1], [2, null]], z: [[2, 3]] } });
  assert.equal(history.entries.b.until, 2);
  assert.equal(history.entries.c.since, 2);
});

test("a number that was text before is no change", () => {
  const history = follower(source);
  for (const [client, x] of [[1, '"20"'], [2, "20"], [3, "21.5"]]) history.add({ client, date: "2024-08-10", files: [{ path: "x.vdata", text: table({ a: [`x = ${x}`] }) }] });
  assert.deepEqual(history.entries.a.fields, { x: [[1, "20"], [3, 21.5]] });
});

test("a build that takes a change of the same version back leaves nothing behind", () => {
  const history = follower(source);
  for (const [client, x] of [[1, 1], [2, 5], [2, 1]]) history.add({ client, date: "2024-08-10", files: [{ path: "x.vdata", text: table({ a: [`x = ${x}`] }) }] });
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
  assert.deepEqual(found, { a: { since: 1, fields: { gun: [[1, HIDDEN], [2, "gun"]] } }, b: { since: 2 }, old: { since: 1, until: 2 } });
  assert.deepEqual(byUpdate({ items: found }, { files: {}, removed: {} }, { 1: "2024-08-10", 2: "2024-08-11" }), { 2: { date: "2024-08-11", items: { changed: { a: 1 }, added: ["b"], removed: ["old"] } } });
});

test("an entry that moves to another file stays, and a file with a typo keeps the version before", () => {
  const history = follower({ entries: (_, text) => new Map(Object.entries(JSON.parse(text)).map(([key, value]) => [key, JSON.stringify(value)])) });
  const add = (client, files) => history.add({ client, date: "2024-08-10", files: Object.entries(files).map(([path, text]) => ({ path, text })) });
  add(1, { a: '{"shot":{"volume":1},"step":{"volume":1}}' });
  add(2, { a: '{"step":{"volume":1}}', b: '{"shot":{"volume":2}}' });
  add(3, { a: "{ typo" });
  add(4, { b: undefined });
  assert.deepEqual(history.entries, { shot: { since: 1, until: 4, fields: { volume: [[1, 1], [2, 2]] } }, step: { since: 1, fields: { volume: [[1, 1]] } } });
  assert.match(history.unread[0], /^a at 3: /);
});

test("settings are listed by section, whatever is around them", () => {
  assert.deepEqual(settingEntries("scripts/regions.txt", '"regions" { "EU" { "code" "1" } }'), { EU: { code: "1" } });
  assert.deepEqual(settingEntries("scripts/x.txt", '"a" { "x" "1" } "b" { "x" "2" }'), { a: { x: "1" }, b: { x: "2" } });
});

test("follows files by checksum, and does not name the folder of something dropped", () => {
  const list = fileFollower();
  list.add({ client: 1, date: "2024-08-10", added: ["a/x.vmdl_c CRC:01 size:1", "a/y.vmdl_c CRC:01 size:1", "secret/z.vmdl_c CRC:01 size:1", "a/w.vmdl_c CRC:01 size:1"], removed: [] });
  list.add({ client: 2, date: "2024-08-11", added: ["a/x.vmdl_c CRC:02 size:1"], removed: ["a/x.vmdl_c CRC:01 size:1", "a/y.vmdl_c CRC:01 size:1", "secret/z.vmdl_c CRC:01 size:1"] });
  const found = fileHistory(list.files, () => true);
  assert.deepEqual(found, { files: { "a/x.vmdl": [1, 2], "a/w.vmdl": [1] }, removed: { "a/y.vmdl": [1, 2] } });
  assert.deepEqual(byUpdate({}, found, list.dates), { 2: { date: "2024-08-11", files: { changed: 1, removed: 1 } } });
});
