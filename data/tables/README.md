# Tables

The game's own tables with every field, names and values unchanged. The prepared files say the same in fewer words.

| File | Prepared in |
| --- | --- |
| `heroes.json` | [heroes](../heroes/README.md) |
| `abilities.json` | [abilities](../abilities/README.md), [weapons](../weapons/README.md) |
| `items.json` | [items](../items/README.md) |
| `npc_units.json` | [npcs](../npcs/README.md) |
| `modifiers.json` | [modifiers](../modifiers/README.md) |
| `generic_data.json` | [economy](../economy/README.md), [modes](../modes/README.md) |
| `misc.json` | Pickups, crates and spawners: [economy](../economy/README.md) |
| `events.json` | [events](../events/README.md) |
| `small_files.json` | Smaller tables, by file |
| `asset_tags.json` | Tags Valve's editor sorts files by |

Example from `heroes.json`:

```json
"hero_haze": {
  "_class": "CitadelHeroData_t",
  "m_HeroID": 13,
  "m_strModelName": "models/heroes_staging/haze/haze.vmdl",
  "m_eHeroType": "ECitadelHeroType_Assassin"
}
```

`_base` and `_multibase` name the abstract entries an entry is built on; their values are already in it.
