/** The game's tables with every field, next to the prepared ones. */

// Drafts for coming models and abilities, and notes of Valve's editor.
export const DRAFTS = new Set(["m_mapWIPAbilities", "m_strWIPModelName", "_editor", "generic_data_type"]);
// An entry names the abstract entries it is built on; they are not content of their own.
export const BASES = new Set(["_base", "_multibase"]);

/** A copy of a value without drafts and without anything `isOut` recognises as not released. */
export function complete(value, isOut) {
  if (Array.isArray(value)) return value.filter((item) => typeof item !== "string" || !isOut(item)).map((item) => complete(item, isOut));
  if (!value || typeof value !== "object") return value;
  const found = {};
  for (const [key, child] of Object.entries(value)) {
    if (BASES.has(key)) found[key] = child;
    else if (!DRAFTS.has(key) && !isOut(key) && !(typeof child === "string" && isOut(child))) found[key] = complete(child, isOut);
  }
  return found;
}

/** Tests a text once and remembers the answer: the tables repeat the same few thousand texts all the time. */
export function remembered(test) {
  const known = new Map();
  return (text) => {
    let answer = known.get(text);
    if (answer === undefined) known.set(text, (answer = test(text)));
    return answer;
  };
}

// The game's code creates these in every match, so no file leads to them.
const MADE_BY_CODE = /^(xp_orb(_\w+)?|dropped_soul_orb|citadel_pickup_soulbag|citadel_item_pickup_(rejuv|idol)|medic_trooper_\w+|citadel_item_koth_spawner|citadel_koth_cashin|citadel_pickup_spawner)$/;

/** Every key and string inside a value. */
export function* texts(value) {
  if (typeof value === "string") yield value;
  else if (value && typeof value === "object") for (const [key, child] of Object.entries(value)) yield* [key, ...texts(child)];
}

/** The entries of a table that something in `roots` names, directly or through another such entry, or that belong to a hero. */
export function reachable(table, roots, ofHero) {
  const open = [...roots];
  const keep = new Set(Object.keys(table).filter((key) => MADE_BY_CODE.test(key) || ofHero(key)));
  for (const key of keep) open.push(table[key]);
  while (open.length) {
    for (const text of texts(open.pop())) {
      if (keep.has(text) || !Object.hasOwn(table, text)) continue;
      keep.add(text);
      open.push(table[text]);
    }
  }
  return Object.fromEntries(Object.entries(table).filter(([key]) => keep.has(key)));
}
