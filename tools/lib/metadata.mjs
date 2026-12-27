/** Lists SteamDB's tracker reads out of the game's programs: script functions, network fields, files loaded at the start, download sizes. */
import { present } from "./parse.mjs";

const lines = (text) => text.replaceAll("\r", "").split("\n");
const filled = (object) => present(Object.fromEntries(Object.entries(object).map(([key, value]) => [key, value || undefined])));

/** `PVAL_ENUM:ELane nLane "Lane", PVAL_INT n "Count" = 3` as { nLane: "enum ELane", n: "int = 3" }. */
function parameters(list) {
  const found = [...(list ?? "").matchAll(/(PVAL_\S+) (\w+) "[^"]*"(?: = (.+?))?(?=, PVAL_|$)/g)].map(([, type, name, preset]) => [
    name,
    type.replace(/PVAL_(\w+)/g, (_, kind) => kind.toLowerCase()).replaceAll(":", " ") + (preset ? ` = ${preset.replace(/^\["PVAL_\w+",(.*)\]$/, "$1")}` : ""),
  ]);
  return found.length ? Object.fromEntries(found) : undefined;
}

/** What the scripts of a map can call and wait for: { owner: { function: { kind, name, description, takes, gives } } }. */
export function scriptFunctions(text) {
  const owners = {};
  let owner;
  let notes = {};
  for (const line of lines(text)) {
    const [, note, value] = /^\t\/\/ (m_FriendlyName|m_Description) = "(.*)"$/.exec(line) ?? [];
    if (note) {
      notes[note] = value;
      continue;
    }
    const [, kind, name, first, second] = /^\t(input|output|function|class) (\w+)(?:\((.*?)\))?(?: -> \((.*)\))?(?: \S.*)?;$/.exec(line) ?? [];
    if (kind) {
      (owners[owner] ??= {})[name] = filled({ kind: kind === "class" ? "node" : kind, name: notes.m_FriendlyName, description: notes.m_Description, takes: parameters(first), gives: parameters(second) });
    } else if (/^[A-Za-z]\S*$/.test(line)) owner = line;
    if (!line.startsWith("\t//")) notes = {};
  }
  return owners;
}

/** What the server sends about each class of thing: { class: { field: { type, sent_as, user_groups, … } } }. Places in memory stay out. */
export function networkFields(text) {
  const classes = {};
  let current;
  for (const line of lines(text)) {
    if (/^\S/.test(line)) {
      current = classes[line.trim()] = {};
      continue;
    }
    const [, type, name, notes] = /^\t(\S.*?) (\w+)(?: \((.*)\))?$/.exec(line) ?? [];
    if (!type || /^(network|include|exclude|user group|vars|struct not|overrides)\b/.test(line.trim())) continue;
    current[name] = { type, ...Object.fromEntries((notes ?? "").split("; ").filter(Boolean).map((part) => part.split(/: (.*)/s)).filter(([key]) => !key.includes("offset")).map(([key, value]) => [key.replaceAll(" ", "_"), value || true])) };
  }
  return Object.fromEntries(Object.entries(classes).filter(([, fields]) => Object.keys(fields).length));
}

/** Lists in the programs with the moment or class they belong to: files loaded at the start, or hotkeys of Valve's tools. Several can carry the same name. */
export function namedLists(text, content) {
  const lists = [];
  for (const line of lines(text)) {
    const [, group, name, place] = /^("[^"]*"|\w+)(?: "([^"]*)"| : \w+)? \/\/ src\/(\S+)/.exec(line) ?? [];
    if (group) lists.push({ ...filled({ name: name ?? group, when: name === undefined ? undefined : group.replaceAll('"', ""), code: place }), [content]: [] });
    else if (/^\t[^/\s]/.test(line)) lists.at(-1)[content].push(line.trim());
  }
  return lists.filter((list) => list[content].length);
}

/** The size of one Steam package. */
export function download(text) {
  const number = (label) => Number(new RegExp(`${label} +: (\\d+)`).exec(text)?.[1]);
  return { files: number("Total number of files"), bytes: number("Total bytes on disk"), download_bytes: number("Total bytes compressed") };
}
