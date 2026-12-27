import assert from "node:assert/strict";
import { test } from "node:test";
import { classId } from "../tools/lib/hash.mjs";
import { parseConsole, parseEntities, parseGameEvents, parseKv3, parseModel, parseTokens } from "../tools/lib/parse.mjs";

test("class names hash to the IDs the game uses", () => {
  // Known pairs from api.deadlock-api.com/v1/assets/items
  assert.equal(classId("upgrade_clip_size"), 1548066885);
  assert.equal(classId("ability_flame_dash"), 3516947824);
});

test("KV3 keeps flagged values, nested blocks and dotted keys", () => {
  const text = `<!-- kv3 encoding:text -->
{
	Amb.City =
	{
		file = resource_name:"a/b.vmdl"
		scale = subclass:
		{
			_class = "x" // note
		}
		points = [ 1.5, -2, true ]
		"1" = "say \\"hi\\""
	}
}`;
  assert.deepEqual(parseKv3(text), {
    "Amb.City": { file: "a/b.vmdl", scale: { _class: "x" }, points: [1.5, -2, true], 1: 'say "hi"' },
  });
  assert.throws(() => parseKv3("{\n a 1 }"), /line 2/);
});

test("localization keys lose their suffix", () => {
  assert.deepEqual(parseTokens('"Tokens"\n{\n\t"hero_inferno:n" "Infernus"\n}'), { hero_inferno: "Infernus" });
});

test("entities keep strings, vectors and flags", () => {
  const [entity] = parseEntities('====0====\nclassname     "npc_boss"\norigin        [ 1.0, -2.5, 3.0 ]\nsolid   false\n');
  assert.deepEqual(entity, { classname: "npc_boss", origin: [1, -2.5, 3], solid: false });
});

test("game events and console variables", () => {
  assert.deepEqual(parseGameEvents('"gameevents"\n{\n "a" {}\n "b"\n {\n  "id" "int" // who\n }\n}'), { a: {}, b: { id: "int" } });
  assert.deepEqual(parseConsole("fov 90 (cheat client)\n\tField of view.\n\nsay (release)\n\t<no description>\n", true), {
    fov: { default: "90", flags: ["cheat", "client"], description: "Field of view." },
    say: { default: "", flags: ["release"] },
  });
});

test("models give each attachment and hitbox once, however many meshes repeat them", () => {
  const mesh = `--- Data for block "MDAT" ---
{
\tm_attachments =
\t[
\t\t{
\t\t\tkey = "muzzle"
\t\t\tvalue =
\t\t\t{
\t\t\t\tm_name = "muzzle"
\t\t\t\tm_influenceNames = [ "hand_R", "", "" ]
\t\t\t\tm_vInfluenceRotations = [ [ 0.0, 0.0, 0.0, 1.0 ], [ 0.0, 0.0, 0.0, 1.0 ] ]
\t\t\t\tm_vInfluenceOffsets = [ [ 1.0, 2.0, 3.0 ], [ 0.0, 0.0, 0.0 ] ]
\t\t\t\tm_influenceWeights = [ 1.0, 0.0, 0.0 ]
\t\t\t\tm_nInfluences = 1
\t\t\t}
\t\t},
\t]
\tm_hitboxsets =
\t[
\t\t{
\t\t\tkey = "default"
\t\t\tvalue =
\t\t\t{
\t\t\t\tm_name = "default"
\t\t\t\tm_HitBoxes = [ { m_name = "head" m_sBoneName = "head" m_vMinBounds = [ 0.0, 0.0, 0.0 ] m_vMaxBounds = [ 4.0, 0.0, 0.0 ] m_flShapeRadius = 7.0 m_nGroupId = 1 m_nShapeType = 2 } ]
\t\t\t}
\t\t},
\t]
}
`;
  assert.deepEqual(parseModel(`${mesh}${mesh}\tm_modelSkeleton =\n\t{\n\t\tm_boneName =\n\t\t[\n\t\t\t"head",\n\t\t]\n\t}`), {
    bones: ["head"],
    attachments: { muzzle: [{ bone: "hand_R", offset: [1, 2, 3], rotation: [0, 0, 0, 1] }] },
    hitboxes: { default: [{ name: "head", bone: "head", group: "head", shape: "capsule", min: [0, 0, 0], max: [4, 0, 0], radius: 7 }] },
  });
});
