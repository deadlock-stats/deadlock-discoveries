/** What abilities, items and heroes have beyond their property values, and the rules of the game modes. */
import { effectsOf, numbers } from "./economy.mjs";

const COSMETIC = /Color|Particle|Sound|Model|Icon|Hud|Outline|Camera|Sequence|CSS|ScreenShake|LocToken|IsHidden/i;

export const day = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 10);

/** `CITADEL_UNIT_TARGET_HERO_ENEMY | ...` as a list without the shared prefix. */
const flags = (text, prefix) => {
  const list = (text ?? "").split("|").map((flag) => flag.trim().replace(prefix, "")).filter(Boolean);
  return list.length ? list : undefined;
};
const filled = (table) => (table && Object.values(table).some((value) => value !== undefined) ? table : undefined);
const withoutLooks = (block) => Object.fromEntries(Object.entries(block).filter(([key]) => !COSMETIC.test(key)));

/** Every modifier inside a block, also in auras and lists, with its numbers and effects. */
export function modifiers(value, found = {}) {
  if (!value || typeof value !== "object") return found;
  if (typeof value._class === "string" && value._class.startsWith("modifier")) {
    const own = Object.entries(withoutLooks(value)).filter(([, child]) => typeof child !== "object");
    const effects = effectsOf(value);
    const entry = { ...numbers(Object.fromEntries(own)), ...(effects && { effects }) };
    if (Object.keys(entry).length) found[value._my_subclass_name ?? value._class] = entry;
  }
  for (const child of Object.values(value)) modifiers(child, found);
  return found;
}

function projectiles(infos = {}) {
  const list = Object.entries(infos).map(([mode, info]) => [
    mode,
    { ...numbers(withoutLooks(info)), behaviors: flags(info.m_nBehaviors, "PBF_"), targets: flags(info.m_nTargetTypes, "CITADEL_UNIT_TARGET_") },
  ]);
  return list.length ? Object.fromEntries(list) : undefined;
}

function melee(entry) {
  if (!entry.m_mapAttacks) return undefined;
  const attacks = Object.entries(entry.m_mapAttacks).map(([name, attack]) => [name.replace("EAttackType_", ""), numbers(withoutLooks(attack))]);
  return { parry_window: entry.m_flParryWindow, parry_stun: entry.m_flParryStunTime, attacks: Object.fromEntries(attacks) };
}

/** One field of the properties that have a value or get one from an upgrade; every ability also inherits unused ones. */
function perProperty(entry, read) {
  const upgraded = new Set((entry.m_vecAbilityUpgrades ?? []).flatMap((tier) => (tier.m_vecPropertyUpgrades ?? []).map((change) => change.m_strPropertyName)));
  const isUsed = ([name, property]) => property && (upgraded.has(name) || property.m_strStreetBrawlValue !== undefined || !/^(0|)$/.test(String(property.m_strValue ?? "")));
  const found = Object.entries(entry.m_mapAbilityProperties ?? {}).filter(isUsed).map(([name, property]) => [name, read(property)]);
  return filled(Object.fromEntries(found.filter(([, value]) => value !== undefined && value !== null)));
}

/** Shared by abilities and items. `released` holds the abilities and items that are out. */
export function castDetails(entry, released) {
  const found = modifiers({ ...entry, m_mapWeaponInfos: undefined });
  const linked = Object.keys(entry.m_mapDependentAbilities ?? {}).filter((key) => released.has(key));
  return {
    activation: entry.m_eAbilityActivation?.replace("CITADEL_ABILITY_ACTIVATION_", ""),
    behaviors: flags(entry.m_AbilityBehaviorsBits, "CITADEL_ABILITY_BEHAVIOR_"),
    targeting: filled({
      location: entry.m_eAbilityTargetingLocation?.replace("CITADEL_ABILITY_TARGETING_LOCATION_", ""),
      shape: entry.m_eAbilityTargetingShape?.replace("CITADEL_ABILITY_TARGETING_SHAPE_", ""),
      targets: flags(entry.m_nAbilityTargetTypes, "CITADEL_UNIT_TARGET_"),
      flags: flags(entry.m_nAbilityTargetFlags, "CITADEL_UNIT_TARGET_FLAG_"),
      cone_angle: entry.m_flTargetingConeAngle,
      cone_half_width: entry.m_flTargetingConeHalfWidth,
    }),
    interrupted_by: flags(entry.m_bitsInterruptingStates, "MODIFIER_STATE_"),
    street_brawl: perProperty(entry, (property) => property.m_strStreetBrawlValue),
    provides: perProperty(entry, (property) => property.m_eProvidedPropertyType?.replace("MODIFIER_VALUE_", "") || undefined),
    usage: perProperty(entry, (property) => property.m_eStatsUsageFlags || undefined),
    applies: perProperty(entry, (property) => property.m_eApplyFilter?.replace("EApplyFilter_", "")),
    projectiles: projectiles(entry.m_mapProjectileInfos),
    modifiers: Object.keys(found).length ? found : undefined,
    linked: linked.length ? linked : undefined,
    melee: melee(entry),
  };
}

export function itemDetails(entry, releasedHeroes) {
  const corrupted = (entry.m_CorruptedItemInfo?.m_Upgrade?.m_vecPropertyUpgrades ?? []).map((change) => [change.m_strPropertyName, change.m_strBonus]);
  const banned = (entry.m_vecDisabledOnHeroes ?? []).filter((hero) => releasedHeroes.has(hero));
  return {
    requires: entry.m_eAbilityRequirements?.replace("ERequirement", ""),
    imbue: entry.m_TargetAbilityEffectsToApply?.replace("CITADEL_TARGET_ABILITY_BEHAVIOR_IMBUE_", ""),
    shop_filters: flags(entry.m_eAdditionalShopFilters, "EShopFilter"),
    not_in_shop_filters: flags(entry.m_eDisableShopFilters, "EShopFilter"),
    disabled_on: banned.length ? banned : undefined,
    not_purchasable: entry.m_bNotPurchasable || undefined,
    corrupted: corrupted.length ? Object.fromEntries(corrupted) : undefined,
    christmas_broker_tier: Number(entry.m_eChristmasBrokerTier?.split("_").at(-1)) || undefined,
  };
}

export function heroDetails(hero, nameOf, released) {
  const weights = Object.entries(hero.m_mapItemDraftBucketing ?? {}).filter(([item]) => released.has(item));
  const counters = Object.entries(hero.m_mapItemDraftCounterWeights ?? {}).filter(([item]) => released.has(item));
  return {
    type: hero.m_eHeroType?.replace("ECitadelHeroType_", ""),
    tags: hero.m_vecHeroTags?.map(nameOf).filter(Boolean),
    gun: nameOf(hero.m_strGunTag),
    gender: hero.m_strHeroGender || undefined,
    resource: hero.m_eAbilityResourceType?.replace(/^EResourceType_(None)?/, "") || undefined,
    color: hero.m_colorUI,
    recommended: filled({ new_players: hero.m_bNewPlayerRecommended, laning: hero.m_bLaneTestingRecommended }),
    bot_difficulty: { ally: hero.m_nAllyBotDifficulty, enemy: hero.m_nEnemyBotDifficulty },
    fits_in_tunnels: hero.m_bAllowedInTunnels,
    collision_radius: hero.m_flCollisionRadius,
    step_height: hero.m_flStepHeight,
    stealth_speed: hero.m_flStealthSpeedMetersPerSecond,
    street_brawl_item_weights: weights.length ? Object.fromEntries(weights.map(([item, entry]) => [item, entry.m_flWeight])) : undefined,
    street_brawl_counter_weights: counters.length ? Object.fromEntries(counters) : undefined,
  };
}

/** Numbers and tiers; sounds, effects and models stay in raw/. */
function rules(value) {
  if (typeof value === "string") return /^EModTier_\d$/.test(value) ? Number(value.at(-1)) : undefined;
  if (Array.isArray(value)) return value.map(rules);
  if (!value || typeof value !== "object") return value;
  const found = Object.entries(withoutLooks(value)).map(([key, child]) => [key, rules(child)]);
  return Object.fromEntries(found.filter(([, child]) => child !== undefined));
}

export const streetBrawl = (generic) => rules(generic.m_StreetBrawl);

export function matchRules(generic, released) {
  const broker = Object.entries(generic).filter(([key]) => key.includes("ChristmasBroker") && !key.endsWith("SetOffers"));
  const sets = (generic.m_vecChristmasBrokerSetOffers ?? []).map((set) => ({ chance: set.m_flChance, items: set.m_vecItems.filter((item) => released.has(item)) }));
  return {
    urn: rules(generic.m_IdolParams),
    rift: rules(generic.m_KothParams),
    camp_timer_shown_from: { distance: generic.m_flNeutralCampRespawnTimerShowDistance },
    christmas_broker: { ...rules(Object.fromEntries(broker)), set_offers: sets },
    new_player_metrics: Object.fromEntries(generic.m_NewPlayerMetrics.map(({ m_strSkillTierName, ...goals }) => [m_strSkillTierName, numbers(goals)])),
  };
}

/** What a corrupted item can take away, by tier 1 to 5. Some values carry a unit, such as `-0.4m`. */
export const corruptionPenalties = (generic) =>
  Object.fromEntries(
    generic.m_vecCorruptedPenaltyDefs.map((penalty) => [
      penalty.m_strName,
      {
        weight: penalty.m_flRollWeight,
        effects: penalty.m_vecEffects.map((effect) => ({ stat: effect.m_eModifierValue.replace("MODIFIER_VALUE_", ""), per_tier: effect.m_strBonusPerTier.slice(1).map((bonus) => (Number.isNaN(Number(bonus)) ? bonus : Number(bonus))) })),
      },
    ]),
  );

/** Events that had started when this version of the game came out. */
export const seasonalEvents = (events, released) =>
  Object.fromEntries(
    events
      .filter(([, event]) => event.m_rtEventStartTime * 1000 <= released)
      .map(([key, event]) => [key, { from: day(event.m_rtEventStartTime), to: day(event.m_rtEventEndTime), crates: event.m_mapBreakablePropVDataOverride }]),
  );
