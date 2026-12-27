# Console

| File | Content |
| --- | --- |
| `variables.json` | Console variables with default, flags and Valve's description |
| `commands.json` | Console commands with flags and Valve's description |

Example from `variables.json`:

```json
"_fov": {
  "default": "0",
  "flags": ["developmentonly", "clientdll", "defensive"],
  "description": "Automates fov command to server."
}
```

Older values are in [`history/console_variables.json`](../history/README.md). The console data comes from [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock); `console_client` in [`meta.json`](../meta.json) is its version.
