import assert from "node:assert/strict";
import { test } from "node:test";
import { heroScaling, perBoon, scalingOf, scalingTable } from "../tools/lib/scaling.mjs";

const property = (fields) => ({ m_strValue: "1", m_subclassScaleFunction: fields });

test("a stat that is only implied by the function is marked", () => {
  assert.deepEqual(scalingOf(property({ _class: "scale_function_tech_damage", m_flStatScale: 0.7 })), {
    function: "tech_damage",
    stats: ["ETechPower"],
    implied: true,
    scale: 0.7,
  });
  assert.deepEqual(scalingOf(property({ _class: "scale_function_tech_damage", m_eSpecificStatScaleType: "EWeaponDamageScale" })).stats, [
    "EWeaponDamageScale",
  ]);
});

test("with several stats the factor names the one it belongs to", () => {
  const multi = {
    _class: "scale_function_multi_stats",
    m_eSpecificStatScaleType: "ETechPower",
    m_vecScalingStats: ["ETechRange", "ETechPower"],
    m_flStatScale: "0.5",
  };
  assert.deepEqual(scalingOf(property(multi)), {
    function: "multi_stats",
    stats: ["ETechRange", "ETechPower"],
    scale: 0.5,
    scale_stat: "ETechPower",
  });
});

test("leftover stats of a single-stat function are ignored", () => {
  const single = { _class: "scale_function_single_stat", m_eSpecificStatScaleType: "ELightMeleeDamage", m_vecScalingStats: ["ETechPower"] };
  assert.deepEqual(scalingOf(property(single)).stats, ["ELightMeleeDamage"]);
});

test("switched-off and classless functions do not scale", () => {
  assert.equal(scalingOf(property({ _class: "scale_function_tech_range", m_bFunctionDisabled: true })), undefined);
  assert.equal(scalingOf(property({ _class: "", m_eSpecificStatScaleType: "ETechRange" })), undefined);
  assert.equal(scalingOf({ m_strValue: "1" }), undefined);
});

test("unused properties of the base entry are left out", () => {
  const range = property({ _class: "scale_function_tech_range" });
  const damage = property({ _class: "scale_function_tech_damage", m_flStatScale: 2 });
  const table = scalingTable({ Radius: range, Unused: range, None: range, Upgraded: range, Damage: damage }, { Radius: "5m", None: "-1.0" }, [[{ property: "Upgraded" }]]);
  assert.deepEqual(Object.keys(table), ["Radius", "Upgraded", "Damage"]);
});

test("heroes give their own scaling and what they gain per boon", () => {
  const hero = {
    m_mapScalingStats: { EClipSize: { eScalingStat: "ETechPower", flScale: 0.5 } },
    m_mapStandardLevelUpUpgrades: { MODIFIER_VALUE_BASE_HEALTH_FROM_LEVEL: 41, MODIFIER_VALUE_TECH_RESIST: 0, MODIFIER_VALUE_BOON_COUNT: 1 },
  };
  assert.deepEqual(heroScaling(hero), { EClipSize: { stats: ["ETechPower"], scale: 0.5 } });
  assert.deepEqual(perBoon(hero), { BASE_HEALTH_FROM_LEVEL: 41 });
  assert.equal(heroScaling({ m_mapScalingStats: {} }), undefined);
});
