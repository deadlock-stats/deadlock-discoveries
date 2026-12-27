import assert from "node:assert/strict";
import { test } from "node:test";

import { boneMasks, cloth, graphDetails, materialDetails, modelDetails, morphs, particleDetails, ragdoll } from "../tools/lib/art.mjs";

const file = (data) => `[1/1] a/b.x_c\n--- Data for block "DATA" ---\n<!-- kv3 -->\n${data}\n`;

test("an effect gives its fixed value, its random range or what else drives it", () => {
  const init = (output, input) => `\t\t{\n\t\t\t_class = "C_INIT_InitFloat"\n\t\t\tm_InputValue = \n\t\t\t{\n${input}\n\t\t\t}${output ? `\n\t\t\tm_nOutputField = ${output}` : ""}\n\t\t},`;
  const text = file(
    [
      "{",
      "\tm_nMaxParticles = 5",
      "\tm_flConstantRadius = 50.0",
      "\tm_Initializers = ",
      "\t[",
      init(1, '\t\t\t\tm_nType = "PF_TYPE_LITERAL"\n\t\t\t\tm_flLiteralValue = 0.25'),
      init(undefined, '\t\t\t\tm_nType = "PF_TYPE_RANDOM_UNIFORM"\n\t\t\t\tm_flRandomMin = 1.0\n\t\t\t\tm_flRandomMax = 2.0'),
      init(7, '\t\t\t\tm_nType = "PF_TYPE_PARTICLE_AGE"'),
      "\t]",
      "\tm_Emitters = ",
      "\t[",
      '\t\t{\n\t\t\t_class = "C_OP_ContinuousEmitter"\n\t\t\tm_flEmitRate = 30.0\n\t\t},',
      "\t]",
      '\tm_Children = [ { m_ChildRef = resource:"particles/spark.vpcf" } ]',
      "}",
    ].join("\n"),
  );
  assert.deepEqual(particleDetails(text), {
    max_particles: 5,
    radius: 50,
    sets: { lifetime: 0.25, radius: [1, 2], alpha: "particle_age" },
    emits: [{ rate: 30 }],
    parts: ["ContinuousEmitter", "InitFloat"],
    children: ["particles/spark.vpcf"],
  });
});

test("a model's size spans all its meshes, and settings left at the engine's default stay out", () => {
  const mesh = (min, max) => `\tm_sceneObjects = \n\t[\n\t\t{\n\t\t\tm_vMinBounds = [ ${min} ]\n\t\t\tm_vMaxBounds = [ ${max} ]\n\t\t},\n\t]`;
  const text = `${file('{\n\tm_modelInfo = \n\t{\n\t\tm_flMass = 0.0\n\t\tm_sSurfaceProperty = "wood"\n\t\tm_keyValueText = """\n{ prop_data = { base = "Wooden.Small" health = -1.0 allowstatic = false } }\n"""\n\t}\n}')}\n{\n${mesh("-1.0, 0.0, 0.0", "1.0, 1.0, 1.0")}\n${mesh("0.0, -5.0, 0.0", "0.5, 0.0, 9.0")}\n}`;
  assert.deepEqual(modelDetails(text), { size: { min: [-1, -5, 0], max: [1, 1, 9] }, surface: "wood", prop: { base: "Wooden.Small" } });
});

test("triangles are counted for each level of detail a mesh is drawn in", () => {
  const mesh = (vertices, indices) => `--- Data for block "MDAT" ---\n{\n\t\t\tm_nVertexCount = ${vertices}\n\t\t\tm_nIndexCount = ${indices}\n}\n`;
  const text = `${mesh(100, 300)}${mesh(10, 30)}${file("{\n\tm_refLODGroupMasks = [ 1, 3 ]\n\tm_lodGroupSwitchDistances = [ 0.0, 14.0 ]\n}")}`;
  assert.deepEqual(modelDetails(text), { triangles: [110, 10], vertices: [110, 10], lod_distances: [0, 14] });
});

test("a material lists its shader, textures and values by name", () => {
  const text = file(
    '{ m_shaderName = "pbr.vfx" m_intParams = [ { m_name = "g_bOn" m_nValue = 0 } ] m_floatParams = [ { m_name = "g_flRough" m_flValue = 0.12345 } ] m_vectorParams = [ ] m_textureParams = [ { m_name = "g_tColor" m_pValue = resource:"a.vtex" } ] m_stringAttributes = [ { m_name = "PhysicsSurfaceProperties" m_value = "rock" } ] m_dynamicParams = [ { m_name = "g_vScroll" } ] }',
  );
  assert.deepEqual(materialDetails(text), { shader: "pbr", PhysicsSurfaceProperties: "rock", textures: { g_tColor: "a.vtex" }, values: { g_bOn: 0, g_flRough: 0.123 }, changing: ["g_vScroll"] });
});

test("a graph names its states and where each transition leads", () => {
  const text = file(
    '{ m_variationID = "Default" m_controlParameterIDs = [ "speed" ] m_nodePaths = [ "Root", "Root/Run", "Root/Run/T" ] m_nodes = [ { _class = "CNmStateMachineNode::CDefinition" m_nNodeIdx = 0 }, { _class = "CNmStateNode::CDefinition" m_nNodeIdx = 1 }, { _class = "CNmTransitionNode::CDefinition" m_nNodeIdx = 2 m_nTargetStateNodeIdx = 1 m_flDuration = 0.2 m_blendWeightEasing = "Linear" } ] }',
  );
  assert.deepEqual(graphDetails(text), {
    parameters: ["speed"],
    states: ["Root/Run"],
    transitions: [{ to: "Root/Run", seconds: 0.2, easing: "Linear" }],
    nodes: { StateMachine: 1, State: 1, Transition: 1 },
  });
});

test("joints name their bones and give their limits in degrees, only where they have one", () => {
  const joint = (swing) => `\t\t{\n\t\t\tm_nBody1 = 0\n\t\t\tm_nBody2 = 1\n\t\t\tm_bEnableSwingLimit = ${swing}\n\t\t\tm_SwingLimit = \n\t\t\t{\n\t\t\t\tm_flMin = 0.0\n\t\t\t\tm_flMax = 0.523599\n\t\t\t}\n\t\t},\n`;
  const physics = `{\n\tm_boneNames = [ "pelvis", "spine" ]\n\tm_joints = \n\t[\n${joint(true)}${joint(false)}\t]\n}\n`;
  assert.deepEqual(ragdoll(physics), [{ bone: "spine", parent: "pelvis", swing: [0, 30] }, { bone: "spine", parent: "pelvis" }]);
});

test("an effect names the control points it reads, not those an unused input prints", () => {
  const input = (type, point) => `\t\t\tm_flRadius = \n\t\t\t{\n\t\t\t\tm_nType = "${type}"\n\t\t\t\tm_nControlPoint = ${point}\n\t\t\t}`;
  const part = (...lines) => `\t\t{\n${lines.join("\n")}\n\t\t},`;
  const setup = '\tm_controlPointConfigurations = \n\t[\n\t\t{\n\t\t\tm_name = "preview"\n\t\t\tm_drivers = [ { m_entityName = "self" }, { m_iControlPoint = 10 m_attachmentName = "muzzle" m_entityName = "self" }, { m_attachmentName = "head" m_entityName = "parent" } ]\n\t\t},\n\t]';
  const parts = [part("\t\t\tm_nControlPointNumber = 3", "\t\t\tm_nNumControlPoints = 9"), part(input("PF_TYPE_LITERAL", 7)), part(input("PF_TYPE_CONTROL_POINT_COMPONENT", 5)), part(input("PVEC_TYPE_CP_VALUE", 0))];
  const details = particleDetails(file(["{", setup, "\tm_Operators = ", "\t[", ...parts, "\t]", "}"].join("\n")));
  assert.deepEqual(details.control_points, [0, 3, 5]);
  assert.deepEqual(details.attached, { preview: { 0: { attachment: "head", entity: "parent" }, 10: "muzzle" } });
});

test("cloth tells the bones that swing from those they hang on", () => {
  const physics = '{\n\tm_pFeModel = \n\t{\n\t\tm_CtrlName = [ "hip", "coat_0", "coat_1" ]\n\t\tm_nStaticNodes = 1\n\t\tm_flWindage = 0.0\n\t\tm_flDefaultGravityScale = 1.5\n\t}\n}\n';
  assert.deepEqual(cloth(physics), { moving: ["coat_0", "coat_1"], fixed: ["hip"], gravity: 1.5 });
  assert.equal(cloth("{\n\tm_pFeModel = null\n}\n"), undefined);
});

test("a face lists what it can do and how far", () => {
  assert.deepEqual(morphs('\n\t\t{\n\t\t\tm_szName = "smile"\n\t\t\tm_szType = "default"\n\t\t\tmin = -1.0\n\t\t\tmax = 1.0\n\t\t},'), { smile: [-1, 1] });
});

test("a mask lists the bones that follow and how strongly", () => {
  const text = '[1/1] a.vnmskel_c\n--- Data for block "DATA" ---\n{\n\tm_maskDefinitions = \n\t[\n\t\t{\n\t\t\tm_ID = "Upper"\n\t\t\tm_primaryWeightList = \n\t\t\t{\n\t\t\t\tm_boneIDs = [ "spine", "leg" ]\n\t\t\t\tm_weights = [ 0.12, 0.0 ]\n\t\t\t}\n\t\t\tm_secondaryWeightLists = [  ]\n\t\t},\n\t]\n}\n';
  assert.deepEqual(boneMasks(text), { Upper: { spine: 0.12 } });
});
