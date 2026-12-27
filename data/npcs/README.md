# NPCs

| File | Content |
| --- | --- |
| `npc_units.json` | Troopers, bosses and neutrals: health, speed, ranges, modifiers |
| `npc_weapons.json` | Their weapons |
| `neutral_camps.json` | Neutral camps: number, first spawn, respawn |
| `nav_hulls.json` | Sizes for pathfinding |

Example from `npc_units.json`:

```json
"alt_npc_boss_tier1": {
  "code_class": "npc_trooper_boss",
  "m_nMaxHealth": 5500,
  "m_flRunSpeed": 300,
  "m_flPlayerDPS": 116,
  "m_flTrooperDPS": 35
}
```

- **NPCs.** `versus` is what a trooper does against each kind of target, `m_flDamageResist` in percent. `modifiers` are the effects its entry contains, including those that only apply in certain situations.
- **Camps** give `first_spawn` and `respawn` in seconds. The Midboss respawn time changes by `respawn_change` down to `respawn_min`; that it does so with every kill is read from the names, not checked in a match. `on_map` counts the camps on Midtown.
- **Weapons** have the same fields as those of [heroes](../weapons/README.md).
