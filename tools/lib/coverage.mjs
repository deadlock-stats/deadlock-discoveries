/** Says for every file type and table field of the game where it is in data/, or why it is not. */

const ART = "the art itself is Valve's";
const PLACES = {
  vsnd: { data: ["sounds/lengths", "sounds/loudness", "sounds/loops", "sounds/formats"], not: `the sound: ${ART}` },
  vpcf: { data: ["effects/particles"], not: "the full settings of every part: over 500 MB" },
  vtex: { data: ["images/sizes", "images/looks", "images/sheets"], not: `the image: ${ART}` },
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
  vnmskel: { data: ["animations/skeletons", "animations/bone_masks"] },
  vdata: { data: ["tables/*", "engine/tables", "and the prepared tables made from them"] },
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

const FIELDS = "a baked field of the whole map";
const MAP_PLACES = {
  vents: { data: ["maps/*/entities", "maps/*/entity_fields", "maps/scenes"] },
  vmdl: { data: ["maps/*/entities (size of the triggers)"], not: "the parts of the level: Valve's artwork" },
  vmat: { data: ["maps/*/parts"], not: "the settings of materials made for single level parts" },
  vtex: { not: "baked light" },
  vwrld: { not: "where the parts of the level stand: Valve's artwork" },
  vwnod: { data: ["maps/*/parts"], not: "where the parts of the level stand: Valve's artwork" },
  vmap: { not: "a head that only names the other files, in links/uses" },
  vrman: { not: "a list of the files to load, in links/uses" },
  vvis: { not: `what can be seen from where: ${FIELDS}` },
  vphys: { not: "the collision of the level: Valve's artwork" },
  nav: { data: ["maps/*/nav_areas", "maps/*/nav_corners", "maps/*/nav_settings"] },
  navflowmap: { data: ["maps/*/nav_graph"] },
  navspace: { not: `the space for flying NPCs: ${FIELDS}` },
  sareverb: { not: `echo: ${FIELDS}` },
  sapaths: { not: `the ways sound takes: ${FIELDS}` },
  dat: { not: `light for moving things: ${FIELDS}` },
  kv3: { not: "leftovers of building the map" },
  dimensions: { not: "leftovers of building the map" },
};

/** Counts per file type in the archives of all maps. */
export function mapCoverage(paths) {
  const types = {};
  for (const path of paths) {
    const type = /\.([a-z0-9]+)$/.exec(path)?.[1] ?? "other";
    (types[type] ??= { files: 0 }).files++;
  }
  for (const [type, entry] of Object.entries(types)) {
    const { data, not } = MAP_PLACES[type] ?? { not: "NEW: not looked at yet" };
    if (data) entry.in_data = data;
    if (not) entry.not_in_data = not;
  }
  return types;
}

const PROGRAM = "a program file";
// The first line that fits a path says where it is in data/.
const LOOSE = [
  [/^core\/tools\//, "the editor", { not: "pictures and settings of Valve's editor, not of the game" }],
  [/\.webm$/, "videos", { data: ["files/videos"], not: `the video: ${ART}` }],
  [/\.(ttf|otf)$/, "fonts", { data: ["files/fonts"], not: "the font itself" }],
  [/fonts\/.*\.conf$/, "font rules", { not: "standard rules for drawing fonts" }],
  [/\/localization\//, "texts", { data: ["names/*", "names/text_keys"], not: "descriptions and lore: Valve's writing" }],
  [/^core\/.*_(?!english)[a-z]+\.txt$/, "engine texts in other languages", { data: ["names/engine_text_keys (the English file has the same keys)"] }],
  [/\/resource\/\w+\.txt$/, "engine texts", { data: ["names/engine_text_keys"], not: "the texts" }],
  [/^citadel_\w+\/pak01_\w+\.vpk$/, "archives of other languages", { data: ["files/language_packs"], not: `the drawings: ${ART}` }],
  [/pak01_\w+\.vpk$/, "main archives", { data: ["assets/*", "engine/files", "coverage/files"] }],
  [/shaders_\w+\.vpk$/, "shaders", { data: ["engine/shaders", "engine/shader_settings"], not: "the shaders: Valve's code" }],
  [/\/maps\/.*\.vpk$/, "maps", { data: ["maps/*", "coverage/maps"] }],
  [/\.gi$/, "engine settings", { data: ["engine/game_settings", "engine/core_settings"], not: "the short files that switch to another language" }],
  [/_mapping\w*\.vdf$/, "controller layouts", { data: ["settings/controllers"] }],
  [/steam_input_manifest\.vdf$/, "controller actions", { data: ["settings/steam_input"] }],
  [/user_keys_\w*default\.vcfg$/, "default keys", { data: ["settings/default_keys"] }],
  [/\.vcfg$/, "setting templates", { not: "empty templates, and a list of bones for Valve's film tool" }],
  [/\/cfg\/.*\.cfg$/, "match settings", { data: ["settings/match_configs"], not: "files for tools and tests" }],
  [/\.(dll|exe|signatures)$/, "programs", { data: ["console/*", "engine/interfaces", "engine/log_channels", "engine/entity_classes_*"], not: PROGRAM }],
  [/legalnotices\.txt$/, "licenses", { not: "licenses of code by others" }],
  [/steam\.inf$/, "version", { data: ["meta.json"] }],
  [/\.(bmp|png|jpg|tga|gif|ico|res)$/, "mouse pointers and icons", { not: `images: ${ART}` }],
];

/** The same for the files next to the archives. */
export function looseCoverage(paths) {
  const groups = {};
  for (const path of paths) {
    const short = path.replace("game/", "");
    const [, group, { data, not }] = LOOSE.find(([pattern]) => pattern.test(short)) ?? [undefined, "other", { not: "NEW: not looked at yet" }];
    const entry = (groups[group] ??= { files: 0, ...(data && { in_data: data }), ...(not && { not_in_data: not }) });
    entry.files++;
    if (group === "other") (entry.paths ??= []).push(short);
  }
  return groups;
}

export const newTypes = (coverage) => Object.keys(coverage).filter((type) => coverage[type].not_in_data?.startsWith("NEW"));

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
