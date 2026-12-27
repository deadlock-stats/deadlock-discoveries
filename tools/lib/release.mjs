/**
 * Keeps unreleased content out of data/. Nothing here needs upkeep per hero: Valve's own release state
 * decides, and whatever cannot be tied to released content stays out.
 */

// Folders for heroes that hold something else. A name missing here only hides harmless files.
const NOT_HEROES = ["gen_man", "genericperson", "anyhero", "targetdummy", "hero", "items", "box", "announcer", "newscaster", "shopkeeper", "neutral_gremlin", "spirit_jar", "seasonal"];

// Modes that are in the files but not in the game yet. Take a name out once the mode is released.
const COMING_MODES = ["tarot"];

// Places where the game keeps one folder or file per hero; the first group is the hero's codename.
// An unknown name in HERO_NAMES is a hero missing from the hero list, so it is hidden everywhere else too.
const HERO_NAMES = [/^models\/heroes_(?:wip|staging)\/([^/.]+)\//, /^soundevents\/vo\/generated_vo_hero_([^/.]+)\./];
const HERO_PLACES = [
  ...HERO_NAMES,
  /^sounds\/vo\/([^/.]+)\//,
  /^animgraphs\/animgraph2\/hero\/([^/.]+)\//,
  /^animgraphs\/animgraph2\/hero\/hero[a-z_]*\.vnmgraph\+([^/.]+)\./,
];

// Heroes talk about each other, so an old line such as `lash_killed_by_haze_01` also names those that were dropped.
const HERO_TALK = [/^sounds\/vo\/[^/]+\/\w+?_killed_by_([a-z]\w*?)(?:_\d+)?(?:_alt)?(?:_\d+)?\.vsnd/, /^sounds\/vo\/\w+\/\w+?_ally_([a-z]\w*?)_kill(?:ed|ing)_/];

// Where the effects and sounds of one hero lie.
const LEFT_FOLDER = /^(?:particles|sounds|models)\/(?:abilities|weapons|weapon_fx)\/([^/.]+)\//;

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const modelFolder = (hero) => /\/([^/]+)\/[^/]+$/.exec(hero.m_strModelName ?? "")?.[1];
const bareName = (key) => key.replace(/^(citadel_)?(ability|weapon|upgrade)_/, "");

// Some entries hold the text "false" instead of a switch.
const isOn = (flag) => Boolean(flag) && flag !== "false";
const isItem = (entry) => entry.m_eAbilityType === "EAbilityType_Item";
// Carried by any player, such as the Urn, so no hero leads to it.
const isHeld = (entry) => entry.m_eAbilityType === "EAbilityType_Held";

/** Every key and string anywhere inside a value, except a hero's drafts for coming abilities. */
function* strings(value) {
  if (typeof value === "string") yield value;
  else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (key === "m_mapWIPAbilities") continue;
      yield key;
      yield* strings(child);
    }
  }
}

/** A test for any of the words, standing alone or between separators. */
function wordTest(words) {
  if (!words.size) return () => false;
  const pattern = new RegExp(`(?:^|[^a-z0-9])(?:${[...words].join("|")})(?:$|[^a-z0-9])`);
  return (text) => pattern.test(text.toLowerCase());
}

/**
 * @param heroes, abilities, npcs  data tables as [key, entry] lists
 * @param names  English names by key
 * @param paths  every file path in the main archive
 * @param oldPaths  file paths of older versions
 */
export function releasedContent({ heroes, abilities, npcs, names, paths, oldPaths = [] }) {
  const released = heroes.filter(([, hero]) => hero.m_eHeroDevelopmentState === "EHeroDevState_Release");
  const codenames = ([key, hero]) => [slug(key.replace("hero_", "")), slug(names[key] ?? ""), modelFolder(hero)].filter(Boolean);
  const bound = new Set(released.flatMap(([, hero]) => Object.values(hero.m_mapBoundAbilities ?? {})));
  // Some heroes keep an older codename in their weapon, such as `citadel_weapon_engineer_set`.
  const weapons = [...bound].map((key) => /^citadel_weapon_(.+)_set\d*$/.exec(key)?.[1]).filter(Boolean);
  const known = [...new Set([...released.flatMap(codenames), ...weapons, ...NOT_HEROES])];
  // Variants such as `haze_wip`, `prof_dynamo` or `greytalon` belong to the name they contain.
  const isKnown = (name) =>
    known.some((word) => name === word || name.startsWith(`${word}_`) || name.endsWith(`_${word}`) || name.replaceAll("_", "") === word.replaceAll("_", ""));

  const hidden = new Set(heroes.filter((entry) => !released.includes(entry)).flatMap(codenames));
  for (const path of paths) {
    for (const place of HERO_NAMES) {
      const name = place.exec(path)?.[1];
      if (name) hidden.add(name);
    }
  }
  for (const path of oldPaths) {
    for (const place of [...HERO_NAMES, ...HERO_TALK]) {
      const name = place.exec(path)?.[1];
      if (name) hidden.add(name);
    }
  }
  // Heroes that were dropped long ago often only have their melee attack left.
  for (const [key, entry] of abilities) {
    const name = entry.m_eAbilityType === "EAbilityType_Melee" && /_melee_([a-z0-9_]+)$/.exec(key)?.[1];
    if (name && !bound.has(key)) hidden.add(name);
  }
  // A name without a hero of its own that a released hero's abilities take their effects from is that hero's older codename.
  const ownHero = new Set(heroes.flatMap(codenames));
  const effects = new Set(abilities.filter(([key]) => bound.has(key)).flatMap(([, entry]) => [...strings(entry)]).flatMap((text) => text.split("/").slice(1, -1)));
  for (const name of hidden) if (!ownHero.has(name) && effects.has(name)) known.push(name);
  for (const name of hidden) if (isKnown(name)) hidden.delete(name);
  for (const mode of COMING_MODES) hidden.add(mode);
  const isHiddenName = wordTest(new Set(hidden));
  const namesReleasedHero = wordTest(new Set(released.flatMap(codenames)));
  // Heroes dropped even earlier have no entry left, only a search word in the texts and folders that nothing released uses.
  // Some are everyday words, such as `spade`, so a file that also names a released hero is that hero's.
  const folders = new Set(paths.map((path) => LEFT_FOLDER.exec(path)?.[1]));
  const left = Object.keys(names).map((key) => /^hero_([a-z0-9_]+)_search$/.exec(key)?.[1]);
  const isLeftName = wordTest(new Set(left.filter((name) => name && folders.has(name) && !effects.has(name) && !isKnown(name))));
  const namesLeftHero = (text) => isLeftName(text) && !namesReleasedHero(text);
  // `PingedHaze` and `ClientToGCHazeData` name a hero as much as `pinged_haze` does.
  const namesHiddenHero = (text) => isHiddenName(text) || isHiddenName(text.replace(/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/g, "_"));

  const table = new Map(abilities);
  const keep = new Set([...bound].filter((key) => table.has(key)));
  for (const [key, entry] of abilities) {
    if ((isItem(entry) || isHeld(entry)) && !isOn(entry.m_bDisabled) && !isOn(entry.m_bInDevelopment) && names[key]) keep.add(key);
  }
  // An ability counts when released content leads to it, directly or through other abilities.
  const open = [...released.map(([, hero]) => hero), ...[...keep].map((key) => table.get(key))];
  for (const [key, npc] of npcs) if (!namesHiddenHero(key)) open.push(npc);
  while (open.length) {
    for (const text of strings(open.pop())) {
      const entry = table.get(text);
      if (!entry || keep.has(text) || isItem(entry) || namesHiddenHero(text)) continue;
      keep.add(text);
      open.push(entry);
    }
  }

  // Effects and sounds are filed under the bare ability name. Single words are too common to go by.
  const kept = [...keep].map(bareName);
  for (const [key] of abilities) {
    const name = bareName(key).toLowerCase();
    if (!keep.has(key) && name.includes("_") && !kept.some((other) => other.toLowerCase().includes(name))) hidden.add(name);
  }

  const inHiddenPlace = (path) =>
    HERO_PLACES.some((place) => {
      const name = place.exec(path)?.[1];
      return name && !isKnown(name);
    });
  const isHidden = wordTest(hidden);
  return {
    heroes: new Set(released.map(([key]) => key)),
    abilities: keep,
    isHidden: (text) => isHidden(text) || namesHiddenHero(text) || namesLeftHero(text) || inHiddenPlace(text),
    // For tables whose own keys say what is released: only the names of heroes, not words from dropped abilities.
    namesHiddenHero: (text) => namesHiddenHero(text) || inHiddenPlace(text),
    // Not for those tables: what a released entry names is in use, such as the `spade` of a card.
    namesLeftHero,
    namesReleasedHero,
  };
}
