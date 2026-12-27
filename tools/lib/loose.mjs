/** Files that lie next to the archives: videos and fonts. Only those Steam delivers count, since players and mod managers add their own. */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const round = (value) => Math.round(value * 1000) / 1000;

/** Every file of a Steam manifest with its size and checksum. */
export const steamFiles = (text) =>
  Object.fromEntries([...text.matchAll(/^\s*(\d+)\s+\d+ ([0-9a-f]{40})\s+\d+ (\S.*?)\s*$/gm)].map(([, size, sha, path]) => [path.replaceAll("\\", "/"), { size: Number(size), sha }]));

/** The content of a file, or nothing when it is not the one Steam delivers. */
export async function original(game, path, files) {
  if (!files[path] || !existsSync(join(game, path))) return undefined;
  const content = await readFile(join(game, path));
  return createHash("sha1").update(content).digest("hex") === files[path].sha ? content : undefined;
}

// The fields of a WebM file read here; everything that only wraps others is opened.
const WRAPS = new Set([0x18538067, 0x1549a966, 0x1654ae6b, 0xae, 0xe0, 0xe1]);
const FIELDS = { 0x2ad7b1: "scale", 0x4489: "duration", 0xb0: "width", 0xba: "height", 0x86: "codec" };

/** Size, length and formats from the head of a WebM video. */
export function videoDetails(file) {
  const found = { codec: [] };
  const number = (at, mask) => {
    let length = 1;
    while (length <= 8 && !(file[at] & (0x80 >> (length - 1)))) length++;
    let value = mask ? file[at] & (0xff >> length) : file[at];
    for (let i = 1; i < length; i++) value = value * 256 + file[at + i];
    return [value, length, value === 2 ** (7 * length) - 1];
  };
  const read = (at, end) => {
    while (at < end) {
      const [id, idLength] = number(at, false);
      const [size, sizeLength, open] = number(at + idLength, true);
      const start = at + idLength + sizeLength;
      const stop = open ? end : Math.min(end, start + size);
      if (id === 0x1f43b675) return; // The pictures start here.
      if (WRAPS.has(id)) read(start, stop);
      else if (FIELDS[id] === "codec") found.codec.push(file.toString("latin1", start, stop).replace(/^[VA]_/, ""));
      else if (FIELDS[id] === "duration") found.duration = size === 8 ? file.readDoubleBE(start) : file.readFloatBE(start);
      else if (FIELDS[id]) found[FIELDS[id]] = file.readUIntBE(start, size);
      at = stop;
    }
  };
  read(0, file.length);
  return { width: found.width, height: found.height, seconds: round((found.duration * (found.scale ?? 1e6)) / 1e9), codec: found.codec.join(" + ") };
}

/** Family, style, weight and number of characters of a TrueType or OpenType font. */
export function fontDetails(file) {
  const tables = {};
  for (let i = 0; i < file.readUInt16BE(4); i++) tables[file.toString("latin1", 12 + i * 16, 16 + i * 16)] = file.readUInt32BE(20 + i * 16);
  const names = {};
  const at = tables.name;
  for (let i = 0; i < file.readUInt16BE(at + 2); i++) {
    const entry = at + 6 + i * 12;
    const [platform, , language, id, length, offset] = Array.from({ length: 6 }, (_, n) => file.readUInt16BE(entry + n * 2));
    const start = at + file.readUInt16BE(at + 4) + offset;
    const text = file.subarray(start, start + length);
    // English Windows names are complete; older fonts only have the Macintosh ones.
    if (platform === 3 && language === 0x409) names[id] = Buffer.from(text).swap16().toString("utf16le");
    else if (platform === 1) names[id] ??= text.toString("latin1");
  }
  return { family: names[16] ?? names[1], style: names[17] ?? names[2], weight: tables["OS/2"] && file.readUInt16BE(tables["OS/2"] + 4), glyphs: file.readUInt16BE(tables.maxp + 4) };
}
