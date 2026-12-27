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
| `files.json` | File paths of the engine's archive, by type |

Example from `script_functions.json`:

```json
"server": {
  "CAI_BaseNPC_API": { "Break": { "kind": "input", "name": "Break", "takes": { "_Target": "ehandle base_npc" } } }
}
```

In script functions, an `input` is called on a thing, an `output` is what it reports, a `node` is a building block of a script. `takes` and `gives` list the values with their type and preset.
