/** Lengths of sounds and animations, image sizes, and the engine's lists for materials, breakables and navigation. */
import { spawn } from "node:child_process";
import { open } from "node:fs/promises";
import { Worker } from "node:worker_threads";

import { parseKv3, present } from "./parse.mjs";

const round = (value) => Math.round(value * 1000) / 1000;

/** Runs Source 2 Viewer and hands over each file's printed text on its own: all of it together is several gigabytes. */
export function eachFile(cli, args, onFile) {
  return new Promise((resolve, reject) => {
    const child = spawn(cli, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let text = "";
    let errors = "";
    const take = (part) => {
      const [, path] = /^\[\d+\/\d+\] (\S+?)(?:_c)?\s/.exec(part) ?? [];
      if (path) onFile(path, part);
    };
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      // Only the new text can hold the next file's headline, and one may be cut in two.
      let from = Math.max(0, text.length - 32);
      text += chunk;
      try {
        for (let at; (at = text.indexOf("\n[", from)) >= 0; ) {
          from = at + 1;
          if (!/^\[\d+\/\d+\] /.test(text.slice(from, from + 24))) continue;
          take(text.slice(0, at));
          text = text.slice(from);
          from = 0;
        }
      } catch (error) {
        child.kill();
        reject(error);
      }
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => (errors += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code) return reject(new Error(`Source 2 Viewer stopped with ${code}: ${errors.slice(0, 300)}`));
      try {
        take(text);
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  });
}

/** Splits files into n lists of folders of about the same weight, each as a filter for `-f`. Windows takes a command of 32,000 characters at most, so many small folders need a lower depth. */
export function shares(paths, n, depth = 3) {
  const weights = new Map();
  for (const path of paths) {
    const parts = path.split("/");
    const folder = parts.length > depth ? `${parts.slice(0, depth).join("/")}/` : path;
    weights.set(folder, (weights.get(folder) ?? 0) + 1);
  }
  const lists = Array.from({ length: n }, () => ({ weight: 0, folders: [] }));
  for (const [folder, weight] of [...weights].sort(([, a], [, b]) => b - a)) {
    const lightest = lists.reduce((least, list) => (list.weight < least.weight ? list : least));
    lightest.weight += weight;
    lightest.folders.push(folder);
  }
  return lists.filter((list) => list.folders.length).map((list) => list.folders.join(","));
}

/** The files a soundevent picks from, all its layers together. */
export function soundFiles(event, isHidden) {
  const layers = Object.entries(event).filter(([key]) => key.startsWith("vsnd_files"));
  const files = [...new Set(layers.flatMap(([, value]) => value))].filter((file) => typeof file === "string" && file && !isHidden(file));
  return files.length ? files : undefined;
}

/** Its own plain values such as volume and pitch; most events take them from their base. */
export const soundValues = (event) =>
  Object.fromEntries(Object.entries(event).filter(([key, value]) => ["number", "boolean"].includes(typeof value) && !key.startsWith("vsnd_")));

/** Seconds, and where the sound loops if it does. */
export function soundLength(text) {
  const value = (field) => Number(new RegExp(`\\b${field} = (-?[\\d.]+)`).exec(text)?.[1]);
  const seconds = value("m_flDuration");
  if (Number.isNaN(seconds)) return undefined;
  const start = value("m_nLoopStart");
  const end = value("m_nLoopEnd");
  const rate = value("m_nRate");
  const format = [rate, value("m_nChannels"), /m_nFormat = "(\w+)"/.exec(text)?.[1]];
  const curve = [...(/m_pEnvelopeAnalyzer =\s*\{[\s\S]*?m_spline =([\s\S]*?)\n\t+\]/.exec(text)?.[1] ?? "").matchAll(/\by = (-?[\d.]+)/g)].map(([, y]) => Number(y));
  return { seconds: round(seconds), ...(format.every(Boolean) && { format: `${format[2]} ${rate} Hz ${format[1]} ch` }), ...(curve.length && { loudness: [round(curve.reduce((sum, y) => sum + y, 0) / curve.length), round(Math.max(...curve))] }), ...(start >= 0 && rate && { loop: [round(start / rate), round((end > 0 ? end : value("m_nSampleCount")) / rate)] }) };
}

/** The game writes empty fields of an event as null. */
const given = (values) => {
  const filled = Object.entries(values ?? {}).filter(([, value]) => value !== null && value !== "");
  return filled.length ? Object.fromEntries(filled) : undefined;
};

const DEFAULTS = new Set(["", "None", "PATTACH_INVALID", "ClientAndServer", "Self", "preview"]);

/** Event times are stored as a share of the clip and given here in seconds. */
export function clipDetails(text, isHidden) {
  const average = (name) => round(Number(new RegExp(`^\\t\\tm_flAverage${name} = (\\S+)`, "m").exec(text)?.[1] ?? 0)) || undefined;
  const turn = average("AngularVelocityRadians");
  const seconds = Number(/^\tm_flDuration = ([\d.]+)/m.exec(text)?.[1]);
  const list = /^\tm_events =\s*(\[[\s\S]*?^\t\])/m.exec(text)?.[1];
  const events = list && parseKv3(list).map((event) => {
    const { _class, m_flStartTime, m_flDuration, m_syncID, m_KV, m_flDurationInterruptionThreshold, ...rest } = event;
    const length = round((m_flDuration?.m_flValue ?? 0) * seconds);
    const fields = Object.entries(rest)
      .filter(([, value]) => value && !DEFAULTS.has(value))
      .map(([key, value]) => [key.replace(/^m_(?:h(?=[A-Z])|b(?=[A-Z]))?/, "").replace(/(?<=[a-z])(?=[A-Z])/g, "_").toLowerCase(), value]);
    return present({
      type: _class.replace(/^CNm|Event$/g, ""),
      at: round((m_flStartTime?.m_flValue ?? 0) * seconds),
      for: length || undefined,
      ...Object.fromEntries(fields),
      values: given(m_KV),
    });
  });
  const visible = events?.filter((event) => !isHidden(JSON.stringify(event)));
  return present({
    seconds: round(seconds),
    frames: Number(/^\tm_nNumFrames = (\d+)/m.exec(text)?.[1]),
    additive: /^\tm_bIsAdditive = true/m.test(text),
    speed: average("LinearVelocity"),
    turn: turn && Math.round((turn * 1800) / Math.PI) / 10,
    events: visible?.length ? visible : undefined,
  });
}

/** Where a file lies in the numbered archives, from `--vpk_dir`. */
export const archivePlaces = (listing) =>
  [...listing.matchAll(/^(\S+)_c crc=\S+ metadatasz=\d+ fnumber=(\d+) ofs=0x([0-9a-f]+) sz=(\d+)/gm)].map(([, path, archive, offset, size]) => ({
    path,
    archive: Number(archive),
    offset: Number.parseInt(offset, 16),
    size: Number(size),
  }));

/** Where the image's own block starts in the head of a compiled texture. */
function textureData(head) {
  const blocks = 8 + head.readUInt32LE(8);
  for (let i = 0; i < head.readUInt32LE(12); i++) {
    const entry = blocks + i * 12;
    if (head.toString("latin1", entry, entry + 4) === "DATA") return entry + 4 + head.readUInt32LE(entry + 4);
  }
  return undefined;
}

// The engine's numbers for how an image is stored.
const FORMATS = "DXT1 DXT5 I8 RGBA8888 R16 RG1616 RGBA16161616 R16F RG1616F RGBA16161616F R32F RG3232F RGB323232F RGBA32323232F JPEG_RGBA8888 PNG_RGBA8888 JPEG_DXT5 PNG_DXT5 BC6H BC7 ATI2N IA88 ETC2 ETC2_EAC R11_EAC RG11_EAC ATI1N BGRA8888 WEBP_RGBA8888 WEBP_DXT5".split(" ");

/** How an image is stored, and the average colour the engine notes for it. */
export function textureLook(head) {
  const data = textureData(head);
  if (data === undefined) return undefined;
  const flags = head.readUInt16LE(data + 2);
  const depth = head.readUInt16LE(data + 24);
  const format = head.readUInt8(data + 26);
  return present({
    format: FORMATS[format - 1] ?? format,
    mips: head.readUInt8(data + 27),
    color: Array.from({ length: 4 }, (_, i) => round(head.readFloatLE(data + 4 + i * 4))),
    cube: (flags & 0x10) > 0,
    layers: depth > 1 ? depth : undefined,
  });
}

/** Width and height from the head of a compiled texture. Images padded to a power of two also note their real size. */
export function textureSize(head) {
  const data = textureData(head);
  if (data === undefined) return undefined;
  const size = [head.readUInt16LE(data + 20), head.readUInt16LE(data + 22)];
  const [at] = textureExtras(head)[METADATA] ?? [];
  if (at + 6 <= head.length) {
    const real = [head.readUInt16LE(at + 2), head.readUInt16LE(at + 4)];
    if (real[0] && real[1] && real[0] <= size[0] && real[1] <= size[1]) return real;
  }
  return size;
}

/** Extra parts behind the image's own block: { kind: [start, length] }. */
function textureExtras(head) {
  const data = textureData(head);
  if (data === undefined) return {};
  const first = data + 32 + head.readUInt32LE(data + 32);
  const found = {};
  for (let at = first; at < first + head.readUInt32LE(data + 36) * 12 && at + 12 <= head.length; at += 12) found[head.readUInt32LE(at)] = [at + 4 + head.readUInt32LE(at + 4), head.readUInt32LE(at + 8)];
  return found;
}

const SHEET = 2;
const METADATA = 3;

/** Images that hold several pictures for an effect: how many each sequence has and how long they show, in the effect's own time. */
export function spriteSheet(bytes) {
  return Array.from({ length: bytes.readUInt32LE(4) }, (_, i) => {
    const at = 8 + i * 32;
    const nameAt = at + 20 + bytes.readUInt32LE(at + 20);
    const name = bytes.toString("utf8", nameAt, bytes.indexOf(0, nameAt));
    const count = bytes.readUInt32LE(at + 12);
    const frames = at + 8 + bytes.readUInt32LE(at + 8);
    const times = Array.from({ length: count }, (_, n) => round(bytes.readFloatLE(frames + n * 12)));
    return present({
      id: bytes.readUInt32LE(at),
      name: name === "CDmeSheetSequence" ? undefined : name,
      pictures: count,
      time: round(bytes.readFloatLE(at + 16)),
      stops_at_end: (bytes.readUInt32LE(at + 4) & 1) > 0,
      picture_times: new Set(times).size > 1 ? times : undefined,
    });
  });
}

export async function textures(places, archivePath) {
  const found = {};
  const byArchive = Map.groupBy(places, (place) => place.archive);
  await Promise.all(
    [...byArchive].map(async ([archive, list]) => {
      const file = await open(archivePath(archive));
      try {
        for (const { path, offset, size } of list) {
          const head = Buffer.alloc(Math.min(size, 4096));
          await file.read(head, 0, head.length, offset);
          const [sheetAt, length] = textureExtras(head)[SHEET] ?? [];
          const sheet = Buffer.alloc(length ?? 0);
          if (length) await file.read(sheet, 0, length, offset + sheetAt);
          found[path] = { size: textureSize(head), look: textureLook(head), sheet: length ? spriteSheet(sheet) : undefined };
        }
      } finally {
        await file.close();
      }
    }),
  );
  return found;
}

/** { "folder/file.ext": value } as { folder: { file: value } }: the folder names would be most of the file otherwise. */
export function byFolder(files, withType = false) {
  const folders = {};
  for (const path of Object.keys(files).sort()) {
    const cut = path.lastIndexOf("/");
    const name = path.slice(cut + 1);
    (folders[path.slice(0, cut)] ??= {})[withType ? name : name.replace(/\.[^.]+$/, "")] = files[path];
  }
  return folders;
}

/** Everything the game says about a surface, from its five lists. */
export function surfaces(texts) {
  const found = {};
  for (const text of texts) {
    for (const { surfacePropertyName: name, ...rest } of parseKv3(text).SurfacePropertiesList) Object.assign((found[name] ??= {}), rest);
  }
  return found;
}

export const collisionRules = (text) => Object.fromEntries(parseKv3(text).collision_properties.map(({ name, ...rest }) => [name, rest]));

/** The mixer: which sounds form a group, how loud each group is per mix, and the layers that change a mix for a while. */
export function soundMixer(text) {
  const { MixGroups, SoundMixers, MixLayers } = parseKv3(text);
  const byGroup = (list) => Object.fromEntries(list.map(({ mixgroup, ...levels }) => [mixgroup, levels]));
  // Several rules can fill the same group.
  const groups = {};
  for (const { name, ...rule } of MixGroups) (groups[name] ??= []).push(present(rule));
  return {
    groups,
    mixers: Object.fromEntries(Object.entries(SoundMixers).map(([name, list]) => [name, byGroup(list)])),
    layers: Object.fromEntries(Object.entries(MixLayers).map(([name, { Mixers, ...rest }]) => [name, { ...rest, groups: byGroup(Mixers ?? []) }])),
  };
}

/** Who says which line when. The words themselves are Valve's text and stay out. */
export const conversation = (text) =>
  parseKv3(text)
    .actors.flatMap((actor) =>
      actor.channels.flatMap((channel) =>
        channel.events
          .filter((event) => event.type === "speak")
          .map((event) => ({ speaker: actor.name, at: round(event.start_time), for: round(event.end_time - event.start_time), sound: event.param })),
      ),
    )
    .sort((a, b) => a.at - b.at);

export const renamedClasses = (text) => Object.fromEntries(parseKv3(text).m_RenamedSerializers.map(({ m_OldName, m_NewName }) => [m_OldName, m_NewName]));

/** A type table without its own type name. */
export const plainTable = (text) => Object.fromEntries(Object.entries(parseKv3(text)).filter(([, value]) => value && typeof value === "object"));

/** The same as `eachFile`, on a thread of its own, with one of the readers of art.mjs for every file. */
export function readArt(cli, args, reader) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./art-worker.mjs", import.meta.url), { workerData: { cli, args, reader } });
    worker.on("message", resolve);
    worker.on("error", reject);
    worker.on("exit", (code) => reject(new Error(`${reader} stopped with ${code} before it was done`)));
  });
}
