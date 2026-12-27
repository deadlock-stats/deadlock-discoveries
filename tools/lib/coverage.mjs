/** Says for every file type and table field of the game where it is in data/, or why it is not. */

const ART = "the art itself is Valve's";
const PLACES = {
  vsnd: { data: ["sounds/lengths", "sounds/loops", "sounds/formats"], not: `the sound: ${ART}` },
  vpcf: { data: ["effects/particles"], not: "the full settings of every part: over 500 MB" },
  vtex: { data: ["images/sizes"], not: `the image: ${ART}` },
  vnmclip: { data: ["animations/clips"], not: `the movement: ${ART}` },
  vmdl: { data: ["models/details", "models/hero_bones", "models/hero_attachments", "models/hero_hitboxes"], not: `the mesh: ${ART}` },
  vmat: { data: ["models/materials"] },
  vnmgraph: { data: ["animations/graphs"], not: "how the nodes are wired" },
  vcd: { data: ["sounds/conversations"], not: "scenes outside of conversations, and what is said" },
  vsvg: { data: ["interface/icons"], not: `the drawing: ${ART}` },
  vcss: { data: ["interface/styles"], not: "the rules: Valve's code" },
  vxml: { data: ["interface/panels"], not: "the markup: Valve's code" },
  vsmart: { data: ["models/smart_props"], not: "how the parts are put together" },
  vsndevts: { data: ["sounds/soundevents"] },
  vsnap: { data: ["effects/snapshots"], not: "the points" },
  vrr: { data: ["speech/rules", "speech/conditions", "speech/priorities"], not: "what is said" },
  vnmskel: { data: ["animations/skeletons"], not: "bone weights of the masks" },
  vdata: { data: ["tables/*", "and the prepared tables made from them"] },
  vsndstck: { data: ["sounds/stacks"] },
  vnmvar: { data: ["animations/graph_variations"] },
  vmix: { data: ["sounds/graphs"] },
  txt: { data: ["tables/small_files", "settings/*", "sounds/soundscapes"], not: "tools/ and an unused test book" },
  vpost: { data: ["effects/post_processing"], not: "the colour tables: pictures in all but name" },
  vpulse: { data: ["maps/scripts"], not: "Valve's test maps" },
  vrman: { data: ["engine/manifests"] },
  vsurf: { data: ["physics/surfaces"] },
  vdsp: { data: ["sounds/room_effects"] },
  lst: { data: ["settings/key_bindings"] },
  kv3: { data: ["heroes/default_builds"] },
  gameevents: { data: ["events/game_events"] },
  vts: { not: "scripts of the interface: Valve's code" },
  lua: { not: "a single empty template" },
  sofa: { not: "measurements for spatial sound, made by others" },
  res: { not: "colours of the old developer windows" },
  png: { not: `images: ${ART}` },
  css: { not: "style of a developer window" },
  cfg: { not: "keys of the developer interface" },
  vpdi: { not: "a packed list of interface images, all of them in assets/" },
  vfont: { not: `a font: ${ART}` },
  vcdlist: { not: "a list of the scenes, all of them in assets/" },
};

/** Counts per file type. A type nobody has looked at yet is marked, so that a game update cannot add one unnoticed. */
export function fileCoverage(paths, isHidden) {
  const types = {};
  for (const path of paths) {
    const type = /\.([a-z0-9]+?)(?:_c)?$/.exec(path)?.[1] ?? "other";
    const entry = (types[type] ??= { files: 0, released: 0 });
    entry.files++;
    if (!isHidden(path)) entry.released++;
  }
  for (const [type, entry] of Object.entries(types)) {
    const { data, not } = PLACES[type] ?? { not: "NEW: not looked at yet" };
    if (data) entry.in_data = data;
    if (not) entry.not_in_data = not;
  }
  return types;
}

export const newTypes = (coverage) => Object.keys(coverage).filter((type) => !PLACES[type]);

function fieldsIn(value, found = new Set()) {
  if (Array.isArray(value)) for (const child of value) fieldsIn(child, found);
  else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (/^(m_|_)\w+$/.test(key)) found.add(key);
      fieldsIn(child, found);
    }
  }
  return found;
}

/** Compares a table of the game with the copy in data/: how many entries and fields came over, and which did not. */
export function tableCoverage(source, kept) {
  const same = Object.fromEntries(Object.keys(kept).map((key) => [key, source[key]]));
  const [before, after] = [fieldsIn(same), fieldsIn(kept)];
  const missing = [...before].filter((field) => !after.has(field));
  return { entries: Object.keys(source).length, released: Object.keys(kept).length, fields: before.size, fields_in_data: after.size, ...(missing.length && { fields_not_in_data: missing.sort() }) };
}
