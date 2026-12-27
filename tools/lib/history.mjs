/** Which value changed in which update, from the old versions of the game's tables that SteamDB's tracker keeps. */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { rename, rm } from "node:fs/promises";
import { Worker } from "node:worker_threads";

import { parseKv3 } from "./parse.mjs";
import { BASES, DRAFTS } from "./tables.mjs";

const REPOSITORY = "https://github.com/SteamTracking/GameTracking-Deadlock.git";
const SCRIPTS = "game/citadel/pak01_dir/scripts";
const HISTORY_TABLES = ["heroes", "abilities", "npc_units", "modifiers", "generic_data", "misc"];
const files = HISTORY_TABLES.map((table) => `${SCRIPTS}/${table}.vdata`);

function git(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn("git", args, { windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
    const parts = [];
    let errors = "";
    child.stdout.on("data", (part) => parts.push(part));
    child.stderr.setEncoding("utf8").on("data", (part) => (errors += part));
    child.on("error", reject);
    child.on("close", (code) => (code ? reject(new Error(`git ${args.at(2)}: ${errors.trim().slice(0, 300)}`)) : resolve(Buffer.concat(parts).toString("utf8"))));
    child.stdin.on("error", () => {}); // git stopped before it read everything; its exit code says why.
    child.stdin.end(input);
  });
}

/** A copy of the tracker with only the old versions of the tables: 18 MB instead of several gigabytes. */
export async function trackerCopy(folder) {
  if (!existsSync(folder)) {
    // Under another name until it is whole, so that a broken download starts over.
    await rm(`${folder}.new`, { recursive: true, force: true });
    await git(["clone", "--quiet", "--bare", "--filter=blob:none", REPOSITORY, `${folder}.new`]);
    await rename(`${folder}.new`, folder);
  } else await git(["-C", folder, "fetch", "--quiet", "origin", "+HEAD:refs/heads/latest"]);
  const head = (await git(["-C", folder, "rev-parse", "--verify", "--quiet", "refs/heads/latest"]).catch(() => git(["-C", folder, "rev-parse", "HEAD"]))).trim();
  const changes = await git(["-C", folder, "log", "--format=", "--raw", "--no-abbrev", "--no-renames", head, "--", ...files]);
  const contents = [...new Set([...changes.matchAll(/^:\S+ \S+ \S+ ([0-9a-f]{40})/gm)].map(([, id]) => id))].filter((id) => !/^0+$/.test(id));
  const known = await git(["-C", folder, "cat-file", "--batch-all-objects", "--batch-check=%(objectname)"]);
  const have = new Set(known.split("\n"));
  const missing = contents.filter((id) => !have.has(id));
  // Without this, git would ask the server for each version on its own.
  if (missing.length) await git(["-C", folder, "-c", "fetch.negotiationAlgorithm=noop", "fetch", "--quiet", "origin", "--no-tags", "--no-write-fetch-head", "--recurse-submodules=no", "--filter=blob:none", "--stdin"], `${missing.join("\n")}\n`);
  return head;
}

/** The versions of one table, oldest first, as { client, date, text }. */
async function* versions(folder, head, table) {
  const path = `${SCRIPTS}/${table}.vdata`;
  const log = await git(["-C", folder, "log", "--first-parent", "--reverse", "--format=%H %cI %s", head, "--", path]);
  const child = spawn("git", ["-C", folder, "cat-file", "--batch"], { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] });
  const chunks = child.stdout[Symbol.asyncIterator]();
  let rest = Buffer.alloc(0);
  const take = async (size) => {
    const parts = [rest];
    let length = rest.length;
    while (length < size) {
      const { value, done } = await chunks.next();
      if (done) throw new Error(`The tracker's copy ends early at ${path}`);
      parts.push(value);
      length += value.length;
    }
    const all = Buffer.concat(parts);
    rest = all.subarray(size);
    return all.subarray(0, size);
  };
  try {
    for (const line of log.trim().split("\n")) {
      const [, commit, time, client] = /^(\w+) (\S+) (\d+) \|/.exec(line) ?? [];
      if (!client) continue;
      child.stdin.write(`${commit}:${path}\n`);
      let headline = "";
      while (!headline.endsWith("\n")) headline += (await take(1)).toString("latin1");
      const size = Number(/ blob (\d+)\n$/.exec(headline)?.[1]);
      if (Number.isNaN(size)) throw new Error(`${path} at ${client}: ${headline.trim()}`);
      yield { client: Number(client), date: new Date(time).toISOString().slice(0, 10), text: (await take(size + 1)).toString("utf8") };
    }
  } finally {
    child.kill();
  }
}

/** The text of every entry: only those that changed need to be read. */
export function entryTexts(text) {
  const found = new Map();
  for (const [, key, block] of text.matchAll(/^\t([\w"./]+) = (.*(?:\r?\n\t[\t{}[\]].*)*)/gm)) found.set(key.replaceAll('"', ""), block);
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
  } else found[path] = typeof value === "number" ? Number(value.toPrecision(6)) : value;
  return found;
}

// The game wrote many numbers as text at first; "20" turning into 20 changes nothing.
const plain = (value) => (typeof value === "string" && value.trim() && !Number.isNaN(Number(value)) ? Number(value) : value);
const same = (a, b) => plain(a) === plain(b) || JSON.stringify(a) === JSON.stringify(b);

/** Follows every field of every entry: { entry: { since, until, fields: { path: [[client, value], …] } } }, null while a field or entry is not there. */
export function follower() {
  const entries = {};
  const dates = {};
  let before = new Map();
  return {
    entries,
    dates,
    add({ client, date, text }) {
      const now = entryTexts(text);
      dates[client] = date;
      for (const [key, block] of now) {
        if (before.get(key) === block) continue;
        const entry = (entries[key] ??= { since: client, fields: {} });
        delete entry.until;
        const values = flat(parseKv3(`{ value = ${block}\n}`).value);
        const put = (path, value) => {
          const line = entry.fields[path] ?? [];
          // Several builds can carry the same version number; the last one counts.
          if (line.at(-1)?.[0] === client) line.pop();
          if (!same(line.at(-1)?.[1] ?? null, value)) line.push([client, value]);
          if (line.length) entry.fields[path] = line;
          else delete entry.fields[path];
        };
        for (const [path, value] of Object.entries(values)) put(path, value);
        for (const path of Object.keys(entry.fields)) if (!(path in values)) put(path, null);
      }
      for (const key of before.keys()) if (!now.has(key)) entries[key].until = client;
      before = now;
    },
  };
}

export async function followTable(folder, head, table) {
  const history = follower();
  for await (const version of versions(folder, head, table)) history.add(version);
  return { entries: history.entries, dates: history.dates };
}

/** Each table on its own thread: the abilities alone are two gigabytes of text. */
export function readHistory(folder, head) {
  return Promise.all(
    HISTORY_TABLES.map(
      (table) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL("./history-worker.mjs", import.meta.url), { workerData: { folder, head, table } });
          worker.on("message", (found) => resolve([table, found]));
          worker.on("error", reject);
          worker.on("exit", (code) => reject(new Error(`History of ${table} stopped with ${code} before it was done`)));
        }),
    ),
  ).then(Object.fromEntries);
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
    if (!entry || entry.until) continue;
    const fields = {};
    for (const [path, line] of Object.entries(entry.fields)) {
      if ((line.length === 1 && line[0][0] === entry.since) || isDraft(path)) continue;
      const shown = line.map(([client, value]) => [client, names(value) ? HIDDEN : value]).filter(([, value], i, all) => !i || !same(value, all[i - 1][1]));
      if (shown.some(([, value]) => value !== null && value !== HIDDEN)) fields[path || "value"] = shown;
    }
    found[key] = { since: entry.since, ...(Object.keys(fields).length && { fields }) };
  }
  return found;
}

/** The same by update: which entries came, and which changed in how many fields. */
export function byUpdate(tables, dates) {
  const updates = {};
  const first = Math.min(...Object.keys(dates).map(Number));
  for (const [table, entries] of Object.entries(tables)) {
    for (const [key, { since, fields = {} }] of Object.entries(entries)) {
      const at = (client) => ((updates[client] ??= { date: dates[client] })[table] ??= {});
      if (since !== first) (at(since).added ??= []).push(key);
      const counts = {};
      for (const line of Object.values(fields)) for (const [client] of line) if (client !== since) counts[client] = (counts[client] ?? 0) + 1;
      for (const [client, count] of Object.entries(counts)) (at(client).changed ??= {})[key] = count;
    }
  }
  return updates;
}
