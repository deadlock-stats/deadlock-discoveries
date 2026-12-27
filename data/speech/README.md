# Speech

When heroes, troopers and announcers speak.

| File | Content |
| --- | --- |
| `rules.json` | Rules by speaker: conditions, sounds, delays |
| `conditions.json` | The conditions the rules name, by the speaker whose file has them |
| `priorities.json` | Which occasion comes first |

Example from `conditions.json`:

```json
"haze": {
  "IsSmokeBomb": { "key": "ability_name", "value": "ability_smoke_bomb" },
  "IsFixation": { "key": "ability_name", "value": "ability_stacking_damage" }
}
```

- Rules are nested: a rule under `then` needs the conditions of all rules above it.
- `when` names conditions from `conditions.json`, `says` lists sound events, one of which is played.
- `delay`, `respeak_delay` and `cooldown` are in seconds; those with `rule_` in front belong to the rule, the others to the line.

The game uses some old codenames here, such as `airheart` for `hero_deadpack`.
