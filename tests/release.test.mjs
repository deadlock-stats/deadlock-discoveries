import assert from "node:assert/strict";
import { test } from "node:test";
import { releasedContent } from "../tools/lib/release.mjs";

const hero = (state, model, abilities) => ({
  ...(state && { m_eHeroDevelopmentState: `EHeroDevState_${state}` }),
  m_strModelName: `models/heroes_wip/${model}/${model}.vmdl`,
  m_mapBoundAbilities: Object.fromEntries(abilities.map((key, i) => [i, key])),
});
const item = (fields) => ({ m_eAbilityType: "EAbilityType_Item", ...fields });

const game = (secretState) => ({
  heroes: [
    ["hero_forge", hero("Release", "mcginnis", ["citadel_weapon_engineer_set", "ability_turret"])],
    ["hero_secret", hero(secretState, "hush", ["ability_secret_dash", "ability_turret"])],
  ],
  abilities: [
    ["citadel_weapon_engineer_set", {}],
    ["ability_turret", { m_modifier: { m_strNext: "ability_turret_trigger" }, m_mapDependentAbilities: { ability_turret_linked: 1 }, m_mapWIPAbilities: { a: "ability_turret_draft" } }],
    ["ability_turret_linked", {}],
    ["ability_turret_draft", {}],
    ["ability_turret_trigger", {}],
    ["ability_turret_old", {}],
    ["ability_secret_dash", {}],
    ["ability_melee_dropped", { m_eAbilityType: "EAbilityType_Melee" }],
    ["ability_urn", { m_eAbilityType: "EAbilityType_Held" }],
    ["ability_held_nameless", { m_eAbilityType: "EAbilityType_Held" }],
    ["upgrade_live", item({ m_bDisabled: "false" })],
    ["upgrade_melee_charge", item({})],
    ["upgrade_off", item({ m_bDisabled: true })],
    ["upgrade_nameless", item({})],
  ],
  npcs: [["npc_trooper", {}]],
  names: { hero_forge: "McGinnis", hero_secret: "Whisper", ability_urn: "Urn", upgrade_live: "Live", upgrade_melee_charge: "Melee Charge", upgrade_off: "Off" },
  paths: ["models/heroes_wip/mcginnis/a.vmdl_c", "models/heroes_staging/nobody/a.vmdl_c", "sounds/vo/stranger/a.vsnd_c"],
});

test("a hero that only old voice lines name is hidden, what else they talk about is not", () => {
  const oldPaths = ["sounds/vo/forge/forge_killed_by_ghosted_01.vsnd", "sounds/vo/forge/forge_ally_dropped_one_killed_in_lane_01.vsnd", "sounds/vo/forge/forge_killed_by_mcginnis_02_alt.vsnd", "sounds/vo/forge/forge_kill_ult_01.vsnd"];
  const { isHidden } = releasedContent({ ...game(), oldPaths });
  assert.deepEqual(["forge_kill_ghosted_01", "forge_ping_dropped_one", "forge_killed_by_mcginnis_02_alt", "forge_ult_01"].map(isHidden), [true, true, false, false]);
});

test("only released heroes, what they use and items that are on", () => {
  const { heroes, abilities } = releasedContent(game());
  assert.deepEqual([...heroes], ["hero_forge"]);
  assert.deepEqual([...abilities].sort(), ["ability_turret", "ability_turret_linked", "ability_turret_trigger", "ability_urn", "citadel_weapon_engineer_set", "upgrade_live", "upgrade_melee_charge"]);
});

test("hides a hero under key, display name, model folder and ability, but not an old name of a released one", () => {
  const { isHidden } = releasedContent(game("InternalPlayable"));
  for (const text of ["Secret.Dash.Cast", "ui/whisper_card.vtex_c", "particles/hush/x.vpcf_c", "fx/turret_old.vpcf_c", "sounds/dropped/hit.vsnd_c"]) assert.ok(isHidden(text), text);
  for (const text of ["sounds/engineer/shot.vsnd_c", "McGinnis.Turret", "secretary", "Abrams.Charge.Cast"]) assert.ok(!isHidden(text), text);
});

test("hides heroes that only show up as a folder", () => {
  const { isHidden } = releasedContent(game());
  assert.ok(isHidden("particles/abilities/nobody/ring.vpcf_c"));
  assert.ok(isHidden("sounds/vo/stranger/a.vsnd_c"));
  assert.ok(!isHidden("models/heroes_wip/mcginnis/a.vmdl_c"));
});

test("an older codename of a released hero is not hidden, a borrowed effect of an unreleased hero is", () => {
  const data = game("InternalPlayable");
  data.abilities.push(["citadel_weapon_engineer_set", { fx: ["particles/weapon_fx/tinker/shot.vpcf", "particles/abilities/hush/ring.vpcf"] }]);
  data.paths.push("soundevents/vo/generated_vo_hero_tinker.vsndevts_c", "soundevents/vo/generated_vo_hero_ranger.vsndevts_c");
  const { isHidden } = releasedContent(data);
  assert.ok(!isHidden("particles/weapon_fx/tinker/shot.vpcf_c"));
  assert.ok(isHidden("particles/abilities/hush/ring.vpcf_c"));
  assert.ok(isHidden("particles/weapon_fx/ranger/shot.vpcf_c"));
});

test("a hero appears by itself once Valve releases it", () => {
  const { heroes, abilities, isHidden } = releasedContent(game("Release"));
  assert.ok(heroes.has("hero_secret") && abilities.has("ability_secret_dash"));
  assert.ok(!isHidden("Secret.Dash.Cast"));
});

test("a hidden hero is found inside a joined name, and a coming mode is hidden", () => {
  const { isHidden } = releasedContent({ names: {}, paths: [], npcs: [], ...game() });
  assert.equal(isHidden("PingedSecret"), true);
  assert.equal(isHidden("PingedForge"), false);
  assert.equal(isHidden("k_EMsgClientToGCTarotGetUserData"), true);
  assert.equal(isHidden("k_EMsgClientToGCForgeGetUserData"), false);
  assert.equal(isHidden("panorama/layout/tarot/page.vxml_c"), true);
});

test("a hero left only in texts and unused folders is hidden, but not where a released hero uses the same word", () => {
  const paths = ["particles/abilities/spade/card.vpcf_c", "particles/abilities/forge/spark.vpcf_c"];
  const { isHidden } = releasedContent({ npcs: [], ...game(), names: { hero_spade_search: "Spade", hero_vampire_search: "Vampire" }, paths });
  assert.equal(isHidden("particles/abilities/spade/card.vpcf_c"), true);
  assert.equal(isHidden("particles/abilities/forge/forge_spade.vpcf_c"), false);
  assert.equal(isHidden("models/mask/vampire.vmat_c"), false);
});
