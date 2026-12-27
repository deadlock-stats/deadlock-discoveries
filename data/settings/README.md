# Settings

| File | Content |
| --- | --- |
| `key_bindings.json` | Actions of the settings menu with command and default key |
| `default_keys.json` | Default keys as the game's key files have them |
| `video_presets.json` | Graphics presets |
| `hardware_levels.json` | Which hardware gets which level of settings |
| `match_configs.json` | Console settings of each match type |
| `server_regions.json` | Server regions with place |
| `controllers.json` | Controller layouts |
| `steam_input.json` | Controller actions for Steam Input |
| `new_in_menu.json` | Settings the menu marks as new |

Example from `key_bindings.json`:

```json
"Cancellable/CancelAbility": {
  "label": "Cancel ability",
  "command": "+in_cancel_ability",
  "key": "SPACE"
}
```

Older values are in [`history/settings.json`](../history/README.md).
