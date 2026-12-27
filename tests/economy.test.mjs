import assert from "node:assert/strict";
import { test } from "node:test";
import { numbers, pickups, weaponOf } from "../tools/lib/economy.mjs";

test("numbers keeps values at any depth and drops effects", () => {
  assert.deepEqual(numbers({ speed: "10000", sound: "Wpn.Fire", empty: "", recoil: { range: [0, 0.5], fx: "a.vpcf" }, impact: { fx: "b" }, zoom: false }), {
    speed: 10000,
    recoil: { range: [0, 0.5] },
    zoom: false,
  });
});

test("only an ability with bullet damage is a weapon", () => {
  assert.equal(weaponOf({ m_mapWeaponInfos: { primary: { m_iClipSize: 1 } } }), undefined);
  assert.deepEqual(weaponOf({ m_mapWeaponInfos: { primary: { m_iClipSize: 1 }, scrap: { m_flBulletDamage: 5 } } }), { scrap: { m_flBulletDamage: 5 } });
});

test("pickups come from the map, its crates and the loot by time, nothing else", () => {
  const pickup = { _class: "p", m_flPickupRadius: { m_flBase: 85 } };
  const crate = { _class: "crate", m_flPowerupDropChance: 60, m_flInitialSpawnTime: 180, m_mapPickupChances: { souls: 1 } };
  const found = pickups({
    misc: [["souls", pickup], ["apple", pickup], ["tome", pickup], ["event", pickup], ["crate", crate], ["event_crate", { ...crate, m_mapPickupChances: { event: 1 } }]],
    placed: new Set(["crate", "apple"]),
    generic: { m_BreakablePowerupLootParams: { m_mapPickupsByMatchTimeMins: { 0: { tome: 1 } } } },
    nameOf: () => undefined,
  });
  assert.deepEqual(Object.keys(found.pickups).sort(), ["apple", "souls", "tome"]);
  assert.deepEqual(Object.keys(found.sources), ["crate"]);
  assert.ok(!("first_spawn" in found.sources.crate));
});
