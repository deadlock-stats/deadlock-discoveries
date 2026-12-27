/** The mesh that troopers, neutrals and bots walk on, read from a map's .nav file (versions 35 and 36). */
import { parseKv3 } from "./parse.mjs";

const MAGIC = 0xfeedface;
const KV3_START = Buffer.from("0533564b", "hex");
const KV3_END = Buffer.from("00ddeeff", "hex");
const round = (value) => Math.round(value * 10) / 10;

/** Corners as points; areas by id with their hull, their corners' numbers and the areas each edge leads to. */
export function navMesh(file) {
  if (file.readUInt32LE(0) !== MAGIC) throw new Error("not a navigation file");
  const version = file.readUInt32LE(4);
  if (version < 35 || version > 36) throw new Error(`navigation file version ${version} is not known`);
  let at = 16;
  const byte = () => file[at++];
  const int = () => file.readUInt32LE((at += 4) - 4);
  const point = () => Array.from({ length: 3 }, () => round(file.readFloatLE((at += 4) - 4)));
  // Valve's own settings sit in between as binary blocks.
  const skipBlock = () => {
    const start = file.indexOf(KV3_START, at);
    if (start < 0 || start - at > 32) throw new Error(`navigation file: no settings block at ${at}`);
    at = file.indexOf(KV3_END, start) + KV3_END.length;
  };

  if (version >= 36) skipBlock();
  const corners = Array.from({ length: int() }, point);
  const shapes = Array.from({ length: int() }, () => {
    const shape = Array.from({ length: byte() }, int);
    at += 4;
    return shape;
  });
  if (version >= 36) skipBlock();
  else at += 8;
  const areas = {};
  const count = int();
  for (let i = 0; i < count; i++) {
    const id = int();
    const flags = file.readBigInt64LE((at += 8) - 8);
    const hull = byte();
    const shape = shapes[int()];
    at += 4;
    const edges = shape.map(() => Array.from({ length: int() }, () => [int(), int()][0]));
    at += 5;
    const ladders = [Array.from({ length: int() }, int), Array.from({ length: int() }, int)].flat();
    areas[id] = {
      hull,
      corners: shape,
      ...(edges.some((edge) => edge.length) && { edges }),
      ...(flags && { flags: Number(flags) }),
      ...(ladders.length && { ladders }),
    };
  }
  if (Object.keys(areas).length !== count || at > file.length) throw new Error("navigation file: areas do not add up");
  return { corners, areas };
}

/** The settings Valve built the mesh with, from the summary Source 2 Viewer prints. */
export function navSettings(text) {
  const settings = {};
  for (const [, key, value] of text.matchAll(/^([A-Z][^:\n]*): *(.*?)\r?$/gm)) {
    const [, hull, name] = /^Hull (\d+) (.+)$/.exec(key) ?? [];
    const target = hull ? ((settings.hulls ??= {})[hull] ??= {}) : settings;
    const field = (name ?? key).toLowerCase().replaceAll(" ", "_");
    if (value !== "") target[field] = value === "True" ? true : value === "False" ? false : Number.isNaN(Number(value)) ? value : Number(value);
  }
  return settings;
}

/** The coarse graph over the mesh that long routes are planned on. */
export function navGraph(text) {
  const { hulls } = parseKv3(text.slice(text.indexOf("<!--")));
  return Object.fromEntries(
    hulls.flatMap((hull) =>
      hull.nodes.map((node) => [
        `${hull.hull_index}/${node.i}`,
        {
          center: node.center.map(round),
          areas: node.nav_ids,
          connections: (node.connections ?? []).map((to) => ({ node: to.node_index, area: to.nav_id, cost: round(to.cost) })),
          flow_map: node.flow_map,
        },
      ]),
    ),
  );
}
