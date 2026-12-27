# Maps

| File | Content |
| --- | --- |
| `districts.json`, `lanes.json` | Names of districts and lanes, lane colours |
| `scripts.json` | Map scripts |
| `scenes.json` | The small scenes behind the hero pages, with their entities |
| `*/entities.json` | Gameplay entities: place, size and what they do |
| `*/entity_classes.json` | Number of entities per class |
| `*/entity_fields.json` | Every field of every entity, lights included |
| `*/parts.json` | How often each model and material is used in the level, most used first |
| `*/nav_areas.json`, `*/nav_corners.json` | The mesh NPCs and bots walk on |
| `*/nav_graph.json` | The coarse graph for long routes |
| `*/nav_settings.json` | Settings the mesh was built with, sizes of the walkers |

The folders are the match map (`dl_midtown`), the hideout (`dl_hideout`), the hero testing map (`hero_testing`) and the tutorial (`new_player_basics`).

Example from `dl_midtown/entities.json`:

```json
"1376238:3589": {
  "class": "citadel_tunnel_node",
  "name": "[PR#]1376238_south_mid_sewer_02",
  "origin": [2736, -1152, 100],
  "angles": [0, 0, 0],
  "tunnel_id": 0,
  "connects": ["[PR#]1376238_south_mid_sewer_01", "[PR#]1376238_south_mid_sewer_03", "[PR#]1376238_south_mid_sewer_08"]
}
```

- **Entities.** `size` is the box around a trigger, relative to `origin` before turning it by `angles`. `path` lists points relative to `origin`. Names in `connects`, `teleport_to` and `jumps_to` are the `name` of another entity.
- **Entity fields** give what most entities of a class share once, under `common`. An entity lists only what differs; `null` means the field is not set there. `links` is what it sets off in other entities.
- **Parts.** When Valve builds a map, most parts are merged by material and lose the name of their model. So `models` only has the few that stay on their own, and `materials` counts the merged pieces. An object with two materials counts as two pieces. Where they stand is Valve's artwork and stays out.
- **Walking mesh.** `nav_areas.json` has the areas by ID: `corners` are numbers in `nav_corners.json`, `edges` lists for each side the areas it leads to. `hull` is the size of the walker, described in `nav_settings.json`. What the `flow_map` numbers in `nav_graph.json` mean is not known.

Entities the game creates during a match are not on the maps.
