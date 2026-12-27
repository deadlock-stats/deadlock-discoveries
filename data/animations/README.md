# Animations

| File | Content |
| --- | --- |
| `clips.json` | Length, frames, speed and events of every clip, by folder |
| `tagged_sounds.json` | Which sound event a clip's tag stands for, per hero or unit |
| `skeletons.json` | Bones with parent and rest pose |
| `bone_masks.json` | How strongly each bone follows when only part of the body plays an animation |
| `graphs.json` | Animation graphs in short: parameters, states, transitions, number of nodes by kind |
| `graph_variations.json` | Versions of a graph for one hero or weapon, with the clips they use |

Example from `clips.json`:

```json
"models/abilities/rabbit/clips": {
  "run": { "seconds": 0.633, "frames": 20 },
  "spawn": {
    "seconds": 1.6,
    "frames": 49,
    "events": [{ "type": "Transition", "at": 0.933, "for": 0.667, "rule": "AllowTransition" }]
  }
}
```

- **Events** have `at` and `for` in seconds. The game stores a share of the clip, converted here.
- **Speed** is how fast the clip itself carries the character along, on average, in units per second. `turn` is the same in degrees per second. Clips without them play on the spot. How fast a hero really runs is in [heroes](../heroes/README.md).
- **Bone masks** give each bone's weight from 0 to 1. Bones with 0 are left out.
- File names stand without their extension under their folder.
