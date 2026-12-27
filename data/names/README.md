# Names

| File | Content |
| --- | --- |
| `heroes.json`, `abilities.json`, `items.json` | Name in every language that has one |
| `npc_units.json`, `modifiers.json`, `pickups.json` | The same for units, effects on a player and pickups |
| `ranks.json`, `ranked_seasons.json` | Ranks and ranked seasons |
| `districts.json`, `lanes.json` | Places on the match map |
| `pings.json`, `key_bindings.json` | What a ping says, and the actions in the key settings |
| `accolades.json`, `hero_tags.json` | Awards after a match, and the words that describe a hero |
| `properties.json`, `units.json` | Label and unit of each ability and item value, such as `Cast Range` and `m` |
| `stats.json`, `modifier_values.json` | Names of stats, by the game's name for them |
| `text_keys.json`, `engine_text_keys.json` | Keys of the game's and the engine's texts, by file, without the texts |

Example from `items.json`:

```json
"upgrade_ability_power_shard": {
  "english": "Echo Shard",
  "german": "Echo-Splitter",
  "french": "Éclat d'écho"
}
```

In `ranks.json`, `0` to `11` are the ranks shown today and `rank0` to `rank11` an older list the files still hold. [ranked](../ranked/README.md) has both in English side by side.

The languages carry Steam's names: `schinese` is Simplified Chinese, `koreana` Korean, `latam` Latin American Spanish, `brazilian` Brazilian Portuguese. Descriptions and lore are Valve's writing and stay out.
