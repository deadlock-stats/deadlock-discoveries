import assert from "node:assert/strict";
import { test } from "node:test";

import { mergedNames, nameTexts, ranks, shortened, tokensBetween, translations } from "../tools/lib/names.mjs";

test("a name is listed in each language that has it, without marks and colours", () => {
  const languages = [["english", { guardian_unit: "Guardian", odd: "<b>Bul\u00adlet &amp; \\nSpirit</b> :" }], ["german", { guardian_unit: "#|m|#Wächter" }], ["french", { guardian_unit: "" }]];
  assert.deepEqual(translations({ npc_boss_tier1: "#guardian_unit:f", npc_none: "#missing", both: "odd" }, languages), {
    npc_boss_tier1: { english: "Guardian", german: "Wächter" },
    both: { english: "Bullet & Spirit" },
  });
});

test("a unit that is the same everywhere stands alone", () => {
  assert.deepEqual(shortened({ range: { english: "m", german: "m" }, time: { english: "s", russian: "с" } }), { range: "m", time: { english: "s", russian: "с" } });
});

test("the ranks have today's names, and the old and new list are not mixed", () => {
  const names = { Citadel_ranks_3: "Acolyte", Citadel_ranks_rank3: "Alchemist", Citadel_rank_material_3: "Iron", Citadel_ranks_title: "Ranks" };
  assert.deepEqual(ranks(names), { 3: { name: "Acolyte", old_name: "Alchemist", material: "Iron" } });
  assert.deepEqual(tokensBetween({ StatDesc_DPS_label: "DPS", StatDesc_DPS: "x" }, "StatDesc_", "_label"), { DPS: "StatDesc_DPS_label" });
});

test("descriptions are no names", () => {
  assert.deepEqual(nameTexts({ a: "Echo Shard", a_desc: "Short", a_quip2: "Short", b: "x".repeat(81), c: "" }), [["a", "Echo Shard"]]);
});

test("a name keeps its history when it moves to another file, and the winning file counts", () => {
  const found = mergedNames({
    "x/citadel_heroes_english.txt: hero_a": { since: 1, fields: { "": [[1, "Old"], [3, "New"], [7, "Unused"]] } },
    "x/citadel_gc_hero_names_english.txt: hero_a": { since: 5, fields: { "": [[5, "New"], [8, "Newest"]] } },
    "x/citadel_main_english.txt: gone": { since: 2, until: 4, fields: { "": [[2, "Gone"]] } },
  });
  assert.deepEqual(found.hero_a, { since: 1, fields: { "": [[1, "Old"], [3, "New"], [8, "Newest"]] } });
  assert.deepEqual(found.gone, { since: 2, until: 4, fields: { "": [[2, "Gone"], [4, null]] } });
});
