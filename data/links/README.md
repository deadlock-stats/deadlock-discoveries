# Links

Which file uses which.

| File | Content |
| --- | --- |
| `uses.json` | File -> files it refers to |
| `used_by.json` | The same the other way round |
| `heroes.json` | All files of each hero, by type |
| `sound_events_of.json` | Sound file -> events that play it |
| `unreferenced.json` | Files nothing refers to, by type |

Example from `sound_events_of.json`:

```json
"sounds/abilities/abrams/a2_charge/abrams_a2_charge_wall_impact.vsnd": ["Abrams.Charge.Wall.Impact"]
```

- A map stands for all its parts.
- In `heroes.json`, `own` is what no other hero leads to and `shared` the rest. It starts from the hero's and its abilities' entries, so voice lines and sounds of animations are not in it.
- `unreferenced.json` lists files that no other file and no name in the game's libraries leads to. Many are leftovers, but the game can also put a name together while running.
