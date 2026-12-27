import assert from "node:assert/strict";
import { test } from "node:test";
import { camps, itemPopularity, npcDetails, rankedSeasons, shopGroups } from "../tools/lib/reference.mjs";

test("an NPC's modifiers are found at any depth, without looks and flags of their parents", () => {
  const { versus, modifiers } = npcDetails({
    m_mapWeaponInfos: { primary: { hit: { _class: "modifier_gun", m_flSlow: 1 } } },
    m_VSPlayer: { m_flBaseDPS: 30.8 },
    m_VSNothing: 5,
    m_Aura: {
      _class: "modifier_aura",
      _my_subclass_name: "aura",
      m_flAuraRadius: 100,
      m_flGlowColor: 3,
      m_modifier: { _class: "modifier_inner", m_vecScriptValues: [{ m_eModifierValue: "MODIFIER_VALUE_TECH_RESIST", m_value: 15 }] },
    },
  });
  assert.deepEqual(versus, { Player: { m_flBaseDPS: 30.8 } });
  assert.deepEqual(modifiers, { aura: { m_flAuraRadius: 100 }, modifier_inner: { effects: [{ stat: "TECH_RESIST", value: 15 }] } });
});

test("only camps the map has are listed", () => {
  const camp = { _class: "info_neutral_trooper_camp", m_iInitialSpawnDelayInSeconds: 120, m_iSpawnIntervalInSeconds: 85, m_iSpawnIntervalChange: 0 };
  const found = camps([["weak", camp], ["weak_herotest", camp], ["crate", { _class: "crate" }]], new Map([["weak", 4], ["crate", 9]]));
  assert.deepEqual(Object.keys(found), ["weak"]);
  assert.equal(found.weak.on_map, 4);
  assert.equal(found.weak.respawn_change, undefined);
});

test("shop groups and pick rates leave out items that are not released", () => {
  const released = new Set(["live"]);
  const generic = { m_vecWeaponGroups: [{ m_eShopGroup: "EActives", m_vecUpgrades: ["live", "secret"] }, { m_eShopGroup: "EMisc", m_vecUpgrades: ["secret"] }], m_vecArmorGroups: [], m_vecSpiritGroups: [] };
  assert.deepEqual(shopGroups(generic, released), { "Weapon/Actives": ["live"] });
  const rate = { m_flPickPct: 1, m_flWinratePct: 2 };
  const popular = { m_unTimestamp: 1795462503, m_mapGeneratedItemPopularity: { ECitadelItemGamePhase_EarlyGame: { live: rate, secret: rate } } };
  assert.deepEqual(itemPopularity([["hero_a", { m_PopularItems: popular }], ["hero_b", {}]], released), {
    hero_a: { as_of: "2026-11-23", EarlyGame: { live: { pick: 1, win: 2 } } },
  });
});

test("a ranked season is listed once it has started", () => {
  const season = (start) => ({ m_vecIntervals: [{ m_rtIntervalStartTimestamp: start, m_rtIntervalEndTimestamp: start + 1 }], m_vecRankInfo: [], m_strSeasonLocName: "x" });
  const found = rankedSeasons([["base", {}], ["now", season(1000)], ["next", season(5000)]], 2000 * 1000, () => "Season");
  assert.deepEqual(Object.keys(found), ["now"]);
});
