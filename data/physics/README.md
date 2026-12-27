# Physics

| File | Content |
| --- | --- |
| `surfaces.json` | Surfaces: friction, density, sounds, impact effects |
| `collision_rules.json` | What each kind of thing collides with |
| `breakables.json` | Health and damage factors of things that break |
| `explosions.json` | Effect, sound and mark of each kind of explosion |
| `decals.json` | Marks bullets and hits leave |

Example from `collision_rules.json`:

```json
"block_mantle": {
  "description": "prevents mantle in this area",
  "collision_group": "ConditionallySolid",
  "interact_as": ["Citadel_BlockMantle"],
  "interact_with": [],
  "interact_exclude": []
}
```

An entry with `base` or `_base` takes from that one what it does not set itself.
