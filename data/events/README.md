# Events

| File | Content |
| --- | --- |
| `game_events.json` | Events the game sends, such as a cast ability, with their fields and types |
| `seasonal.json` | Seasonal events: dates and the crates they swap in |

Example from `game_events.json`:

```json
"ability_level_changed": {
  "userid": "player_pawn",
  "ability": "ehandle",
  "abilitylevel": "long"
}
```

`crates` in `seasonal.json` gives for each normal crate the ones that can stand in its place, with their weight.
