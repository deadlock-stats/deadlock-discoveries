import assert from "node:assert/strict";
import { test } from "node:test";
import { parseEntities } from "../tools/lib/parse.mjs";
import { cleanName, keyBindings, matchConfig, parseVdf } from "../tools/lib/settings.mjs";
import { districts, entityDetails, volumes, entityFields, entityLinks, placedParts } from "../tools/lib/world.mjs";

test("a path over several lines belongs to its entity", () => {
  const [path] = parseEntities('====1====\nclassname  "lane_marker_path"\npathNodes  """\n[\n\t[\n\t\t0.0, 1.0, 2.0, -0.0,\n\t\t9.0,\n\t],\n\t[\n\t\t5.0, 6.0, 7.0, 1.0,\n\t],\n]\n"""\nLaneNum  "4"\n');
  assert.equal(path.LaneNum, "4");
  assert.deepEqual(entityDetails(path, {}).path, [[0, 1, 2], [5, 6, 7]]);
});

test("a trigger takes the box around all parts of its model", () => {
  const sizes = volumes(
    "[1/1] maps/m/entities/t.vmdl_c\n m_vMinBounds = [ -1.0, 0.0, 0.0 ]\n m_vMaxBounds = [ 1.0, 2.0, 3.0 ]\n m_vMin = [ -5.0, 1.0, 1.0 ]\n m_vMax = [ 0.0, 9.0, 1.0 ]\n",
  );
  assert.deepEqual(entityDetails({ model: 'resource_name:"maps/m/entities/t.vmdl"' }, sizes), { size: { min: [-5, 0, 0], max: [1, 9, 3] } });
});

test("districts count from 1", () => {
  const generic = { m_MapDistrictLocalization: [{ m_strDistrict: "a", m_strBuilding: "" }, { m_strDistrict: "b", m_strBuilding: "c" }] };
  assert.deepEqual(districts(generic, (token) => ({ a: "York: ", b: "Park", c: "Docks" })[token])[2], { key: "b", name: "Park", building: "Docks" });
});

test("VDF: nested blocks, comments, and a broken file is an error", () => {
  assert.deepEqual(parseVdf('"a"\n{\n // "x" "y"\n "b" "1"\n "c" { "d" "2" }\n}'), { a: { b: "1", c: { d: "2" } } });
  assert.throws(() => parseVdf('"a" { "b" "1"'), /not closed/);
});

test("a command shows its default key when it has one", () => {
  const text = '"CitadelKeys" { "Commands" { "Default" { "Jump" { "Action" "+in_jump" "LocString" "#jump" } "Noclip" { "Action" "noclip" } } } "Templates" { "DEFAULT" { "Keys" { "Jump" { "Key" "SPACE" } } } } }';
  const found = keyBindings(text, (token) => (token === "#jump" ? "Jump" : undefined));
  assert.deepEqual(found["Default/Jump"], { label: "Jump", command: "+in_jump", key: "SPACE" });
  assert.equal(found["Default/Noclip"].key, undefined);
});

test("cfg files lose comments and quotes", () => {
  assert.deepEqual(matchConfig('// top\nsv_cheats 0 // off\nhostname "My server"\n\nexec\n'), { sv_cheats: "0", hostname: "My server", exec: "" });
});

test("names lose their grammar mark", () => assert.equal(cleanName("#|f|#Haze"), "Haze"));

test("what most entities of a class share stands once, and every value can be put back together", () => {
  const entities = [
    { classname: "light", color: [1, 1, 1], range: 5 },
    { classname: "light", color: [1, 1, 1], range: 6, precomputedobbextent: "1 2 3" },
    { classname: "light", color: [2, 2, 2], style: "" },
  ];
  assert.deepEqual(entityFields(entities), {
    light: { common: { color: [1, 1, 1] }, entities: [{ range: 5 }, { range: 6 }, { color: [2, 2, 2], style: "" }] },
  });
  assert.deepEqual(entityFields([{ classname: "a", x: 1 }, { classname: "a", x: 1 }, { classname: "a" }]).a.entities[2], { x: null });
});

test("a level counts its models and the materials of its merged parts, each once whatever its levels of detail", () => {
  const block = (model, ...masks) => `\t\t{\n${masks.map((mask) => `\t\t\t\t\tm_nLODGroupMask = ${mask}\n`).join("")}\t\t\tm_renderableModel = resource:"${model}"\n\t\t},\n`;
  const node = `{\n\tm_sceneObjects = \n\t[\n${block("models/lamp.vmdl")}${block("models/lamp.vmdl")}${block("maps/a/n0_c0.vmdl")}\t]\n\tm_aggregateSceneObjects = \n\t[\n${block("maps/a/n0_agg.vmdl", 0, 0, 1, 2)}\t]\n`;
  const materials = { "maps/a/n0_c0.vmdl": "materials/black.vmat", "maps/a/n0_agg.vmdl": "materials/stone.vmat" };
  assert.deepEqual(placedParts([node], materials), { models: { "models/lamp.vmdl": 2 }, materials: { "materials/stone.vmat": 3, "materials/black.vmat": 1 } });
});

test("links are read per entity, in the order of the map", () => {
  const link = 'm_outputName = "OnOpen"\n m_targetType = 7\n m_targetName = "door"\n m_inputName = "Open"\n m_overrideParam = ""\n m_flDelay = 0.5\n m_nTimesToFire = -1\n';
  assert.deepEqual(entityLinks(`x\n m_connections = [ ]\n m_connections = \n [ { ${link} } ]`), [[], [{ on: "OnOpen", target: "door", input: "Open", delay: 0.5 }]]);
});
