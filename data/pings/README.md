# Pings

| File | Content |
| --- | --- |
| `wheel.json` | Messages of the ping wheel |
| `targets.json` | What the ping menu offers per target: by default and in each direction |

Example from `targets.json`:

```json
"base_guardian_enemy": {
  "matches": ["CLASS_BOSS_BARRACKS"],
  "default": "CITADEL_PING_PUSH_BASE_GUARDIAN",
  "north": "CITADEL_PING_PUSH_BASE_GUARDIAN",
  "east": "CITADEL_PING_LANE_NEEDS_HELP",
  "south": "CITADEL_PING_DEFEND_LANE",
  "west": "CITADEL_PING_HEADING_TO_LANE"
}
```

The messages in `targets.json` are the `concept` of an entry in `wheel.json`. `on_wheel` marks those a player can put on the wheel.
