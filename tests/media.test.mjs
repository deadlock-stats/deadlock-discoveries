import assert from "node:assert/strict";
import { test } from "node:test";
import { archivePlaces, byFolder, clipDetails, conversation, eachFile, shares, soundFiles, soundLength, soundMixer, spriteSheet, textureLook, textureSize } from "../tools/lib/media.mjs";

const never = () => false;

test("eachFile hands over whole files, wherever the output is cut", async () => {
  const print = `const w = (t) => new Promise((r) => process.stdout.write(t, r));
    const wait = () => new Promise((r) => setTimeout(r, 30));
    (async () => { await w("[1/2] a/x.vsnd_c\\n one\\n[2"); await wait(); await w("/2] b/y.vsnd_c\\n t"); await wait(); await w("wo\\n"); })();`;
  const found = {};
  await eachFile(process.execPath, ["-e", print], (path, text) => (found[path] = text.trim().split("\n").at(-1).trim()));
  assert.deepEqual(found, { "a/x.vsnd": "one", "b/y.vsnd": "two" });
});

test("eachFile fails when the viewer fails", async () => {
  await assert.rejects(eachFile(process.execPath, ["-e", "process.exit(3)"], () => {}), /stopped with 3/);
});

test("a sound gives its seconds, and its loop only when it has one", () => {
  const sound = (start, end) => `m_nRate = 44100\nm_nLoopStart = ${start}\nm_nSampleCount = 88200\nm_flDuration = 2.0\nm_nLoopEnd = ${end}`;
  assert.deepEqual(soundLength(sound(-1, 0)), { seconds: 2 });
  assert.deepEqual(soundLength(sound(44100, 0)), { seconds: 2, loop: [1, 2] });
  assert.deepEqual(soundLength(sound(0, 66150)), { seconds: 2, loop: [0, 1.5] });
  assert.equal(soundLength("m_nChannels = 2"), undefined);
  const curve = (name) => `${name} = \n\t{\n\t\tm_curve = \n\t\t{\n\t\t\tm_spline = \n\t\t\t[\n\t\t\t\t{\n\t\t\t\t\tx = 0.0\n\t\t\t\t\ty = 0.25\n\t\t\t\t},\n\t\t\t\t{\n\t\t\t\t\tx = 0.05\n\t\t\t\t\ty = 0.75\n\t\t\t\t},\n\t\t\t]`;
  assert.deepEqual(soundLength(`${sound(-1, 0)}\n${curve("m_pEnvelopeAnalyzer")}`).loudness, [0.5, 0.75]);
  assert.equal(soundLength(`${sound(-1, 0)}\nm_pEnvelopeAnalyzer = null\n${curve("m_curve3")}`).loudness, undefined);
  assert.equal(soundLength(`${sound(-1, 0)}\nm_nChannels = 1\nm_nFormat = "MP3"`).format, "MP3 44100 Hz 1 ch");
});

const clip = (events) => `{
\tm_nNumFrames = 21
\tm_flDuration = 2.0
\tm_events =
\t[
${events}
\t]
\tm_bIsAdditive = false
}`;
const event = (kind, start, more) => `{ _class = "CNm${kind}Event" m_flStartTime = { m_flValue = ${start} } m_flDuration = { m_flValue = 0.0 } m_syncID = "" ${more} },`;

test("event times of a clip are given in seconds", () => {
  const text = clip(event("TaggedSound", 0.25, 'm_name = "footstep" m_position = "None"') + event("Legacy", 0.5, 'm_animEventClassName = "AE_X" m_KV = { tags = null window = 0.2 }'));
  assert.deepEqual(clipDetails(text, never), {
    seconds: 2,
    frames: 21,
    events: [
      { type: "TaggedSound", at: 0.5, name: "footstep" },
      { type: "Legacy", at: 1, anim_event_class_name: "AE_X", values: { window: 0.2 } },
    ],
  });
});

test("a clip that carries the character along gives its speed and turn", () => {
  const moving = "\tm_flDuration = 1.0\n\tm_rootMotion = \n\t{\n\t\tm_flAverageLinearVelocity = 168.7641\n\t\tm_flAverageAngularVelocityRadians = 1.570796\n\t}\n";
  const { speed, turn } = clipDetails(moving, never);
  assert.deepEqual([speed, turn], [168.764, 90]);
  assert.ok(!("speed" in clipDetails(clip(""), never)));
});

test("an event that names hidden content goes, its clip stays", () => {
  const text = clip(event("ID", 0, 'm_ID = "secret_dash"') + event("ID", 0, 'm_ID = "aim"'));
  assert.deepEqual(clipDetails(text, (value) => value.includes("secret")).events, [{ type: "ID", at: 0, id: "aim" }]);
});

/** A texture head with one DATA block, and the real size of a padded image if there is one. */
function texture(width, height, real) {
  const head = Buffer.alloc(120);
  head.writeUInt32LE(8, 8);
  head.writeUInt32LE(1, 12);
  head.write("DATA", 16, "latin1");
  head.writeUInt32LE(12, 20); // the block starts at 32
  head.writeUInt16LE(width, 52);
  head.writeUInt16LE(height, 54);
  if (real) {
    head.writeUInt32LE(8, 64); // list at 72
    head.writeUInt32LE(1, 68);
    head.writeUInt32LE(3, 72);
    head.writeUInt32LE(8, 76); // values at 84
    head.writeUInt16LE(real[0], 86);
    head.writeUInt16LE(real[1], 88);
  }
  return head;
}

test("a padded image gives its real size", () => {
  assert.deepEqual(textureSize(texture(512, 256)), [512, 256]);
  assert.deepEqual(textureSize(texture(512, 512, [280, 380])), [280, 380]);
});

test("an image gives its format, its steps of size and its average colour", () => {
  const head = texture(512, 256);
  const data = head.indexOf("DATA") + 4 + head.readUInt32LE(head.indexOf("DATA") + 4);
  head.writeUInt16LE(0x10, data + 2);
  [0.5, 0.25, 0, 1].forEach((value, i) => head.writeFloatLE(value, data + 4 + i * 4));
  head.writeUInt16LE(1, data + 24);
  head.writeUInt8(20, data + 26);
  head.writeUInt8(9, data + 27);
  assert.deepEqual(textureLook(head), { format: "BC7", mips: 9, color: [0.5, 0.25, 0, 1], cube: true });
});

test("files are found in their archive", () => {
  assert.deepEqual(archivePlaces("a/b.vtex_c crc=0xb3 metadatasz=0 fnumber=290 ofs=0x10 sz=35\n"), [{ path: "a/b.vtex", archive: 290, offset: 16, size: 35 }]);
});

test("shares cover every folder once and are balanced", () => {
  const paths = [...Array(6).fill("s/vo/a/x"), ...Array(3).fill("s/vo/b/x"), ...Array(3).fill("s/vo/c/x"), "s/lone.vsnd_c"];
  const lists = shares(paths, 2).map((list) => list.split(","));
  assert.deepEqual(lists.flat().sort(), ["s/lone.vsnd_c", "s/vo/a/", "s/vo/b/", "s/vo/c/"]);
  assert.ok(lists.some((list) => list.includes("s/vo/b/") && list.includes("s/vo/c/")));
});

test("a soundevent lists the files of all its layers, without hidden ones", () => {
  const event = { vsnd_files: "a.vsnd", vsnd_files_tail: ["b.vsnd", "a.vsnd", "secret.vsnd"], vsnd_duration: 1 };
  assert.deepEqual(soundFiles(event, (file) => file.includes("secret")), ["a.vsnd", "b.vsnd"]);
  assert.equal(soundFiles({ volume: 1 }, never), undefined);
});

test("byFolder groups files by folder", () => {
  assert.deepEqual(byFolder({ "b/x.vsnd": 1, "a/c/y.vsnd": 2 }), { "a/c": { y: 2 }, b: { x: 1 } });
});

test("a conversation is in the order it is spoken, not grouped by speaker", () => {
  const line = (from, to, sound) => `{ type = "speak" start_time = ${from} end_time = ${to} param = "${sound}" },`;
  const actor = (name, lines) => `{ name = "${name}" channels = [ { name = "Audio" events = [ ${lines} { type = "loop" start_time = 0.0 end_time = 1.0 } ] } ] },`;
  assert.deepEqual(conversation(`{ actors = [ ${actor("hero_a", line("0.0", "1.5", "a1") + line("3.0", "4.0", "a2"))} ${actor("hero_b", line("1.5", "3.0", "b1"))} ] }`), [
    { speaker: "hero_a", at: 0, for: 1.5, sound: "a1" },
    { speaker: "hero_b", at: 1.5, for: 1.5, sound: "b1" },
    { speaker: "hero_a", at: 3, for: 1, sound: "a2" },
  ]);
});

test("the mixer keeps every rule of a group and lists levels by group", () => {
  const text = `{ MixGroups = [ { name = "VO" path_substring = "vo/" chan_type = "" }, { name = "VO" class_substring = "speak" } ]
    SoundMixers = { Default = [ { mixgroup = "VO" vol = 0.5 } ] } MixLayers = { duck = { Mixers = [ { mixgroup = "VO" vol = 0.0 } ] } } }`;
  assert.deepEqual(soundMixer(text), {
    groups: { VO: [{ path_substring: "vo/" }, { class_substring: "speak" }] },
    mixers: { Default: { VO: { vol: 0.5 } } },
    layers: { duck: { groups: { VO: { vol: 0 } } } },
  });
});

test("a sheet gives the pictures of each sequence, and their times when they differ", () => {
  const bytes = Buffer.alloc(120);
  const sequence = (at, id, stops, frames, count, time, name) => [id, stops, frames - at - 8, count, 0, name - at - 20].forEach((value, i) => (i === 4 ? bytes.writeFloatLE(time, at + 16) : bytes.writeUInt32LE(value, at + i * 4)));
  bytes.writeUInt32LE(8, 0);
  bytes.writeUInt32LE(2, 4);
  sequence(8, 0, 1, 72, 2, 3, 108);
  sequence(40, 1, 0, 96, 1, 1, 112);
  [1, 2].forEach((time, i) => bytes.writeFloatLE(time, 72 + i * 12));
  bytes.writeFloatLE(1, 96);
  bytes.write("one\0two\0", 108);
  assert.deepEqual(spriteSheet(bytes), [
    { id: 0, name: "one", pictures: 2, time: 3, stops_at_end: true, picture_times: [1, 2] },
    { id: 1, name: "two", pictures: 1, time: 1 },
  ]);
});
