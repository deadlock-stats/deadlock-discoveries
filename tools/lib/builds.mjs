/** Valve's default hero builds: `cfg/valve_builds.kv3` holds them as protobuf messages (CMsgHeroBuild). */
import { parseKv3 } from "./parse.mjs";

/** The fields of a protobuf message as { number: [values] }; nested messages stay bytes. */
export function readMessage(bytes) {
  const fields = {};
  let at = 0;
  const varint = () => {
    let value = 0;
    for (let factor = 1; ; factor *= 128) {
      if (at >= bytes.length) throw new Error("Protobuf message ends in the middle of a number");
      const byte = bytes[at++];
      value += (byte & 127) * factor;
      if (byte < 128) return value;
    }
  };
  while (at < bytes.length) {
    const tag = varint();
    const wire = tag % 8;
    let value;
    if (wire === 0) value = varint();
    else if (wire === 1 || wire === 2 || wire === 5) {
      const length = wire === 2 ? varint() : wire === 1 ? 8 : 4;
      if (at + length > bytes.length) throw new Error("Protobuf message is cut off");
      value = bytes.subarray(at, (at += length));
    } else throw new Error(`Unknown protobuf wire type ${wire}`);
    (fields[Math.floor(tag / 8)] ??= []).push(value);
  }
  return fields;
}

const text = (value) => value && Buffer.from(value).toString("utf8");

/** @param nameOf  English text of a token
 *  @param keyOf   class name of an ability or item ID, undefined when it is not released */
export function defaultBuilds(source, nameOf, keyOf) {
  const table = parseKv3(source.replace(/#\[([\s0-9A-Fa-f]*)\]/g, (_, hex) => `"${hex.replace(/\s+/g, "")}"`));
  const builds = {};
  for (const [hero, list] of Object.entries(table)) {
    builds[hero] = list.map(([title, id, hex]) => {
      const details = readMessage(readMessage(Buffer.from(hex, "hex"))[10][0]);
      const categories = (details[1] ?? []).map((bytes) => {
        const category = readMessage(bytes);
        const items = (category[1] ?? []).map(readMessage).map((item) => ({ item: keyOf(item[1][0]), imbue: item[5] && keyOf(item[5][0]) }));
        return { name: nameOf(text(category[2]?.[0])), optional: Boolean(category[6]?.[0]), items: items.filter(({ item }) => item) };
      });
      const steps = details[2] ? (readMessage(details[2][0])[1] ?? []).map(readMessage) : [];
      return { title, id, categories, ability_order: steps.map((step) => keyOf(step[1][0])).filter(Boolean) };
    });
  }
  return builds;
}
