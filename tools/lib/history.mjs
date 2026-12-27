/** Which value changed in which update, from the old versions of the game's files that SteamDB's tracker keeps. */
import { Worker } from "node:worker_threads";

import { defaultBuilds } from "./builds.mjs";
import { engineSettings, entityClasses } from "./engine.mjs";
import { soundMixer } from "./media.mjs";
import { download } from "./metadata.mjs";
import { mergedNames, nameTexts } from "./names.mjs";
import { parseConsole, parseGameEvents, parseKv3, parseTokens } from "./parse.mjs";
import { matchConfig, parseVdf } from "./settings.mjs";
import { BASES, DRAFTS } from "./tables.mjs";
import { lineChanges, trackerCopy, versions } from "./tracker.mjs";

const PAK = "game/citadel/pak01_dir";
const MAIN = ["heroes", "abilities", "npc_units", "modifiers", "generic_data", "misc"];
const asTexts = (object) => new Map(Object.entries(object).map(([key, value]) => [key, JSON.stringify(value)]));
/** Entries of a small file are listed under the file's name. */
const underFile = (path, found) => new Map([...found].map(([key, value]) => [`${path.replace(`${PAK}/`, "").replace("game/", "")}: ${key}`, value]));
const readBlock = (block) => parseKv3(`{ value = ${block}\n}`).value;

/** A text file with settings: its sections, or those of the one section around them. */
export function settingEntries(path, text) {
  if (path.endsWith(".gi")) return engineSettings(text);
  if (path.endsWith(".cfg")) return matchConfig(text);
  if (path.endsWith("soundmixers.txt")) {
    const { groups, mixers, layers } = soundMixer(text);
    const named = (kind, table) => Object.entries(table).map(([name, value]) => [`${kind} ${name}`, value]);
    return Object.fromEntries([...named("group", groups), ...named("mixer", mixers), ...named("layer", layers)]);
  }
  const found = /^\uFEFF?<!-- kv3/.test(text) ? parseKv3(text) : parseVdf(text);
  const [first, ...others] = Object.values(found);
  return !others.length && first && typeof first === "object" && !Array.isArray(first) ? first : found;
}

/** Builds by title, so that a new one does not shift the others. */
const buildEntries = (text, nameOf, keyOf) =>
  Object.fromEntries(
    Object.entries(defaultBuilds(text, nameOf, keyOf)).map(([hero, builds]) => [
      hero,
      Object.fromEntries(builds.map(({ title, categories, ability_order }) => [title, { ability_order, ...Object.fromEntries(categories.map(({ name, items }, i) => [name ?? `category ${i}`, items.map(({ item }) => item)])) }])),
    ]),
  );

/** Every table of the history: the files it comes from, and how to read their entries as texts, which are only taken apart where they changed. */
const SOURCES = {
  ...Object.fromEntries(MAIN.map((table) => [table, { paths: [`${PAK}/scripts/${table}.vdata`], entries: (_, text) => entryTexts(text), read: readBlock }])),
  small_tables: {
    paths: [`:(glob)${PAK}/scripts/**/*.vdata`, `:(glob)${PAK}/stats/*.vdata`, `:(glob)${PAK}/events/*.vdata`, `:(glob)${PAK}/soundstacks/*.vdata`],
    skip: new RegExp(`scripts/(${MAIN.join("|")})\\.vdata$|/tools/|staging`),
    entries: (path, text) => underFile(path, entryTexts(text)),
    read: readBlock,
  },
  sounds: { paths: [`${PAK}/soundevents`], skip: /\.(?!vsndevts$)\w+$/, entries: (_, text) => entryTexts(text), read: readBlock },
  settings: {
    paths: [`:(glob)${PAK}/scripts/*.txt`, `${PAK}/cfg`, "game/citadel/cfg", "game/citadel/gameinfo.gi"],
    skip: /book_library|staging|(?<!\.(txt|cfg|gi))$/,
    entries: (path, text) => underFile(path, asTexts(settingEntries(path, text))),
  },
  default_builds: { paths: [`${PAK}/cfg/valve_builds.kv3`], entries: (_, text, { names, ids }) => asTexts(buildEntries(text, (token) => names[token?.replace(/^#|:f$/g, "")], (id) => ids[id])) },
  names: {
    paths: [":(glob)game/citadel/resource/localization/**/*_english.txt"],
    skip: /citadel_(generated_vo|patch_notes|dev)_/,
    entries: (path, text) => new Map(nameTexts(parseTokens(text)).map(([key, name]) => [`${path}: ${key}`, JSON.stringify(name)])),
    merge: mergedNames,
  },
  game_events: { paths: [`${PAK}/resource/game.gameevents`], entries: (_, text) => asTexts(parseGameEvents(text)) },
  console_variables: { paths: ["DumpSource2/convars.txt"], entries: (_, text) => asTexts(parseConsole(text, true)) },
  console_commands: { paths: ["DumpSource2/commands.txt"], entries: (_, text) => asTexts(parseConsole(text, false)) },
  downloads: { paths: ["manifests"], entries: (path, text) => asTexts({ [/\d+/.exec(path)?.[0]]: download(text) }) },
  entity_classes: { paths: ["DumpSource2/entities/server.fgd"], entries: (_, text) => asTexts(entityClasses(text)) },
};
const FILE_LIST = `${PAK}.txt`;

/** The text of every entry: only those that changed need to be read. */
export function entryTexts(text) {
  const found = new Map();
  for (const [, key, block] of text.matchAll(/^\t("[^"]*"|[\w./]+) = (.*(?:\r?\n\t[\t{}[\]].*)*)/gm)) found.set(key.replace(/^"|"$/g, "").replace(/\\(.)/g, "$1"), block);
  return found;
}

// Lists whose items have a name of their own are compared by it, so that a new item does not shift all others.
const NAMES = ["m_strPropertyName", "m_eValueType", "m_strName"];
const listKeys = (list) => {
  const name = NAMES.find((field) => list.every((item) => typeof item?.[field] === "string"));
  const names = name && list.map((item) => item[name]);
  return names && new Set(names).size === names.length ? names : list.map((_, i) => i);
};

/** { "a.b.0.c": value }. A list of plain values stays one value. */
export function flat(value, path = "", found = {}) {
  if (Array.isArray(value) && value.some((item) => item && typeof item === "object")) {
    const keys = listKeys(value);
    value.forEach((item, i) => flat(item, path ? `${path}.${keys[i]}` : String(keys[i]), found));
  } else if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) flat(child, path ? `${path}.${key}` : key, found);
  } else found[path] = typeof value === "number" && !Number.isSafeInteger(value) ? Number(value.toPrecision(6)) : value;
  return found;
}

// The game wrote many numbers as text at first; "20" turning into 20 changes nothing.
const plain = (value) => (typeof value === "string" && value.trim() && !Number.isNaN(Number(value)) ? Number(value) : value);
const same = (a, b) => plain(a) === plain(b) || JSON.stringify(a) === JSON.stringify(b);

/** Follows every field of every entry: { entry: { since, until, fields: { path: [[client, value], …] } } }, null while a field or entry is not there. */
export function follower({ entries: entriesOf, read = JSON.parse }, context) {
  const entries = {};
  const dates = {};
  const keysOf = new Map();
  const placeOf = new Map();
  const blocks = new Map();
  const unread = [];
  return {
    entries,
    unread,
    dates,
    add({ client, date, files }) {
      dates[client] = date;
      const now = files.flatMap(({ path, text }) => {
        try {
          return [[path, text === undefined ? new Map() : entriesOf(path, text, context)]];
        } catch (error) {
          // Valve's own typos, put right in a later update: until then the version before counts.
          unread.push(`${path} at ${client}: ${error.message}`);
          return [];
        }
      });
      const gone = new Set();
      for (const [path, found] of now) {
        for (const key of keysOf.get(path) ?? []) if (!found.has(key) && placeOf.get(key) === path) gone.add(key);
        keysOf.set(path, [...found.keys()]);
      }
      for (const [path, found] of now) {
        for (const [key, block] of found) {
          // An entry can move to another file.
          gone.delete(key);
          placeOf.set(key, path);
          if (blocks.get(key) === block) continue;
          blocks.set(key, block);
          const entry = (entries[key] ??= { since: client, fields: {} });
          delete entry.until;
          const values = flat(read(block));
          const put = (field, value) => {
            const line = entry.fields[field] ?? [];
            // Several builds can carry the same version number; the last one counts.
            if (line.at(-1)?.[0] === client) line.pop();
            if (!same(line.at(-1)?.[1] ?? null, value)) line.push([client, value]);
            if (line.length) entry.fields[field] = line;
            else delete entry.fields[field];
          };
          for (const [field, value] of Object.entries(values)) put(field, value);
          for (const field of Object.keys(entry.fields)) if (!(field in values)) put(field, null);
        }
      }
      for (const key of gone) {
        entries[key].until = client;
        blocks.delete(key);
        placeOf.delete(key);
      }
    },
  };
}

/** The file list as { path: { since, until, changed: [client, …] } }. A file counts as changed when its checksum is another one. */
export function fileFollower() {
  const files = {};
  const dates = {};
  const pathOf = (line) => /^(\S.*?)(?:_c)? CRC:/.exec(line)?.[1];
  return {
    files,
    dates,
    add({ client, date, added, removed }) {
      dates[client] = date;
      const now = new Set(added.map(pathOf).filter(Boolean));
      for (const path of removed.map(pathOf)) if (path && !now.has(path) && files[path]) files[path].until = client;
      for (const path of now) {
        const file = files[path];
        if (!file) files[path] = { since: client, changed: [] };
        else {
          delete file.until;
          if (file.since !== client && file.changed.at(-1) !== client) file.changed.push(client);
        }
      }
    },
  };
}

export async function followTable(folder, head, name, context) {
  if (name === "files") {
    const list = fileFollower();
    for await (const update of lineChanges(folder, head, FILE_LIST)) list.add(update);
    return { files: list.files, dates: list.dates };
  }
  const { paths, skip, merge = (entries) => entries, ...source } = SOURCES[name];
  const history = follower(source, context);
  for await (const update of versions(folder, head, paths, skip)) history.add(update);
  return { entries: merge(history.entries), dates: history.dates, unread: history.unread };
}

/** Each table on its own thread: the abilities alone are two gigabytes of text. */
export async function readHistory(folder, context) {
  const head = await trackerCopy(folder, [...Object.values(SOURCES).flatMap(({ paths }) => paths), FILE_LIST]);
  const read = (name) =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL("./history-worker.mjs", import.meta.url), { workerData: { folder, head, name, context } });
      worker.on("message", (found) => resolve([name, found]));
      worker.on("error", (error) => reject(new Error(`${name}: ${error.message}`)));
      worker.on("exit", (code) => reject(new Error(`History of ${name} stopped with ${code} before it was done`)));
    });
  return Object.fromEntries(await Promise.all([...Object.keys(SOURCES), "files"].map(read)));
}

export const HIDDEN = "(not released)";

/**
 * The fields of released entries that ever changed. A value that names something unreleased is replaced, so that the
 * time it was there still shows.
 * @param keep   the entries to list
 * @param isOut  tests a text for unreleased content
 */
export function changedFields(entries, keep, isOut) {
  const isDraft = (path) => path.split(".").some((part) => DRAFTS.has(part) || BASES.has(part) || isOut(part));
  const names = (value) => (typeof value === "string" ? isOut(value) : Array.isArray(value) && value.some(names));
  const found = {};
  for (const key of keep) {
    const entry = entries[key];
    if (!entry) continue;
    const fields = {};
    for (const [path, line] of Object.entries(entry.fields)) {
      if ((line.length === 1 && line[0][0] === entry.since) || isDraft(path)) continue;
      const shown = line.map(([client, value]) => [client, names(value) ? HIDDEN : value]).filter(([, value], i, all) => !i || !same(value, all[i - 1][1]));
      if (shown.some(([, value]) => value !== null && value !== HIDDEN)) fields[path || "value"] = shown;
    }
    found[key] = { since: entry.since, ...(entry.until && { until: entry.until }), ...(Object.keys(fields).length && { fields }) };
  }
  return found;
}

const folderOf = (path) => path.slice(0, path.lastIndexOf("/") + 1);

/**
 * Today's files as [since, …clients that changed it], and the removed ones as [since, until].
 * A removed file is only listed when its folder is still in use: the folder of something dropped would name it.
 * @param isShown  tests a path, and whether the file is gone
 */
export function fileHistory(all, isShown) {
  const files = {};
  const removed = {};
  const folders = new Set();
  const list = Object.entries(all).filter(([path, { until }]) => isShown(path, Boolean(until)));
  for (const [path, { since, until, changed }] of list) {
    if (until) continue;
    files[path] = [since, ...changed];
    folders.add(folderOf(path));
  }
  for (const [path, { since, until }] of list) if (until && folders.has(folderOf(path))) removed[path] = [since, until];
  return { files, removed };
}

// Tables with so many entries that an update only gives their number.
const COUNTED = new Set(["sounds"]);

/** The same by update: which entries came, went, and changed in how many fields; how many files and sounds. */
export function byUpdate(tables, { files, removed }, dates) {
  const updates = {};
  const first = Math.min(...Object.keys(dates).map(Number));
  const at = (client, table) => ((updates[client] ??= { date: dates[client] })[table] ??= {});
  const count = (client, table, kind) => (at(client, table)[kind] = (at(client, table)[kind] ?? 0) + 1);
  for (const [table, entries] of Object.entries(tables)) {
    for (const [key, { since, until, fields = {} }] of Object.entries(entries)) {
      const changed = {};
      for (const line of Object.values(fields)) for (const [client] of line) if (client !== since) changed[client] = (changed[client] ?? 0) + 1;
      if (COUNTED.has(table)) {
        if (since !== first) count(since, table, "added");
        for (const client of Object.keys(changed)) count(client, table, "changed");
        continue;
      }
      if (since !== first) (at(since, table).added ??= []).push(key);
      if (until) (at(until, table).removed ??= []).push(key);
      for (const [client, fieldCount] of Object.entries(changed)) (at(client, table).changed ??= {})[key] = fieldCount;
    }
  }
  for (const [since, ...changed] of Object.values(files)) {
    if (since !== first) count(since, "files", "added");
    for (const client of changed) count(client, "files", "changed");
  }
  for (const [, until] of Object.values(removed)) count(until, "files", "removed");
  return updates;
}
