# Items

| File | Content |
| --- | --- |
| `items.json` | Every released item: tier, slot, components, values, scaling, upgrades |
| `shop_groups.json` | Items by the shop's own groups, such as `Armor/AntiHealing` |
| `popularity.json` | Valve's pick and win rates per hero and phase of the match |

The game's full entry is in [`tables/items.json`](../tables/README.md), names in other languages are in [`names/items.json`](../names/README.md).

Example from `items.json`:

```json
"upgrade_headshot_booster": {
  "id": 2010028405,
  "name": "Headshot Booster",
  "tier": 1,
  "slot": "WeaponMod",
  "activation": "PASSIVE",
  "provides": { "BonusHealth": "HEALTH_MAX" },
  "properties": { "AbilityCooldown": 9, "HeadShotBonusDamage": "45", "BonusHealth": "30" },
  "upgrades": [[{ "property": "HeadShotBonusDamage", "bonus": "55" }]]
}
```

- `slot` is the game's name: `WeaponMod` is Weapon, `Armor` is Vitality, `Tech` is Spirit. The price per tier is in [`economy/shop.json`](../economy/README.md).
- `components` are the items it is built from. `imbue` says which ability it can be put on, `disabled_on` which heroes cannot use it.
- `corrupted` is what a corrupted item changes on top. What it can take away is in [`modes/corruption_penalties.json`](../modes/README.md).
- `scaling`, `upgrades`, `properties` and `provides` work as for [abilities](../abilities/README.md#upgrades).
- **Pick and win rates** in `popularity.json` are Valve's own, in percent, for early, mid and late game. They are a snapshot from `as_of`, not current numbers, and the file gives no sample size.
