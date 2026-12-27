# History

Which value changed in which update since August 2024, from the old versions [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock) keeps.

| File | Content |
| --- | --- |
| `updates.json` | By version: date, and what was added, removed and changed |
| `heroes.json`, `abilities.json`, `items.json`, `npc_units.json`, `modifiers.json`, `misc.json`, `generic_data.json` | The tables of the same name in [tables](../tables/README.md) |
| `small_tables.json` | The game's smaller tables, as `file: entry` |
| `default_builds.json` | Valve's default builds |
| `names.json` | English names and labels, by text key: what something was called before |
| `settings.json` | Settings files, as `file: setting` |
| `sounds.json` | Sound events |
| `game_events.json`, `entity_classes.json` | Events and map classes |
| `console_variables.json`, `console_commands.json` | Console |
| `files.json`, `files_removed.json` | Files of the main archive, by folder |
| `downloads.json` | Files and bytes of each Steam package |

Example from `items.json`:

```json
"upgrade_headshot_booster": {
  "since": 5044,
  "fields": {
    "m_mapAbilityProperties.AbilityCooldown.m_strValue": [[5044, "7"], [5136, 7.5], [5433, 8.5], [5554, 6], [5624, 8], [5983, 9]]
  }
}
```

Here the cooldown was 7 at the start of the records, 7.5 from client 5136 on, and is 9 since 5983.

In `names.json` the field is `value`: `hero_magician` was `Magician` from 5297 on, `THE MAGNIFICENT SINCLAIR` from 5458 and `Sinclair` since 5496.

- `since` is the first client version with the entry; 5044 is where the records start. An entry with `until` was gone from that version on.
- `fields` lists only what ever changed, as `[client, value]` from that version on. `null` means the field was not there. A field that comes for every entry at once is usually new in the game's code.
- Items of a list go by their name, such as `m_vecAbilityUpgrades.0.AbilityCooldown.m_strBonus`, or by their place, counted from 0.
- `(not released)` stands for a value that names something not in the game.
- `updates.json` has the same by version, with the number of changed fields. Files and sounds are only counted. The date is the day the tracker saw the update.
- `files.json` lists the versions of each file: the first with it, then each with another content or in which it came back. `files_removed.json` has the first version with the file and the first without.
- The records of the console start at 6395, those of entity classes at 6723 and those of downloads at 6745.

What is missing and why: [Released content only](../../README.md#released-content-only).
