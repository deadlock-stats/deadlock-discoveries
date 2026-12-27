import assert from "node:assert/strict";
import { test } from "node:test";

import { complete, reachable } from "../tools/lib/tables.mjs";

const isOut = (text) => text === "ability_secret" || text.includes("secret_hero");

test("a full copy keeps every value and leaves out drafts and unreleased entries at any depth", () => {
  const entry = {
    _multibase: ["ability_secret"],
    _editor: { id: 1 },
    m_mapWIPAbilities: { a: "b" },
    m_flValue: 0,
    m_bOff: false,
    m_none: null,
    m_list: [1, "ability_secret", { m_icon: "secret_hero.psd", m_name: "x" }],
  };
  assert.deepEqual(complete(entry, isOut), { _multibase: ["ability_secret"], m_flValue: 0, m_bOff: false, m_none: null, m_list: [1, { m_name: "x" }] });
});

test("only what a map, released content or a kept entry names is taken from the shared table", () => {
  const table = { crate: { drops: "orb" }, orb: { value: 1 }, old_crate: { drops: "old_orb" }, old_orb: {}, xp_orb: {}, haze_pickup: {} };
  const kept = reachable(table, [["crate"]], (name) => name.startsWith("haze"));
  assert.deepEqual(Object.keys(kept), ["crate", "orb", "xp_orb", "haze_pickup"]);
});
