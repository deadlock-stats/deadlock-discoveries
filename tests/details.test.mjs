import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultBuilds, readMessage } from "../tools/lib/builds.mjs";
import { corruptionPenalties } from "../tools/lib/details.mjs";

const bytes = (field, content) => [field * 8 + 2, content.length, ...content];

test("protobuf numbers and nested messages are read, a cut one is an error", () => {
  const message = readMessage(Uint8Array.from([8, 172, 2, ...bytes(2, [8, 1])]));
  assert.deepEqual(message[1], [300]);
  assert.deepEqual(readMessage(message[2][0])[1], [1]);
  assert.throws(() => readMessage(Uint8Array.from([18, 9, 1])), /cut off/);
});

test("a default build gives categories, items and the order of abilities", () => {
  const category = [...bytes(1, [8, 5]), ...bytes(2, [...Buffer.from("#early")])];
  const order = bytes(1, [8, 7]);
  const build = bytes(10, [...bytes(1, category), ...bytes(2, order)]);
  const source = `{ hero_a = [ [ "Start", 3, #[ ${Buffer.from(build).toString("hex")} ] ] ] }`;
  const [found] = defaultBuilds(source, (token) => (token === "#early" ? "Early" : undefined), (id) => ({ 5: "upgrade_x", 7: "ability_y" })[id]).hero_a;
  assert.equal(found.categories[0].name, "Early");
  assert.equal(found.categories[0].items[0].item, "upgrade_x");
  assert.deepEqual(found.ability_order, ["ability_y"]);
});

test("a penalty keeps values that carry a unit", () => {
  const effect = { m_eModifierValue: "MODIFIER_VALUE_MOVEMENT_SPEED_MAX", m_strBonusPerTier: ["0", "-0.4m", "-1"] };
  const found = corruptionPenalties({ m_vecCorruptedPenaltyDefs: [{ m_strName: "MoveSpeed", m_flRollWeight: 1, m_vecEffects: [effect] }] });
  assert.deepEqual(found.MoveSpeed.effects, [{ stat: "MOVEMENT_SPEED_MAX", per_tier: ["-0.4m", -1] }]);
});
