/** Short facts about models, particle effects, materials and animation: numbers, names and references, never the art itself. */
import { parseKv3, parseModel, present } from "./parse.mjs";
import { dataOf } from "./speech.mjs";
import { volumes } from "./world.mjs";

const round = (value) =>
  typeof value === "number" ? Math.round(value * 1000) / 1000 : Array.isArray(value) ? value.map(round) : value;
const filled = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, v]) => v !== undefined && v !== null && v !== "" && !(typeof v === "object" && !Object.keys(v).length)));
const isZero = (value) => (Array.isArray(value) ? value.every((n) => n === 0) : value === 0);
const used = (value) => (value === undefined || isZero(value) ? undefined : round(value));
const unique = (list) => [...new Set(list)];

/** One field out of a printed file. The parser stops after the value, so the rest of a long file costs nothing. */
function field(text, name, depth = 1) {
  const head = `\n${"\t".repeat(depth)}${name} = `;
  const at = text.indexOf(head);
  return at < 0 ? undefined : parseKv3(text.slice(at + head.length));
}

const references = (text, extension) => unique([...text.matchAll(/resource(?:_name)?:"([^"]+)"/g)].map(([, path]) => path).filter((path) => path.endsWith(`.${extension}`)));

const degrees = ({ m_flMin, m_flMax }) => [m_flMin, m_flMax].map((angle) => Math.round((angle * 1800) / Math.PI) / 10);

/** How far each joint bends when the body falls over: swing to the sides and twist, in degrees. */
export function ragdoll(physics) {
  const bones = field(physics, "m_boneNames") ?? [];
  return (field(physics, "m_joints") ?? []).map((joint) =>
    filled({
      bone: bones[joint.m_nBody2],
      parent: bones[joint.m_nBody1],
      swing: joint.m_bEnableSwingLimit ? degrees(joint.m_SwingLimit) : undefined,
      twist: joint.m_bEnableTwistLimit ? degrees(joint.m_TwistLimit) : undefined,
      slide: joint.m_bEnableLinearLimit ? round([joint.m_LinearLimit.m_flMin, joint.m_LinearLimit.m_flMax]) : undefined,
    }),
  );
}

/** The bones that swing on their own, such as cloth, hair and hoses, and those they hang on. */
export function cloth(physics) {
  const at = physics.indexOf("\n\tm_pFeModel = ");
  if (at < 0) return undefined;
  const model = physics.slice(at + 1);
  const names = field(model, "m_CtrlName", 2);
  if (!names?.length) return undefined;
  const fixed = field(model, "m_nStaticNodes", 2);
  return filled({ moving: names.slice(fixed), fixed: names.slice(0, fixed), gravity: field(model, "m_flDefaultGravityScale", 2), windage: used(field(model, "m_flWindage", 2)), wind_drag: used(field(model, "m_flWindDrag", 2)) });
}

/** What a face or another soft part can do, as [lowest, highest]. */
export const morphs = (text) =>
  Object.fromEntries(
    [...text.matchAll(/\n\t\t\tm_szName = "([^"]+)"\n\t\t\tm_szType = "[^"]*"\n\t\t\tmin = (\S+)\n\t\t\tmax = (\S+)/g)].map(([, name, min, max]) => [name, [Number(min), Number(max)]]),
  );

export function modelDetails(text) {
  text = text.replaceAll("\r", "");
  const info = field(text, "m_modelInfo") ?? {};
  const settings = info.m_keyValueText ? parseKv3(info.m_keyValueText) : {};
  const prop = settings?.prop_data && filled(Object.fromEntries(Object.entries(settings.prop_data).filter(([, value]) => value !== -1 && value !== false)));
  const { bones, attachments, hitboxes } = parseModel(text);
  const corners = (name) => [...text.matchAll(new RegExp(`\\n\\t\\t\\t${name} = \\[ ([^\\]]+) \\]`, "g"))].map(([, list]) => list.split(",").map(Number));
  const [lows, highs] = [corners("m_vMinBounds"), corners("m_vMaxBounds")];
  const reach = (points, pick) => round([0, 1, 2].map((axis) => pick(...points.map((point) => point[axis]))));
  const lods = field(text, "m_lodGroupSwitchDistances") ?? [];
  // One block per mesh, in the order of the list that says for which levels of detail it is drawn.
  const meshes = text.split('--- Data for block "').filter((block) => block.startsWith("MDAT"));
  const levels = (field(text, "m_refLODGroupMasks") ?? []).map(Number);
  const drawn = (name, share = 1) =>
    meshes.length && meshes.length === levels.length
      ? Array.from({ length: Math.max(1, lods.length) }, (_, level) =>
          meshes.reduce((sum, mesh, i) => (Math.floor(levels[i] / 2 ** level) % 2 ? sum + [...mesh.matchAll(new RegExp(`${name} = (\\d+)`, "g"))].reduce((all, [, n]) => all + Number(n), 0) / share : sum), 0),
        )
      : undefined;
  const at = text.indexOf('Data for block "PHYS"');
  const physics = at < 0 ? "" : text.slice(at).split("\n--- Data for block")[0];
  const [solid] = Object.values(volumes(`[1/1] x_c \n${physics}`));
  return filled({
    size: lows.length ? { min: reach(lows, Math.min), max: reach(highs, Math.max) } : undefined,
    solid: solid && { min: round(solid.min), max: round(solid.max) },
    mass: used(info.m_flMass),
    hull: isZero(info.m_vHullMax ?? 0) ? undefined : [round(info.m_vHullMin), round(info.m_vHullMax)],
    eyes: used(info.m_vEyePosition),
    surface: info.m_sSurfaceProperty,
    bones: bones.length || undefined,
    triangles: drawn("m_nIndexCount", 3),
    vertices: drawn("m_nVertexCount"),
    lod_distances: lods.length > 1 ? round(lods) : undefined,
    skins: Object.fromEntries((field(text, "m_materialGroups") ?? []).map((group) => [group.m_name, group.m_materials])),
    mesh_groups: field(text, "m_meshGroups"),
    skeletons: references(text, "vnmskel"),
    graphs: references(text, "vnmgraph"),
    prop,
    settings: filled(Object.fromEntries(Object.entries(settings ?? {}).filter(([key]) => key !== "prop_data"))),
    attachments,
    hitboxes: filled(hitboxes),
    ragdoll: ragdoll(physics),
    cloth: cloth(physics),
    morphs: morphs(text),
  });
}

// The engine's numbers for what an effect sets on each particle.
const ATTRIBUTES = { 1: "lifetime", 3: "radius", 4: "rotation", 5: "rotation_speed", 7: "alpha", 10: "trail_length", 16: "alpha_2", 18: "trail_length" };

/** A number, its random range, or what else drives it. */
function amount(input) {
  if (input === undefined || typeof input === "number") return round(input);
  const kind = input.m_nType?.replace("PF_TYPE_", "").toLowerCase();
  if (kind === "literal") return round(input.m_flLiteralValue);
  if (kind?.startsWith("random")) return round([input.m_flRandomMin, input.m_flRandomMax]);
  return kind;
}

// Named like a control point, but a count, a field or the end of a range.
const NOT_A_POINT = new Set(["m_nNumControlPoints", "m_nCPField"]);
// Every input prints these, whether it reads them or not. Its type tells.
const READ_BY = { m_nControlPoint: /CONTROL_POINT|CP_/, m_nDeltaControlPoint: /DELTA/, m_nControlPointRangeMax: /RANGE/ };

/** The numbers of the control points an effect takes its place, colour or strength from. */
function controlPoints(text) {
  const found = new Set();
  for (const { index, 1: tabs, 2: name, 3: number } of text.matchAll(/\n(\t+)(m_n?(?:[A-Z]\w*?)?(?:ControlPoint|C[Pp])\w*) = (\d+)(?=\n)/g)) {
    if (NOT_A_POINT.has(name)) continue;
    if (READ_BY[name]) {
      const block = text.slice(text.lastIndexOf(`\n${tabs.slice(1)}{\n`, index), index);
      const type = new RegExp(`\\n${tabs}m_nType = "(\\w+)"`).exec(block)?.[1];
      if (type ? !READ_BY[name].test(type) : name !== "m_nControlPoint") continue;
    }
    found.add(Number(number));
  }
  return [...found].sort((a, b) => a - b);
}

/** Which control point hangs on which attachment of a model, by the name of the setup. */
const attachedPoints = (text) =>
  filled(
    Object.fromEntries(
      (field(text, "m_controlPointConfigurations") ?? []).map((setup) => [
        setup.m_name,
        Object.fromEntries(
          (setup.m_drivers ?? [])
            .filter((driver) => driver.m_attachmentName)
            .map(({ m_iControlPoint = 0, m_attachmentName, m_entityName = "self" }) => [m_iControlPoint, m_entityName === "self" ? m_attachmentName : { attachment: m_attachmentName, entity: m_entityName }]),
        ),
      ]),
    ),
  );

export function particleDetails(text) {
  text = text.replaceAll("\r", "");
  const sets = {};
  for (const [, block] of text.matchAll(/\n\t\t\t_class = "C_INIT_InitFloat"\n([\s\S]*?)\n\t\t\}/g)) {
    const name = ATTRIBUTES[/\n\t\t\tm_nOutputField = (\d+)/.exec(`\n${block}`)?.[1] ?? 3];
    const value = name && field(`\n${block}`, "m_InputValue", 3);
    if (value !== undefined) sets[name] = amount(value);
  }
  const emitters = (field(text, "m_Emitters") ?? []).map((emitter) =>
    present({
      count: amount(emitter.m_nParticlesToEmit),
      rate: amount(emitter.m_flEmitRate),
      seconds: amount(emitter.m_flEmissionDuration),
      starts_after: amount(emitter.m_flStartTime),
    }),
  );
  const classes = unique([...text.matchAll(/\n\t\t\t_class = "C_(?:OP|INIT)_(\w+)"/g)].map(([, name]) => name)).sort();
  return filled({
    max_particles: field(text, "m_nMaxParticles"),
    radius: round(field(text, "m_flConstantRadius")),
    color: field(text, "m_ConstantColor"),
    lifetime: round(field(text, "m_flConstantLifespan")),
    sets,
    emits: emitters.some((emitter) => Object.keys(emitter).length) ? emitters : undefined,
    parts: classes,
    control_points: controlPoints(text),
    attached: attachedPoints(text),
    children: references(text, "vpcf"),
    textures: references(text, "vtex"),
    materials: references(text, "vmat"),
    models: references(text, "vmdl"),
  });
}

export function materialDetails(text) {
  const data = dataOf(text);
  const named = (list, key) => Object.fromEntries((list ?? []).map((entry) => [entry.m_name, round(entry[key])]));
  return filled({
    shader: data.m_shaderName?.replace(/\.vfx$/, ""),
    ...named(data.m_stringAttributes, "m_value"),
    textures: named(data.m_textureParams, "m_pValue"),
    values: { ...named(data.m_intParams, "m_nValue"), ...named(data.m_floatParams, "m_flValue"), ...named(data.m_vectorParams, "m_value") },
    changing: unique([...(data.m_dynamicParams ?? []), ...(data.m_dynamicTextureParams ?? [])].map((entry) => entry.m_name)),
  });
}

export function skeletonDetails(text) {
  const data = dataOf(text);
  const pose = data.m_parentSpaceReferencePose ?? [];
  return filled({
    bones: Object.fromEntries(
      data.m_boneIDs.map((bone, i) => [bone, { ...(data.m_parentIndices[i] >= 0 && { parent: data.m_boneIDs[data.m_parentIndices[i]] }), pose: round(pose[i]) }]),
    ),
    low_detail_bones: data.m_numBonesToSampleAtLowLOD,
    masks: (data.m_maskDefinitions ?? []).map((mask) => mask.m_ID),
    secondary: (data.m_secondarySkeletons ?? []).map((other) => other.m_skeleton ?? other),
  });
}

/** How strongly each bone follows when only a part of the body plays an animation. Bones that do not follow are left out. */
export function boneMasks(text) {
  const weights = (list) => Object.fromEntries((list?.m_boneIDs ?? []).map((bone, i) => [bone, round(list.m_weights[i])]).filter(([, weight]) => weight));
  return Object.fromEntries((dataOf(text).m_maskDefinitions ?? []).map((mask) => [mask.m_ID, Object.assign(weights(mask.m_primaryWeightList), ...(mask.m_secondaryWeightLists ?? []).map(weights))]));
}

export function graphDetails(text) {
  const data = dataOf(text);
  const nodes = data.m_nodes ?? [];
  const names = data.m_nodePaths ?? [];
  const named = (at) => names[at] || at;
  const kind = (node) => /^CNm(\w+?)(?:Node)?::/.exec(node._class)?.[1];
  const counts = {};
  for (const node of nodes) counts[kind(node)] = (counts[kind(node)] ?? 0) + 1;
  return filled({
    variation: data.m_variationID === "Default" ? undefined : data.m_variationID,
    skeleton: data.m_skeleton,
    parameters: data.m_controlParameterIDs,
    virtual_parameters: data.m_virtualParameterIDs,
    states: nodes.filter((node) => kind(node) === "State").map((node) => named(node.m_nNodeIdx)),
    transitions: nodes.filter((node) => kind(node) === "Transition").map((node) => present({ to: named(node.m_nTargetStateNodeIdx), seconds: round(node.m_flDuration), easing: node.m_blendWeightEasing })),
    nodes: counts,
    uses: data.m_resources,
  });
}

export function variationDetails(text) {
  const data = dataOf(text);
  const { m_variationID, m_skeleton, m_data } = data.m_dataSet;
  return filled({ graph: data.m_graphDefinition, variation: m_variationID, skeleton: m_skeleton, uses: unique(references(text, "vnmclip").concat(references(text, "vnmgraph"))), slots: m_data?.length });
}

export function smartPropDetails(text) {
  const data = dataOf(text);
  const variables = (data.m_Variables ?? []).map((variable) => [
    variable.m_VariableName,
    filled({
      type: variable._class.replace("CSmartPropVariable_", "").toLowerCase(),
      label: variable.m_DisplayName,
      default: round(variable.m_DefaultValue),
      min: variable.m_flParamaterMinValue ?? variable.m_nParamaterMinValue,
      max: variable.m_flParamaterMaxValue ?? variable.m_nParamaterMaxValue,
    }),
  ]);
  const paths = unique([...text.matchAll(/"([\w./-]+\.(?:vmdl|vsmart|vmat))"/g)].map(([, path]) => path));
  return filled({ variables: Object.fromEntries(variables), uses: paths });
}

export function snapshotDetails(text) {
  const data = dataOf(text);
  return filled({ particles: data.num_particles, attributes: (data.attributes ?? []).map((attribute) => attribute.name) });
}
