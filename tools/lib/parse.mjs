/** Parsers for the text formats Source 2 Viewer writes. */

const BARE_END = /[\s={}[\],"]/;

/** KeyValues3 text. Flags such as `resource_name:` are dropped, their value is kept. */
export function parseKv3(text) {
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;

  const fail = (what) => {
    throw new Error(`KV3 line ${text.slice(0, i).split("\n").length}: ${what}`);
  };

  function skip() {
    for (;;) {
      while (i < text.length && /[\s,]/.test(text[i])) i++;
      let end;
      if (text.startsWith("<!--", i)) end = "-->";
      else if (text.startsWith("//", i)) end = "\n";
      else if (text.startsWith("/*", i)) end = "*/";
      else return;
      const at = text.indexOf(end, i);
      i = at < 0 ? text.length : at + end.length;
    }
  }

  function string() {
    if (text.startsWith('"""', i)) {
      const at = text.indexOf('"""', i + 3);
      if (at < 0) fail("unclosed multi-line string");
      const value = text.slice(i + 3, at).replace(/^\r?\n/, "").replace(/\r?\n$/, "");
      i = at + 3;
      return value;
    }
    let value = "";
    for (i++; text[i] !== '"'; i++) {
      if (i >= text.length) fail("unclosed string");
      if (text[i] !== "\\") value += text[i];
      else {
        const c = text[++i];
        value += c === "n" ? "\n" : c === "t" ? "\t" : c;
      }
    }
    i++;
    return value;
  }

  function bare() {
    const start = i;
    while (i < text.length && !BARE_END.test(text[i])) i++;
    if (i === start) fail(`unexpected ${JSON.stringify(text[i] ?? "end of file")}`);
    return text.slice(start, i);
  }

  function value() {
    skip();
    const c = text[i];
    if (c === "{") {
      i++;
      const object = {};
      for (;;) {
        skip();
        if (text[i] === "}") return i++, object;
        const key = text[i] === '"' ? string() : bare();
        skip();
        if (text[i] !== "=") fail(`expected = after ${key}`);
        i++;
        object[key] = value();
      }
    }
    if (c === "[") {
      i++;
      const list = [];
      for (;;) {
        skip();
        if (text[i] === "]") return i++, list;
        list.push(value());
      }
    }
    if (c === '"') return string();
    if (text.startsWith("#[", i)) {
      const at = text.indexOf("]", i);
      if (at < 0) fail("unclosed binary blob");
      i = at + 1;
      return null;
    }
    const word = bare();
    if (word.endsWith(":")) return value();
    if (word === "true") return true;
    if (word === "false") return false;
    if (word === "null") return null;
    const number = Number(word);
    return Number.isNaN(number) ? word : number;
  }

  return value();
}

/** Tokens of a localization file, without the `:n` style suffixes in the key. */
export function parseTokens(text) {
  const tokens = {};
  const line = /^\s*"((?:[^"\\]|\\.)+)"\s+"((?:[^"\\]|\\.)*)"/gm;
  for (const [, key, value] of text.matchAll(line)) {
    tokens[key.replace(/:[a-z]+$/, "")] = value.replace(/\\(["\\])/g, "$1");
  }
  return tokens;
}

/** Entity lumps: blocks headed `====N====`, one `key   value` per line. */
export function parseEntities(text) {
  return text
    .split(/^====\d+====\s*$/m)
    .slice(1)
    .map((block) => {
      const entity = {};
      // Values over several lines, such as path nodes, stand between triple quotes.
      const single = block.replace(/^(\S+)\s+"""\r?\n([\s\S]*?)"""\s*$/gm, (_, key, value) => {
        entity[key] = value;
        return "";
      });
      for (const row of single.split(/\r?\n/)) {
        const match = /^(\S+)\s+(.+)$/.exec(row);
        if (!match) continue;
        const [, key, raw] = match;
        if (raw.startsWith('"')) entity[key] = raw.slice(1, raw.lastIndexOf('"'));
        else if (raw.startsWith("[")) entity[key] = raw.slice(1, -1).split(",").map(Number);
        else entity[key] = raw === "true" ? true : raw === "false" ? false : Number.isNaN(Number(raw)) ? raw : Number(raw);
      }
      return entity;
    });
}

/** `*.gameevents`: event name to its fields and their types. */
export function parseGameEvents(text) {
  const clean = text.replace(/\/\/.*$/gm, "");
  const events = {};
  for (const [, name, body] of clean.matchAll(/"([^"]+)"\s*\{([^{}]*)\}/g)) {
    events[name] = Object.fromEntries([...body.matchAll(/"([^"]+)"\s+"([^"]*)"/g)].map(([, k, v]) => [k, v]));
  }
  return events;
}

/** GameTracking's convars.txt and commands.txt: `name [default] (flags)`, then an indented description. */
export function parseConsole(text, hasDefault) {
  const out = {};
  for (const block of text.split(/\r?\n(?=\S)/)) {
    const [head, ...rest] = block.split(/\r?\n/);
    const match = /^(\S+)\s?(.*?)(?:\s?\(([^()]*)\))?$/.exec(head);
    if (!match) continue;
    const description = rest.map((row) => row.trim()).filter(Boolean).join(" ");
    out[match[1]] = {
      ...(hasDefault && { default: match[2] }),
      flags: match[3] ? match[3].split(" ") : [],
      ...(description && description !== "<no description>" && { description }),
    };
  }
  return out;
}

const SHAPES = ["box", "sphere", "capsule"];
// HitGroup_t in the game's schemas, without the boss weak points: no hero uses them.
const HIT_GROUPS = {
  0: "generic",
  1: "head",
  2: "chest",
  3: "stomach",
  4: "left_arm",
  5: "right_arm",
  6: "left_leg",
  7: "right_leg",
  8: "neck",
  10: "gear",
  19: "head_no_resist",
};

/** Bones, attachment points and hitboxes from a model's DATA and MDAT blocks. */
export function parseModel(text) {
  // Every mesh and detail level repeats the lists, so each distinct one is parsed once.
  const lists = (field) =>
    [...new Set([...text.matchAll(new RegExp(`^\\t${field} =\\s*(\\[[\\s\\S]*?^\\t\\])`, "gm"))].map(([, list]) => list))].flatMap(parseKv3);

  const attachments = {};
  for (const { value } of lists("m_attachments")) {
    const count = value.m_nInfluences;
    attachments[value.m_name] ??= value.m_influenceNames.slice(0, count).map((bone, i) => ({
      ...(bone && { bone }), // none: placed relative to the model itself
      offset: value.m_vInfluenceOffsets[i],
      rotation: value.m_vInfluenceRotations[i],
      ...(count > 1 && { weight: value.m_influenceWeights[i] }),
    }));
  }

  const hitboxes = {};
  for (const { value: set } of lists("m_hitboxsets")) {
    hitboxes[set.m_name] ??= set.m_HitBoxes.map((box) => ({
      name: box.m_name,
      bone: box.m_sBoneName,
      group: HIT_GROUPS[box.m_nGroupId] ?? box.m_nGroupId,
      shape: SHAPES[box.m_nShapeType] ?? box.m_nShapeType,
      min: box.m_vMinBounds,
      max: box.m_vMaxBounds,
      ...(box.m_flShapeRadius && { radius: box.m_flShapeRadius }),
    }));
  }

  const names = /m_boneName =\s*\[([^\]]*)\]/.exec(text)?.[1] ?? "";
  return { bones: [...names.matchAll(/"([^"]+)"/g)].map(([, bone]) => bone), attachments, hitboxes };
}

/** An entry without the fields that are missing, empty or switched off. */
export const present = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== "" && value !== false));
