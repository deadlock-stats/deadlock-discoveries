/** Gameplay entities of a map, the size of its trigger volumes, lanes and districts. */

import { present } from "./parse.mjs";

const number = (value) => (value === undefined || value === "" ? undefined : Number(value));
/** Speeds and bonuses are 0 when an entity does not use them. */
const used = (value) => number(value) || undefined;

/** The box around each brush model from its physics data, relative to the entity: { path: { min, max } }. */
export function volumes(text) {
  const found = {};
  for (const part of text.split(/^\[\d+\/\d+\] /m).slice(1)) {
    const corners = (name) => [...part.matchAll(new RegExp(`${name} = \\[ ([^\\]]+) \\]`, "g"))].map(([, list]) => list.split(",").map(Number));
    const lows = corners("m_vMin(?:Bounds)?");
    const highs = corners("m_vMax(?:Bounds)?");
    if (!lows.length || lows.length !== highs.length) continue;
    const reach = (points, pick) => [0, 1, 2].map((axis) => pick(...points.map((point) => point[axis])));
    found[part.slice(0, part.search(/_c\s/))] = { min: reach(lows, Math.min), max: reach(highs, Math.max) };
  }
  return found;
}

/** Position nodes of a path, relative to the entity; each row also holds two tangents. */
const pathOf = (text) => {
  const rows = [...(text ?? "").matchAll(/\[([^[\]]+)\]/g)].map(([, row]) => row.split(",").map((part) => part.trim()).filter(Boolean).map(Number));
  return rows.length ? rows.map((row) => row.slice(0, 3)) : undefined;
};

/** What an entity holds besides its class, name and place. */
export function entityDetails(entity, sizes) {
  const model = /"?(maps\/[^"]+\.vmdl)"?$/.exec(entity.model ?? "")?.[1];
  const connects = [entity.connecting_node_01, entity.connecting_node_02, entity.connecting_node_03].filter(Boolean);
  const guards = [entity.guard_boss_name, entity.secondary_guard_boss_name, entity.tertiary_guard_boss_name].filter(Boolean);
  return present({
    size: sizes[model],
    path: pathOf(entity.pathNodes),
    lane_slot: number(entity.LaneSlot),
    boss: entity.BossName,
    health: entity.building_health ?? entity.health,
    attack_cone: entity.attack_cone,
    vulnerable_after: entity.vulnerable_cover_id && Number(entity.vulnerable_cover_id),
    cover_group: used(entity.CoverGroupID),
    backdoor_trigger: entity.BackdoorProtectionTrigger,
    district: number(entity.district_number),
    interior: number(entity.interior_type),
    ping_location: number(entity.ping_location),
    marker: number(entity.MarkerType),
    objective_position: number(entity.objective_position),
    path_id: entity.path_uniqueid,
    path_index: entity.path_Index,
    guarded_by: guards.length ? guards : undefined,
    speed_to_base_bonus: used(entity.speed_multiplier_to_base_bonus),
    speed_from_base_bonus: used(entity.speed_multiplier_from_base_bonus),
    capturable: entity.capturable,
    no_zipping_to: entity.disable_zipping_to,
    tunnel_id: entity.tunnel_id,
    tunnel_exit: entity.is_exit,
    connects: connects.length ? connects : undefined,
    jumps_to: entity.classname === "trigger_catapult" ? entity.target : undefined,
    launch_speed: used(entity.launch_speed),
    teleport_to: entity.ExitPoint,
    delay: used(entity.Delay),
    opens_within_meters: used(entity.trigger_distance_meters),
    shop_open: entity.IsShopOpen,
  });
}

/** The game numbers the districts from 1, in the order of this list. */
export const districts = (generic, nameOf) =>
  Object.fromEntries(
    generic.m_MapDistrictLocalization.map(({ m_strDistrict, m_strBuilding }, index) => {
      const clean = (token) => nameOf(token)?.replace(/\s*:\s*$/, "").trim() || undefined;
      return [index + 1, { key: m_strDistrict, name: clean(m_strDistrict), building: clean(m_strBuilding) }];
    }),
  );

export const lanes = (generic, nameOf) =>
  Object.fromEntries(
    generic.m_LaneInfo
      .map((lane, index) => [index, { name: nameOf(lane.m_strLaneName), color: lane.m_Color, minimap_color: lane.m_MinimapColor }])
      .filter(([, lane]) => lane.color),
  );

/** What each entity of a map sets off in others, in the order of the map's own list. */
export function entityLinks(text) {
  return text
    .split(/^\s*m_connections = */m)
    .slice(1)
    .map((block) =>
      [...block.matchAll(/m_outputName = "([^"]*)"\s+m_targetType = \S+\s+m_targetName = "([^"]*)"\s+m_inputName = "([^"]*)"\s+m_overrideParam = "([^"]*)"\s+m_flDelay = (\S+)\s+m_nTimesToFire = (\S+)/g)].map(
        ([, on, target, input, value, delay, times]) =>
          present({ on, target, input, value: value || undefined, delay: used(Number(delay)), times: Number(times) < 0 ? undefined : Number(times) }),
      ),
    );
}

// Baked light boxes and Valve's build bookkeeping.
const NOT_KEPT = /^(precomputed\w*|compile_source_id|handshake|classname)$/;

/** Every field of every entity by class. What most entities of a class share stands once, under `common`; null means a field is not set. */
export function entityFields(entities) {
  const classes = {};
  for (const entity of entities) (classes[entity.classname ?? "unnamed"] ??= []).push(entity);
  return Object.fromEntries(
    Object.entries(classes).map(([name, list]) => {
      const counts = {};
      for (const entity of list) {
        for (const [key, value] of Object.entries(entity)) {
          if (NOT_KEPT.test(key)) continue;
          const text = JSON.stringify(value);
          const known = (counts[key] ??= new Map());
          known.set(text, (known.get(text) ?? 0) + 1);
        }
      }
      const common = {};
      for (const [key, known] of Object.entries(counts)) {
        const [text, count] = [...known].reduce((most, next) => (next[1] > most[1] ? next : most));
        if (count > 1 && count > list.length / 2) common[key] = text;
      }
      const own = list.map((entity) =>
        Object.fromEntries([
          ...Object.entries(entity).filter(([key, value]) => !NOT_KEPT.test(key) && common[key] !== JSON.stringify(value)),
          ...Object.keys(common).filter((key) => !(key in entity)).map((key) => [key, null]),
        ]),
      );
      return [name, { common: Object.fromEntries(Object.entries(common).map(([key, text]) => [key, JSON.parse(text)])), entities: own }];
    }),
  );
}

/**
 * How often each model, and each material of the merged parts, is drawn in a level. Never where.
 * @param nodes      the printed world nodes
 * @param materials  { merged part: its material }
 */
export function placedParts(nodes, materials) {
  const models = {};
  const merged = {};
  const count = (path, times) => {
    if (!path.startsWith("maps/")) models[path] = (models[path] ?? 0) + times;
    else if (materials[path]) merged[materials[path]] = (merged[materials[path]] ?? 0) + times;
  };
  for (const node of nodes) {
    const text = node.replaceAll("\r", "");
    for (const list of ["m_sceneObjects", "m_aggregateSceneObjects"]) {
      const at = text.indexOf(`\n\t${list} = \n`);
      if (at < 0) continue;
      for (const block of text.slice(at, text.indexOf("\n\t]", at)).split("\n\t\t{").slice(1)) {
        const path = /\n\t\t\tm_renderableModel = resource:"([^"]+)"/.exec(block)?.[1];
        // A part with levels of detail stands in the list once per level. Only the nearest counts.
        const levels = [...block.matchAll(/\n\t+m_nLODGroupMask = (\d+)/g)].map(([, mask]) => Number(mask));
        if (path) count(path, list === "m_sceneObjects" ? 1 : levels.filter((mask) => !mask || mask % 2).length);
      }
    }
  }
  const most = (counts) => Object.fromEntries(Object.entries(counts).filter(([, times]) => times).sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1)));
  return { models: most(models), materials: most(merged) };
}
