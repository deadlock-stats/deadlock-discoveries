# Modes

| File | Content |
| --- | --- |
| `street_brawl.json` | Rules of Street Brawl: rounds, times, souls, item draft |
| `rules.json` | Urn (`urn`), Rift (`rift`), Christmas broker, goals for new players by skill tier |
| `corruption_penalties.json` | What a corrupted item can take away |

Example from `corruption_penalties.json`:

```json
"BulletResist": {
  "weight": 1,
  "effects": [{ "stat": "BULLET_AND_MELEE_RESIST_REDUCTION", "per_tier": [-3, -4, -5, -6, 0] }]
}
```

- **Street Brawl** lists hold one value per round.
- A list for tiers starts at tier 1 in `corruption_penalties.json`; elsewhere the game's lists start at tier 0.
- Rules without a value in the files, such as how fast the Urn is delivered, are in the game code.
