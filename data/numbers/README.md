# Numbers

Which name a number stands for: the game stores and sends numbers where its code has names. From the class descriptions and message files in [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock).

| File | Content |
| --- | --- |
| `game.json` | Lists of the game: modes, ability slots, damage flags, modifier states, stats |
| `engine.json` | Lists of the engine: input, physics, particles, animation, sound |
| `messages.json` | Lists in the network messages, with the number of each message |

Example from `game.json`:

```json
"ECitadelGameMode": {
  "k_ECitadelGameMode_Invalid": 0,
  "k_ECitadelGameMode_Normal": 1,
  "k_ECitadelGameMode_1v1Test": 2,
  "k_ECitadelGameMode_Sandbox": 3,
  "k_ECitadelGameMode_StreetBrawl": 4
}
```

- Two names can share a number. In lists of flags, each name is one bit, and values are added up.
- A number too large for JSON readers stands as text.
- `Message.List` is a list that belongs to one message.
- Numbers can move with an update when Valve adds a name in the middle.
- Names of content that is not released are missing, so a list can have gaps.
