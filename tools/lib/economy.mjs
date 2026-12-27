/** Weapons, levels, shop, rewards and pickups. Numbers only: effects, sounds, icons and colors stay in raw/. */

const suffix = (value) => value?.split("_").at(-1);

/** The numbers and switches of a value, however deep they sit; undefined when there are none. */
export function numbers(value) {
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "string") return value.trim() === "" || Number.isNaN(Number(value)) ? undefined : Number(value);
  if (Array.isArray(value)) {
    const list = value.map(numbers).filter((item) => item !== undefined);
    return list.length ? list : undefined;
  }
  if (!value || typeof value !== "object") return undefined;
  const found = Object.entries(value).map(([key, child]) => [key, numbers(child)]).filter(([, child]) => child !== undefined);
  return found.length ? Object.fromEntries(found) : undefined;
}

/** Every ability inherits an empty weapon block; only one that deals bullet damage is a weapon. */
export function weaponOf(ability) {
  const modes = Object.entries(ability.m_mapWeaponInfos ?? {}).filter(([, info]) => info.m_flBulletDamage > 0);
  return modes.length ? Object.fromEntries(modes.map(([mode, info]) => [mode, numbers(info)])) : undefined;
}

/** `souls` is the total a player needs for the level. */
export const levels = (hero) =>
  Object.fromEntries(
    Object.entries(hero.m_mapLevelInfo ?? {}).map(([level, info]) => [
      level,
      { souls: info.m_unRequiredGold, grants: info.m_mapBonusCurrencies ?? {}, boon: info.m_bUseStandardUpgrade ?? false },
    ]),
  );

export function shop(generic, hero) {
  const bonuses = Object.entries(hero.m_MapModCostBonuses).map(([slot, steps]) => [
    suffix(slot),
    steps.map((step) => ({ souls: step.nGoldThreshold, bonus: step.flBonus })),
  ]);
  return {
    price_per_tier: Object.fromEntries(generic.m_nItemPricePerTier.map((price, tier) => [tier, price]).slice(1)),
    active_item_slots: generic.m_nActiveItemSlotCount,
    bonus_for_souls_spent: Object.fromEntries(bonuses),
  };
}

export const rewards = (generic) => ({
  trooper_kill_share: generic.m_flTrooperKillGoldShareFrac,
  hero_kill_share: generic.m_flHeroKillGoldShareFrac,
  objectives: numbers(generic.m_ObjectiveParams),
  rejuvenator: numbers(generic.m_RejuvParams),
  crate_spawn_times: numbers(generic.m_BreakableSpawnTimeDesc),
  pickups_by_minute: numbers(generic.m_BreakablePowerupLootParams?.m_mapPickupsByMatchTimeMins),
});

/** The stats a modifier changes; `min` and `max` when the value grows during the match. */
export function effectsOf(modifier) {
  const effects = modifier.m_vecScriptValues ?? modifier.m_vecModifierValues ?? [];
  if (!effects.length) return undefined;
  return effects.map((effect) => ({
    stat: effect.m_eModifierValue.replace("MODIFIER_VALUE_", ""),
    ...(effect.m_value !== undefined && { value: effect.m_value }),
    ...(effect.m_valueMin !== undefined && { min: effect.m_valueMin, max: effect.m_valueMax }),
  }));
}

function pickup(entry, name) {
  const heal = Object.entries(entry).filter(([key]) => /^m_(fl(Heal|Regen|MissingPct)|bUseFixedDuration)/.test(key));
  const buff = entry.m_sModifer ?? {};
  return {
    name,
    code_class: entry._class,
    souls: entry.m_flGoldAmount,
    souls_per_minute: entry.m_flGoldPerMinuteAmount,
    effects: effectsOf(buff),
    heal: numbers(Object.fromEntries(heal)),
    permanent: entry.m_bIsPermanentPickup,
    duration: buff.m_flDuration,
    // Match minutes between which the effect grows from min to max.
    growth_minutes: buff.m_flTimeMin === undefined ? undefined : [buff.m_flTimeMin, buff.m_flTimeMax],
    collected_by: entry.m_eCollectionMethod,
    pickup_radius: entry.m_flPickupRadius.m_flBase,
    lies_for: entry.m_flPickupExpirationDuration?.m_flBase,
  };
}

// Most crates ignore their own times: the map gives them a group, which is a place in `crate_spawn_times`.
const ownTimes = (entry) => !("m_flPowerupDropChance" in entry) || entry.m_bUseVDataSpawnTimes;

const source = (entry) => ({
  code_class: entry._class,
  ...(ownTimes(entry) && { first_spawn: entry.m_flInitialSpawnTime, respawn: entry.m_flRespawnTime ?? entry.m_flSpawnInterval }),
  drop_chance: entry.m_flPowerupDropChance,
  heavy_melee_only: entry.m_bHeavyMeleeOnly,
  pickups: entry.m_mapPickupChances ?? { [entry.m_sPickup]: 1 },
});

/**
 * Pickups a match really has: what the map places and what its crates and spawners give, plus the loot
 * by match time. Tests, old events and whatever is not in use yet are never reached.
 *
 * @param misc  [key, entry] list
 * @param placed  class, subclass and pickup names of the map's entities
 * @param nameOf  English text by token
 */
export function pickups({ misc, placed, generic, nameOf }) {
  const table = new Map(misc);
  const given = new Set(Object.values(generic.m_BreakablePowerupLootParams?.m_mapPickupsByMatchTimeMins ?? {}).flatMap(Object.keys));
  const sources = {};
  for (const [key, entry] of misc) {
    if (!placed.has(key)) continue;
    given.add(key);
    if (!(entry.m_mapPickupChances || entry.m_sPickup)) continue;
    sources[key] = source(entry);
    for (const name of Object.keys(sources[key].pickups)) given.add(name);
  }
  const found = [...given].filter((key) => table.get(key)?.m_flPickupRadius).map((key) => {
    const entry = table.get(key);
    return [key, pickup(entry, nameOf(entry.m_sNameLocString?.replace(/^#|:f$/g, "")))];
  });
  return { sources, pickups: Object.fromEntries(found) };
}
