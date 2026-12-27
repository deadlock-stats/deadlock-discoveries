# Heroes

| File | Content |
| --- | --- |
| `heroes.json` | ID, name, model, abilities by slot, starting stats, growth, scaling, tags |
| `default_builds.json` | Valve's default builds: items by category and ability order |

The game's full entry is in [`tables/heroes.json`](../tables/README.md).

Example from `heroes.json`:

```json
"hero_haze": {
  "id": 13,
  "name": "Haze",
  "complexity": 1,
  "abilities": { "ESlot_Weapon_Primary": "citadel_weapon_haze_set", "ESlot_Signature_1": "ability_sleep_dagger" },
  "starting_stats": { "EMaxHealth": 695, "EStamina": 3 },
  "per_boon": {
    "BASE_BULLET_DAMAGE_FROM_LEVEL": 0.143,
    "BASE_HEALTH_FROM_LEVEL": 35,
    "BASE_MELEE_DAMAGE_FROM_LEVEL": 1.58,
    "TECH_POWER": 0.5
  },
  "scaling": { "EClipSize": { "stats": ["ETechPower"], "scale": 0.5 } }
}
```

- **Growth.** `per_boon` is what every level from 2 to 36 adds, such as `BASE_HEALTH_FROM_LEVEL` and `TECH_POWER` (Spirit). `scaling` lists stats that grow with another stat, in the same form as for [abilities](../abilities/README.md#scaling); only some heroes have it. The names are the game's, without `MODIFIER_VALUE_` and without entries that are 0.
- **Abilities.** `ESlot_Signature_1` to `4` are the hero's own four, `ESlot_Weapon_Primary` is the gun, see [weapons](../weapons/README.md).
- **Street Brawl.** `street_brawl_item_weights` changes how often an item is offered to the hero; that is read from the name.
- **Default builds** keep Valve's order. A category without a `name` has none in the file. The comments in the builds are left out.
