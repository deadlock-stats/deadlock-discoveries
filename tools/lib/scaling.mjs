// These functions usually do not name their stat. It follows from the entries that do,
// except for the boon function, where only the name says it.
const IMPLIED = {
  scale_function_tech_damage: "ETechPower",
  scale_function_healing_spirit_scale: "ETechPower",
  scale_function_tech_duration: "ETechDuration",
  scale_function_tech_range: "ETechRange",
  scale_function_tech_range_rounded: "ETechRange",
  scale_function_ability_charges: "EMaxChargesIncrease",
  scale_function_ability_recharge_time: "ETechCooldownBetweenChargeUses",
  scale_function_healing_boon_scale: "ELevelUpBoons",
};

/** What one ability property scales with, or undefined when it does not scale. */
export function scalingOf(property) {
  const source = property?.m_subclassScaleFunction;
  const kind = source?._class;
  // Without a class there is no function, whatever else is left in the block.
  if (!kind || kind === "scale_function_base" || source.m_bFunctionDisabled) return undefined;

  // EStatsCount is the schema's "not set".
  const named = source.m_eSpecificStatScaleType === "EStatsCount" ? undefined : source.m_eSpecificStatScaleType || undefined;
  const several = kind === "scale_function_multi_stats" ? (source.m_vecScalingStats ?? []) : [];
  const stat = named ?? (several.length ? undefined : IMPLIED[kind]);
  const stats = several.length ? several : stat ? [stat] : [];

  return {
    function: kind.replace("scale_function_", ""),
    stats,
    ...(!named && !several.length && stat && { implied: true }),
    ...(source.m_flStatScale !== undefined && { scale: Number(source.m_flStatScale) }),
    ...(several.length && named && { scale_stat: named }),
    ...(source.m_flStreetBrawlStatScale !== undefined && { street_brawl_scale: Number(source.m_flStreetBrawlStatScale) }),
  };
}

/**
 * Scaling of an entry's properties. The base entry gives every ability a cooldown, charges, a range and
 * so on; only properties with a value, an upgrade or an own factor say something about this one.
 */
export function scalingTable(properties, values, tiers = []) {
  const upgraded = new Set(tiers.flat().map((upgrade) => upgrade.property));
  const table = {};
  for (const [name, property] of Object.entries(properties ?? {})) {
    const scaling = scalingOf(property);
    // -1 is the base entry's "none", for example the time between charges.
    const used = name in values && Number(values[name]) !== -1;
    if (scaling && (used || upgraded.has(name) || scaling.scale)) table[name] = scaling;
  }
  return Object.keys(table).length ? table : undefined;
}

/** Hero stats that grow with another stat, in the same form as an ability's scaling. */
export function heroScaling(hero) {
  const table = Object.fromEntries(
    Object.entries(hero.m_mapScalingStats ?? {}).map(([stat, { eScalingStat, flScale = 1 }]) => [
      stat,
      { stats: [eScalingStat], scale: Number(flScale) },
    ]),
  );
  return Object.keys(table).length ? table : undefined;
}

/** What a hero gains with every boon. */
export function perBoon(hero) {
  const gains = Object.entries(hero.m_mapStandardLevelUpUpgrades ?? {})
    .map(([name, value]) => [name.replace("MODIFIER_VALUE_", ""), Number(value)])
    .filter(([name, value]) => value && name !== "BOON_COUNT");
  return gains.length ? Object.fromEntries(gains) : undefined;
}
