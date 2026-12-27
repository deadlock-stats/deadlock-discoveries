/** Default controls, graphics presets, server regions, match settings and names in every language. */

/** Valve's older text format. A key may come several times; its values then become a list. */
export function parseVdf(text) {
  const tokens = text.replace(/^\uFEFF/, "").matchAll(/\/\/[^\n]*|"((?:\\.|[^"\\])*)"|([{}])|(\[[^\]\n]*\])|([^\s{}"]+)/g);
  const root = {};
  const open = [root];
  let key;
  const put = (value) => {
    const at = open.at(-1);
    if (!Object.hasOwn(at, key)) at[key] = value;
    else if (Array.isArray(at[key])) at[key].push(value);
    else at[key] = [at[key], value];
    key = undefined;
  };
  for (const [token, quoted, brace, condition, bare] of tokens) {
    if (token.startsWith("//") || condition) continue;
    if (brace === "{") {
      if (key === undefined) throw new Error("VDF block without a name");
      const child = {};
      put(child);
      open.push(child);
    } else if (brace) {
      if (open.length === 1) throw new Error("VDF block closed twice");
      open.pop();
    } else if (key === undefined) key = quoted ?? bare;
    else put(quoted ?? bare);
  }
  if (open.length > 1) throw new Error("VDF block not closed");
  return root;
}

export function keyBindings(text, nameOf) {
  const { Commands, Templates } = parseVdf(text).CitadelKeys;
  const keys = Templates.DEFAULT.Keys;
  const found = {};
  for (const [context, commands] of Object.entries(Commands)) {
    for (const [name, command] of Object.entries(commands)) {
      if (typeof command !== "object") continue;
      found[`${context}/${name}`] = { label: nameOf(command.LocString), command: command.Action, key: keys[name]?.Key };
    }
  }
  return found;
}

export const serverRegions = (text) =>
  Object.fromEntries(
    Object.entries(parseVdf(text).regions).map(([name, region]) => [
      name,
      { id: Number(region.region), code: region.code, latitude: Number(region.latitude), longitude: Number(region.longitude) },
    ]),
  );

/** One graphics preset: console variable -> value. */
export const videoPreset = (text) => Object.fromEntries(Object.entries(parseVdf(text).config).map(([key, value]) => [key.replace(/^setting\./, ""), value]));

/** A `.cfg` file as { command: arguments }; a command used twice keeps the last value, as in the game. */
export function matchConfig(text) {
  const rows = text.split(/\r?\n/).map((row) => row.replace(/\/\/.*$/, "").trim()).filter(Boolean);
  return Object.fromEntries(rows.map((row) => /^(\S+)\s*(.*)$/.exec(row)).map(([, command, value]) => [command, value.replace(/^"(.*)"$/, "$1")]));
}

/** Names carry a grammar mark such as `#|f|#`. */
export const cleanName = (name) => name?.replace(/^#\|[^|]*\|#/, "");
