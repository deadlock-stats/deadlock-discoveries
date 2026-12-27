/** What each shader can be told by a material: its switches and settings, never its code. */

const SHOWN_AS = { 1: "number", 2: "color", 3: "texture", 4: "numbers", 5: "switch", 6: "choice", 9: "numbers" };
// How many of the four values a setting really has, by the engine's number for its type.
const PARTS = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 1, 9: 1 };
// Larger than any setting: the engine's mark for no limit.
const NO_LIMIT = 999999999;

const NAME = /_pc_\d+_(\w+)\.vcs$/;
const text = (block, field) => new RegExp(`\\n\\t{3}\\t?${field} = "([^"]*)"`).exec(block)?.[1] || undefined;
const number = (block, field) => Number(new RegExp(`\\n\\t{3}\\t?${field} = (\\S+)`).exec(block)?.[1]);
const list = (block, field) => new RegExp(`\\n\\t{3}\\t?${field} =\\s*\\[([^\\]]*)\\]`).exec(block)?.[1].split(",").map((part) => part.trim()).filter(Boolean);
/** The items of a list of blocks, by the depth the list has in the file. */
const blocks = (source, field, depth) => {
  const at = source.indexOf(`\n${"\t".repeat(depth)}${field} = \n`);
  if (at < 0) return [];
  const end = source.indexOf(`\n${"\t".repeat(depth)}]`, at);
  return source.slice(at, end).split(`\n${"\t".repeat(depth + 1)}{`).slice(1);
};
const depthOf = (source, field) => new RegExp(`\\n(\\t+)${field} = \\n`).exec(source)?.[1].length;
const filled = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && !(typeof value === "object" && !Object.keys(value).length)));

/** `PBR,10 / Albedo,10 / 10` is the group `PBR / Albedo`; the numbers only sort. */
const group = (path) => path?.split("/").map((part) => part.replace(/,\s*-?\d+\s*$/, "").trim()).filter((part) => part && !/^-?\d+$/.test(part)).join(" / ") || undefined;

function setting(block) {
  const shown = SHOWN_AS[number(block, "m_uiType")];
  if (!shown) return undefined;
  const parts = PARTS[number(block, "m_type")] ?? 4;
  const values = (name) => (list(block, `m_fl${name}`) ?? list(block, `m_int${name}`))?.map(Number).slice(0, parts);
  const plain = (found) => (found?.length === 1 ? found[0] : found);
  const limit = (found) => (!found || found.every((value) => Math.abs(value) >= NO_LIMIT) ? undefined : plain(found));
  const isNumber = shown !== "texture" && shown !== "switch";
  return filled({
    group: group(text(block, "m_szUiGroup")),
    type: shown,
    default: shown === "switch" ? Boolean(values("Default")?.[0]) : plain(values("Default")),
    min: isNumber ? limit(values("Min")) : undefined,
    max: isNumber ? limit(values("Max")) : undefined,
    default_texture: text(block, "m_defaultInputTexture"),
    file_ending: text(block, "m_szTextureFileEnding"),
  });
}

/** Which switches need or exclude each other. A switch without a value stands for any that is on. */
function rule(block, names) {
  const [places, values] = [list(block, "m_argIndexArray"), list(block, "m_argValueArray")].map((found) => (found ?? []).map(Number));
  const of = places.map((place, i) => names[place] && names[place] + (values[i] >= 0 ? `=${values[i]}` : "")).filter(Boolean);
  const kind = text(block, "m_rule")?.replace("VFX_RULE_", "").toLowerCase();
  const allowed = kind === "allow_num" ? Number(list(block, "m_nExtraRuleData")?.[0]) : undefined;
  return of.length > 1 ? filled({ rule: kind, allowed, of, says: text(block, "m_szErrorString") }) : undefined;
}

/**
 * Every shader from its printed files.
 * @param files  { path: text }
 */
export function shaderSettings(files) {
  const found = {};
  for (const [path, printed] of Object.entries(files)) {
    const stage = NAME.exec(path)?.[1];
    if (!stage) continue;
    const source = printed.replaceAll("\r", "");
    const shader = (found[path.split("/").at(-1).replace(NAME, "")] ??= { description: undefined, features: {}, rules: [], settings: {} });
    if (stage === "features") {
      shader.description = /\n\tm_description = "([^"]*)"/.exec(source)?.[1] || undefined;
      const depth = depthOf(source, "m_staticComboArray") ?? 0;
      const switches = blocks(source, "m_staticComboArray", depth);
      for (const block of switches) {
        const options = [.../\n\t+m_stringArray =([\s\S]*?)\n\t+\]/.exec(block)?.[1].matchAll(/"([^"]*)"/g) ?? []].map(([, option]) => option);
        shader.features[text(block, "m_szName")] = filled({ label: text(block, "m_szAliasName"), min: number(block, "m_nMin"), max: number(block, "m_nMax"), options });
      }
      const names = switches.map((block) => text(block, "m_szName"));
      shader.rules = blocks(source, "m_staticComboRuleArray", depth).map((block) => rule(block, names)).filter(Boolean);
    }
    const depth = depthOf(source, "m_variableDescriptionArray");
    for (const block of depth ? blocks(source, "m_variableDescriptionArray", depth) : []) {
      const details = setting(block);
      if (details) shader.settings[text(block, "m_szName")] ??= details;
    }
  }
  return Object.fromEntries(Object.entries(found).map(([name, shader]) => [name, filled(shader)]).filter(([, shader]) => Object.keys(shader).length));
}
