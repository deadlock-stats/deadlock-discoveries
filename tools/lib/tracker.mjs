/** Old versions of the game's files, from the repository SteamDB keeps. */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { rename, rm } from "node:fs/promises";

const REPOSITORY = "https://github.com/SteamTracking/GameTracking-Deadlock.git";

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

const NONE = "0".repeat(40);

/** The updates that touched any of the paths, oldest first: { client, date, files: [{ path, id }] }. A deleted file has no `id`. */
async function updatesOf(folder, head, paths) {
  const log = await git(["-C", folder, "log", "--reverse", "--format=@%cI %s", "--raw", "--no-abbrev", "--no-renames", head, "--", ...paths]);
  const updates = [];
  for (const line of log.split("\n")) {
    if (line.startsWith("@")) {
      const [, time, client] = /^@(\S+) (\d+) \|/.exec(line) ?? [];
      updates.push({ client: Number(client), date: client && new Date(time).toISOString().slice(0, 10), files: [] });
      continue;
    }
    const [, id, path] = /^:\S+ \S+ \S+ ([0-9a-f]{40}) \w+\t(.+)$/.exec(line) ?? [];
    if (id) updates.at(-1).files.push({ path, id: id === NONE ? undefined : id });
  }
  // The tracker's own changes carry no version of the game.
  return updates.filter(({ client }) => client);
}

/** Gets those of these files that the copy does not have yet. Without this, git would ask the server for each one on its own. */
async function fetchFiles(folder, ids) {
  const known = new Set((await git(["-C", folder, "cat-file", "--batch-all-objects", "--batch-check=%(objectname)"])).split("\n"));
  const missing = [...new Set(ids)].filter((id) => id && !known.has(id));
  if (missing.length) await git(["-C", folder, "-c", "fetch.negotiationAlgorithm=noop", "fetch", "--quiet", "origin", "--no-tags", "--no-write-fetch-head", "--recurse-submodules=no", "--filter=blob:none", "--stdin"], `${missing.join("\n")}\n`);
}

/** A copy of the tracker with only the old versions of these paths: some 80 MB instead of several gigabytes. */
export async function trackerCopy(folder, paths) {
  if (!existsSync(folder)) {
    // Under another name until it is whole, so that a broken download starts over.
    await rm(`${folder}.new`, { recursive: true, force: true });
    await git(["clone", "--quiet", "--bare", "--filter=blob:none", REPOSITORY, `${folder}.new`]);
    await rename(`${folder}.new`, folder);
  }
  await git(["-C", folder, "fetch", "--quiet", "origin", "+HEAD:refs/heads/latest"]);
  const head = (await git(["-C", folder, "rev-parse", "refs/heads/latest"])).trim();
  await fetchFiles(folder, (await updatesOf(folder, head, paths)).flatMap(({ files }) => files.map(({ id }) => id)));
  return head;
}

/** What `work` yields; it gets a function that reads one file of the copy by its ID. */
async function* withReader(folder, work) {
  const child = spawn("git", ["-C", folder, "cat-file", "--batch"], { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] });
  const chunks = child.stdout[Symbol.asyncIterator]();
  let rest = Buffer.alloc(0);
  const take = async (size) => {
    const parts = [rest];
    let length = rest.length;
    while (length < size) {
      const { value, done } = await chunks.next();
      if (done) throw new Error("The tracker's copy ends early");
      parts.push(value);
      length += value.length;
    }
    const all = Buffer.concat(parts);
    rest = all.subarray(size);
    return all.subarray(0, size);
  };
  const read = async (id) => {
    child.stdin.write(`${id}\n`);
    let headline = "";
    while (!headline.endsWith("\n")) headline += (await take(1)).toString("latin1");
    const size = Number(/ blob (\d+)\n$/.exec(headline)?.[1]);
    if (Number.isNaN(size)) throw new Error(`The tracker's copy is not complete: ${headline.trim()}`);
    return (await take(size + 1)).toString("utf8", 0, size);
  };
  try {
    yield* work(read);
  } finally {
    child.kill();
  }
}

/** The same updates with the text of each file, `undefined` for a deleted one. */
export const versions = (folder, head, paths, skip) =>
  withReader(folder, async function* (read) {
    for (const { client, date, files } of await updatesOf(folder, head, paths)) {
      const texts = [];
      for (const { path, id } of files) if (!skip?.test(path)) texts.push({ path, text: id && (await read(id)) });
      if (texts.length) yield { client, date, files: texts };
    }
  });

/** Today's version of every file under these paths: { path: text }. */
export async function currentFiles(folder, paths) {
  const list = (await git(["-C", folder, "ls-tree", "-r", "refs/heads/latest", "--", ...paths])).trim().split("\n").map((line) => /^\S+ blob ([0-9a-f]{40})\t(.+)$/.exec(line)).filter(Boolean);
  await fetchFiles(folder, list.map(([, id]) => id));
  const files = {};
  const all = withReader(folder, async function* (read) {
    for (const [, id, path] of list) yield [path, await read(id)];
  });
  for await (const [path, text] of all) files[path] = text;
  return files;
}

/** The lines that came and went in one large text file, update by update: far less than the whole text each time. */
export async function* lineChanges(folder, head, path) {
  const child = spawn("git", ["-C", folder, "log", "--reverse", "--format=@%cI %s", "-p", "--unified=0", "--no-renames", head, "--", path], { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
  const closed = once(child, "close");
  let update;
  let rest = "";
  child.stdout.setEncoding("utf8");
  for await (const chunk of child.stdout) {
    const lines = (rest + chunk).split("\n");
    rest = lines.pop();
    for (const line of lines) {
      const [, time, client] = /^@(\d{4}-\S+) (\d+) \|/.exec(line) ?? [];
      if (client) {
        if (update) yield update;
        update = { client: Number(client), date: new Date(time).toISOString().slice(0, 10), added: [], removed: [] };
      } else if (/^\+(?!\+\+ )/.test(line)) update?.added.push(line.slice(1));
      else if (/^-(?!-- )/.test(line)) update?.removed.push(line.slice(1));
    }
  }
  const [code] = await closed;
  if (code) throw new Error(`git log of ${path} stopped with ${code}`);
  if (update) yield update;
}
