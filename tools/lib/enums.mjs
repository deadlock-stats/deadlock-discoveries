/** The numbers behind the names: enumerations of the game's classes and network messages. */

/** A number too large to be exact in JSON stays a text, such as the highest bits of the key mask. */
const exact = (number) => (Number.isSafeInteger(Number(number)) ? Number(number) : number);

/** One enumeration of a class file, `[name, { value: number }]`, undefined when the file describes a class. */
export function schemaEnum(text) {
  const [, name, body] = /^enum ([\w:]+)[^{]*\{([^}]*)\}/m.exec(text) ?? [];
  return name && [name, Object.fromEntries([...body.matchAll(/^\s*(\w+) = (-?\w+),?/gm)].map(([, value, number]) => [value, exact(number)]))];
}

/** Every enumeration of a message file. One inside a message is called `Message.Enum`. */
export function protoEnums(text) {
  const found = {};
  const open = [];
  const place = () => open.filter(Boolean).join(".");
  for (const line of text.split(/\r?\n/)) {
    const [, kind, name] = /^\s*(enum|message|oneof|extend|service|rpc)\b\s*([\w.]*).*\{/.exec(line) ?? [];
    if (kind) {
      open.push(kind === "oneof" ? "" : name);
      if (kind === "enum") found[place()] = {};
    }
    const [, value, number] = /^\s*(\w+) = (-?\w+)\b.*;/.exec(line) ?? [];
    if (value && found[place()]) found[place()][value] = exact(number);
    if (/^\s*\}/.test(line) || (kind && /\}\s*;?\s*$/.test(line))) open.pop();
  }
  return found;
}

// Steam's own messages have nothing to do with the game, and the others describe the format.
const NOT_OF_THE_GAME = /^Protobufs\/(steam|google|enums_clientserver|valveextensions|uifontfile)/;
// The game's part of the programs. Everything else there is the engine.
const GAME_FILES = /^Protobufs\/citadel_|^DumpSource2\/schemas\/(client|server)\//;
// Enumerations that number the messages themselves.
const MESSAGES = /(_Messages(_LowFrequency)?|MessageIds|UserMessages|EntityMessages|Client(Server)?Messages|CommonMessages|ServerMessages|GameMessages|ECitadelGameEvents|EBaseGameEvents|EBasePredictionEvents|EDemoCommands|ESOMsg|EGC\w*Msg)$/;

/**
 * @param files  { path: text } of the class and message files
 * @returns { game, engine, messages }, each { enumeration: { value: number } }
 */
export function enumerations(files) {
  const found = { game: {}, engine: {}, messages: {} };
  // The classes of the game itself come first; the same enumeration in several files counts once.
  const paths = Object.keys(files).filter((path) => !NOT_OF_THE_GAME.test(path)).sort((a, b) => Number(GAME_FILES.test(b)) - Number(GAME_FILES.test(a)) || (a < b ? -1 : 1));
  const known = {};
  for (const path of paths) {
    const list = path.endsWith(".proto") ? Object.entries(protoEnums(files[path])) : [schemaEnum(files[path])].filter(Boolean);
    for (const [name, values] of list) {
      if (!Object.keys(values).length) continue;
      if (known[name]) {
        // The server knows some values the client does not.
        for (const [value, number] of Object.entries(values)) known[name][value] ??= number;
        continue;
      }
      known[name] = values;
      found[MESSAGES.test(name) ? "messages" : GAME_FILES.test(path) ? "game" : "engine"][name] = values;
    }
  }
  return found;
}
