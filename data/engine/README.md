# Engine

The Source 2 engine underneath the game: `core/pak01_dir.vpk`, and lists [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock) reads out of the game's libraries.

| File | Content |
| --- | --- |
| `game_settings.json`, `core_settings.json` | `gameinfo.gi` of the game and of the engine, by section |
| `entity_classes_server.json`, `entity_classes_client.json` | Classes a map can hold: fields, inputs, outputs |
| `script_functions.json` | Functions for map scripts, by library and owner |
| `network_fields.json` | Fields the server sends about each class |
| `loaded_at_start.json` | Files loaded at the start, by library |
| `interfaces.json` | Interfaces each library offers |
| `log_channels.json` | Log channels with level and colour |
| `tool_hotkeys.json` | Hotkeys of Valve's tools |
| `game_events.json` | The engine's own game events and their fields |
| `tables.json`, `manifests.json`, `surfaces.json`, `sound_graphs.json` | The engine's own tables, load lists, surfaces and sound graphs |
| `models.json`, `materials.json`, `effects.json`, `images.json`, `sounds.json` | The engine's own assets, in the same form as in [models](../models/README.md), [effects](../effects/README.md), [images](../images/README.md) and [sounds](../sounds/README.md) |
| `shaders.json` | Shader names and the parts each has, by archive and graphics interface |
| `shader_settings.json` | What a material can set per shader: switches, rules between them, settings with preset and limits |
| `files.json` | File paths of the engine's archive, by type |

Example from `script_functions.json`:

```json
"server": {
  "CAI_BaseNPC_API": { "Break": { "kind": "input", "name": "Break", "takes": { "_Target": "ehandle base_npc" } } }
}
```

In script functions, an `input` is called on a thing, an `output` is what it reports, a `node` is a building block of a script. `takes` and `gives` list the values with their type and preset.

Example from `shader_settings.json`:

```json
"environment_blend": {
  "features": { "F_LAYER_COUNT": { "label": "Blend", "min": 0, "max": 1, "options": ["2 Layers", "3 Layers"] } },
  "rules": [{ "rule": "requires", "of": ["F_LAYER3_BIPLANAR", "F_LAYER_COUNT=1"], "says": "Layer3 must be enabled." }],
  "settings": { "g_vWorldOverlayStrengths1": { "group": "Layer 1 / World Overlay", "type": "numbers", "default": [1, 0], "min": [0, 0], "max": [1, 1] } }
}
```

- `features` are switches of a material. With `options`, the value is the place in that list, counted from 0.
- In `rules`, `requires` means the first switch needs the others. `allow_num` means no more than `allowed` of them can be on together.
- A setting without `min` and `max` has no limit. For a texture, `default` is the plain colour used without one, and `file_ending` is how the file's name ends.
- Values only the engine fills in are left out, and so is the code of the shaders. [models](../models/README.md) has the values each material uses.
