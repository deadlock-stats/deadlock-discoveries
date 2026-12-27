/** The engine around the game: its settings, controller layouts, map scripts, sound graphs and the interface. */
import { parseKv3 } from "./parse.mjs";
import { parseVdf } from "./settings.mjs";

// Notes and places in Valve's editors, and the colour tables of image effects, which are pictures in all but name.
const EDITOR = /^(m_lut|m_vPosition|editor_pos|editor_size|_editor|generic_data_type|m_Description|m_Comment)$/;

/** A copy without editor leftovers, empty values and binary blobs. */
export function tidy(value) {
  if (Array.isArray(value)) return value.map(tidy);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, child]) => !EDITOR.test(key) && child !== null && child !== "" && !(typeof child === "object" && !Object.keys(child).length))
      .map(([key, child]) => [key, tidy(child)]),
  );
}

export const plainFile = (text) => tidy(parseKv3(text));

const unique = (matches) => [...new Set([...matches].map(([, found]) => found))].sort();
const filled = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => Object.keys(value).length));

/** What a screen is made of, without its markup. */
export function panelFacts(xml) {
  const elements = {};
  for (const [, tag] of xml.matchAll(/<([A-Za-z]\w*)/g)) {
    if (!/^(root|styles|scripts|include|snippets|snippet)$/.test(tag)) elements[tag] = (elements[tag] ?? 0) + 1;
  }
  return filled({
    elements,
    ids: unique(xml.matchAll(/\sid="([^"]+)"/g)),
    snippets: unique(xml.matchAll(/<snippet name="([^"]+)"/g)),
    texts: unique(xml.matchAll(/(#[A-Za-z]\w+)/g)),
    values: unique(xml.matchAll(/\{([a-z]:[\w:.-]+)\}/g)),
    includes: unique(xml.matchAll(/<include src="s2r:\/\/([^"]+)"/g)),
    images: unique(xml.matchAll(/s2r:\/\/(panorama\/images\/[^"')]+)/g)),
  });
}

/** Colours, fonts and named animations of a style sheet, without its rules. */
export function styleFacts(css) {
  return filled({
    defines: Object.fromEntries([...css.matchAll(/^@define\s+([\w-]+)\s*:\s*([^;]+);/gm)].map(([, name, value]) => [name, value.trim()])),
    colors: unique(css.matchAll(/(#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?|rgba?\([^)]*\))/g)),
    fonts: unique(css.matchAll(/font-family:\s*([^;]+);/g)),
    font_sizes: unique(css.matchAll(/font-size:\s*([^;]+);/g)),
    animations: unique(css.matchAll(/@keyframes\s+'?([\w-]+)'?/g)),
    images: unique(css.matchAll(/s2r:\/\/(panorama\/images\/[^"')]+)/g)),
  });
}

/** Width and height of an icon. */
export function iconSize(text) {
  const [, width, height] = /viewBox="[-\d.]+[ ,]+[-\d.]+[ ,]+([\d.]+)[ ,]+([\d.]+)"/.exec(text) ?? /<svg[^>]*width="([\d.]+)[^>]*height="([\d.]+)/.exec(text) ?? [];
  return width && [Number(width), Number(height)];
}

/** The classes a map can hold, from the tracker's dump: fields, inputs and outputs, without the help texts. */
export function entityClasses(text) {
  const found = {};
  let entry;
  let field;
  let code;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const [, kind, bases, name] = /^@(\w+)\s+(?:base\(([^)]*)\)\s*)?= (\S+)/.exec(line) ?? [];
    if (name) {
      entry = found[name] = { code_class: code, abstract: kind === "BaseClass" || undefined, base: bases?.split(/,\s*/) };
      code = undefined;
      continue;
    }
    const comment = /^\/\/ (\w+)(?:,.*)?$/.exec(line);
    if (comment && !raw.startsWith("\t")) code = comment[1];
    if (!entry) continue;
    const [, way, action, value] = /^(input|output)\s+(\w+)\((\w*)\)/.exec(line) ?? [];
    const [, key, type] = (!way && /^([\w.]+)\((\w+)\)/.exec(line)) || [];
    const [, choice, label] = /^"?(-?[\w.]+)"? : "([^"]*)"$/.exec(line) ?? [];
    if (way) (entry[`${way}s`] ??= {})[action] = value;
    else if (key) (entry.fields ??= {})[(field = key)] = type;
    else if (choice !== undefined && field) {
      if (typeof entry.fields[field] === "string") entry.fields[field] = {};
      entry.fields[field][choice] = label;
    }
  }
  return JSON.parse(JSON.stringify(found));
}

/** The channels the engine writes its log to, with the level and colour they start with. */
export const logChannels = (text) =>
  Object.fromEntries(
    [...text.matchAll(/^(.+?) \(verbosity: (\w+)(?:, ([^)]*?))?, color: ([0-9A-F]{8})\)\r?$/gm)].map(([, name, verbosity, flags, color]) => [
      name,
      { verbosity, ...(flags && { flags: flags.split(", ") }), ...(color !== "00000000" && { color: `#${color.toLowerCase()}` }) },
    ]),
  );

/** The interfaces each of the game's libraries offers. */
export function interfaces(text) {
  const found = {};
  let library;
  for (const line of text.split(/\r?\n/)) {
    if (/^\S/.test(line)) found[(library = line.trim())] = [];
    else if (line.trim()) found[library].push(line.trim());
  }
  return found;
}

/** gameinfo.gi without the folders to load from: those are where players add their mods. */
export function engineSettings(text) {
  const { GameInfo } = parseVdf(text);
  delete GameInfo.FileSystem;
  return GameInfo;
}
