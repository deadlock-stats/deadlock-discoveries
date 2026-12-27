/** NPC details, camps, bots, ranked seasons, statistics, pings and the shop's view of items. */
import { day, modifiers } from "./details.mjs";
import { numbers, weaponOf } from "./economy.mjs";


/** What an NPC has beyond its plain numbers. */
export function npcDetails({ m_mapWeaponInfos, ...npc }) {
  const versus = Object.entries(npc).filter(([key, value]) => key.startsWith("m_VS") && value && typeof value === "object");
  const found = modifiers(npc);
  return {
    abilities: npc.m_mapBoundAbilities && Object.values(npc.m_mapBoundAbilities),
    versus: versus.length ? Object.fromEntries(versus.map(([key, value]) => [key.slice(4), numbers(value)])) : undefined,
    modifiers: Object.keys(found).length ? found : undefined,
  };
}

export const npcWeapons = (npcs) =>
  Object.fromEntries(npcs.map(([key, npc]) => [key, weaponOf(npc)]).filter(([, weapon]) => weapon));

/** Camps the map really has; `placed` counts the map's entities by class and subclass name. */
export const camps = (misc, placed) =>
  Object.fromEntries(
    misc
      .filter(([key, entry]) => placed.get(key) && entry._class === "info_neutral_trooper_camp")
      .map(([key, entry]) => [
        key,
        {
          type: entry.m_eNeutralType,
          on_map: placed.get(key),
          first_spawn: entry.m_iInitialSpawnDelayInSeconds,
          respawn: entry.m_iSpawnIntervalInSeconds,
          respawn_change: entry.m_iSpawnIntervalChange || undefined,
          respawn_min: entry.m_iSpawnIntervalMin || undefined,
        },
      ]),
  );

/** Groups of the shop page, with released items only. */
export function shopGroups(generic, released) {
  const groups = {};
  for (const slot of ["Weapon", "Armor", "Spirit"]) {
    for (const { m_eShopGroup, m_vecUpgrades } of generic[`m_vec${slot}Groups`]) {
      const items = m_vecUpgrades.filter((key) => released.has(key));
      if (items.length) groups[`${slot}/${m_eShopGroup.slice(1)}`] = items;
    }
  }
  return groups;
}

/** Valve's own pick and win rates in percent, a snapshot from `as_of`. */
export function itemPopularity(heroes, released) {
  const table = {};
  for (const [key, { m_PopularItems: popular }] of heroes) {
    if (!popular?.m_mapGeneratedItemPopularity) continue;
    const phases = Object.entries(popular.m_mapGeneratedItemPopularity).map(([phase, items]) => [
      phase.split("_").at(-1),
      Object.fromEntries(
        Object.entries(items)
          .filter(([item]) => released.has(item))
          .map(([item, rate]) => [item, { pick: rate.m_flPickPct, win: rate.m_flWinratePct }]),
      ),
    ]);
    table[key] = { as_of: day(popular.m_unTimestamp), ...Object.fromEntries(phases) };
  }
  return table;
}

export const botDifficulty = (bots) => Object.fromEntries(bots.map(([key, bot]) => [key, numbers(bot)]));

/** Seasons that had started when this version of the game came out. */
export function rankedSeasons(seasons, released, nameOf) {
  const started = seasons.filter(([, season]) => season.m_vecIntervals?.some((interval) => interval.m_rtIntervalStartTimestamp * 1000 <= released));
  return Object.fromEntries(
    started.map(([key, { m_vecIntervals, m_vecRankInfo, m_vecValidPartySizes, m_strSeasonLocName, ...season }]) => [
      key,
      {
        name: nameOf(m_strSeasonLocName),
        intervals: m_vecIntervals.map((interval) => ({ from: day(interval.m_rtIntervalStartTimestamp), to: day(interval.m_rtIntervalEndTimestamp) })),
        party_sizes: m_vecValidPartySizes,
        ranks: numbers(m_vecRankInfo),
        ...numbers(season),
      },
    ]),
  );
}

export const accolades = (table, nameOf) =>
  Object.fromEntries(
    table.map(([key, entry]) => [
      key,
      { id: entry.m_unAccoladeID, name: nameOf(entry.m_sFlavorName), stat: entry.m_sTrackedStatName, thresholds: entry.m_vecThresholds },
    ]),
  );

/** `tables` holds the lists by scope: player, team, match. */
export function trackedStats(tables) {
  const found = {};
  for (const [scope, table] of Object.entries(tables)) {
    for (const [key, stat] of table) {
      const { m_strIndividualStat: of, m_eAggregate: how } = stat.m_aggregateData ?? {};
      found[`${scope}/${key}`] = {
        id: stat.m_unStatID,
        expression: stat.m_expressionData?.strExpression.trim(),
        aggregate: of && { stat: of, by: how.split("_").at(-1) },
      };
    }
  }
  return found;
}

export const pingWheel = (table, nameOf) =>
  Object.fromEntries(
    table.map(([key, ping]) => [
      key,
      { id: ping.m_unPingWheelOptionID, label: nameOf(ping.m_strCommsWheelLabelToken), concept: ping.m_ePingConcept, on_wheel: ping.m_bCommsWheelBindable },
    ]),
  );

/** What the ping menu offers when a player pings a certain target. */
export const pingTargets = (table) =>
  Object.fromEntries(
    table.map(([key, target]) => [
      key,
      {
        matches: target.m_match?.m_vecEntityClasses,
        default: target.m_eDefaultConcept,
        north: target.m_SlotNorth?.m_Option?.m_ePingConcept,
        east: target.m_SlotEast?.m_Option?.m_ePingConcept,
        south: target.m_SlotSouth?.m_Option?.m_ePingConcept,
        west: target.m_SlotWest?.m_Option?.m_ePingConcept,
      },
    ]),
  );
