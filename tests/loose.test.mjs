import assert from "node:assert/strict";
import { test } from "node:test";

import { fontDetails, steamFiles, videoDetails } from "../tools/lib/loose.mjs";

test("reads Steam's list of files", () => {
  const text = "Content Manifest for Depot 1 \n\n          Size Chunks File SHA                                 Flags Name\n           153      1 6027fed7362414e626e36b16da917706ab141444     0 game\\citadel\\cfg\\a b.cfg\n             0      0 0000000000000000000000000000000000000000    64 game\\citadel\n";
  assert.deepEqual(steamFiles(text)["game/citadel/cfg/a b.cfg"], { size: 153, sha: "6027fed7362414e626e36b16da917706ab141444" });
});

const element = (id, body) => {
  const content = Buffer.isBuffer(body) ? body : Buffer.concat(body);
  return Buffer.concat([Buffer.from(id, "hex"), Buffer.from([0x40 | (content.length >> 8), content.length & 0xff]), content]);
};

test("reads size, length and codec of a video, also with an open end", () => {
  const duration = Buffer.alloc(8);
  duration.writeDoubleBE(6934);
  const info = element("1549a966", [element("2ad7b1", Buffer.from([0x0f, 0x42, 0x40])), element("4489", duration)]);
  const video = element("ae", [element("86", Buffer.from("V_VP9")), element("e0", [element("b0", Buffer.from([0x07, 0x80])), element("ba", Buffer.from([0x04, 0x38]))])]);
  const sound = element("ae", [element("86", Buffer.from("A_OPUS"))]);
  const segment = Buffer.concat([Buffer.from("1853806701ffffffffffffff", "hex"), info, element("1654ae6b", [video, sound]), element("1f43b675", Buffer.from([0x86, 0x81, 0x00]))]);
  assert.deepEqual(videoDetails(Buffer.concat([element("1a45dfa3", Buffer.from([1])), segment])), { width: 1920, height: 1080, seconds: 6.934, codec: "VP9 + OPUS" });
});

test("reads the names of a font", () => {
  const u16 = (...values) => Buffer.from(values.flatMap((value) => [value >> 8, value & 0xff]));
  const words = ["Jost Black", "Regular", "Jost", "Black"].map((text) => Buffer.from(text, "utf16le").swap16());
  let offset = 0;
  const records = [1, 2, 16, 17].map((id, i) => [u16(3, 1, 0x409, id, words[i].length, offset), (offset += words[i].length)][0]);
  const name = Buffer.concat([u16(0, 4, 6 + 48), ...records, ...words]);
  const os2 = u16(4, 0, 900);
  const maxp = u16(1, 0, 535);
  let at = 12 + 48;
  const tables = Object.entries({ "OS/2": os2, maxp, name }).map(([tag, body]) => {
    const entry = Buffer.alloc(16);
    entry.write(tag, "latin1");
    entry.writeUInt32BE(at, 8);
    at += body.length;
    return entry;
  });
  assert.deepEqual(fontDetails(Buffer.concat([u16(1, 0, 3, 0, 0, 0), ...tables, os2, maxp, name])), { family: "Jost", style: "Black", weight: 900, glyphs: 535 });
});
