# Abilities

| File | Content |
| --- | --- |
| `abilities.json` | Every ability a released hero, a released item or an NPC uses: type, targeting, values, scaling, upgrades |

The game's full entry is in [`tables/abilities.json`](../tables/README.md), names in other languages are in [`names/abilities.json`](../names/README.md).

Example from `abilities.json`:

```json
"ability_afterburn": {
  "id": 1593133799,
  "name": "Afterburn",
  "type": "Signature",
  "heroes": ["hero_inferno"],
  "properties": { "BuildUpDuration": "17", "DPS": 14 },
  "scaling": { "DPS": { "function": "tech_damage", "stats": ["ETechPower"], "implied": true, "scale": 0.66 } },
  "upgrades": [
    [{ "property": "DPS", "bonus": "16" }],
    [{ "property": "OutgoingTechDamagePercent", "bonus": "-35" }],
    [{ "property": "BurnDuration", "bonus": 3 }]
  ]
}
```

| Field | Meaning |
| --- | --- |
| `id` | [Class ID](../../notes/class-ids.md), as in match data and builds |
| `heroes` | Heroes that have the ability |
| `properties` | Values it uses; unused ones every ability inherits are left out |
| `provides` | Property -> stat it changes |
| `usage`, `applies` | When a property counts, in the game's words |
| `street_brawl` | Values that differ in Street Brawl |
| `scaling`, `upgrades` | See below |
| `modifiers` | Effects it puts on units, with their numbers |
| `linked` | Other abilities it brings along |

## Upgrades

`upgrades` is a list of tiers, each a list of changes. Without `type` the `bonus` is added to the base value. `EMultiplyBase` multiplies it, `EAddToScale` and `EMultiplyScale` change its scaling, for `scale_stat` only if that is given. `street_brawl_bonus` is the value for Street Brawl; that it replaces `bonus` is read from the field name, not checked in a match.

## Scaling

`scaling` says which stats change a property. `stats` holds the game's names:

| Stat | In the game |
| --- | --- |
| `ETechPower` | Spirit Power |
| `ETechRange` | Ability Range |
| `ETechDuration` | Ability Duration |
| `ETechCooldown`, `EItemCooldown` | cooldown of abilities, of items |
| `ETechCooldownBetweenChargeUses` | Charge Cooldown |
| `EMaxChargesIncrease` | extra charges |
| `ELevelUpBoons` | boons |

`scale` is the factor; without it the game's default of 1 applies. With several `stats`, `scale_stat` is the one the factor belongs to. `street_brawl_scale` is the factor for Street Brawl.

`implied` means the game file names only the kind of function, and the stat comes from other entries that use it and do name one. For `healing_boon_scale` there is no such entry, so its `ELevelUpBoons` is read from the name. `base_weapon_damage` stays without a stat.

Properties without scaling do not scale, or the game has it switched off.
