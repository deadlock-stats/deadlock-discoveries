# Effects

| File | Content |
| --- | --- |
| `particles.json` | Every particle effect in short: lifetime, size, colour, amount, parts, textures |
| `snapshots.json` | Fixed point sets effects start from: number of points and what each point has |
| `post_processing.json` | Image effects such as tone mapping, per file |
| `light_styles.json` | Flicker patterns of lights |
| `snow_carvers.json` | Which effects leave marks in the snow |

Example from `particles.json`:

```json
"materials/dev/steam_test.vpcf": {
  "max_particles": 255,
  "sets": { "rotation": [0, 360], "lifetime": [6.79, 8.75] },
  "emits": [{ "rate": 10 }],
  "parts": ["BasicMovement", "ContinuousEmitter", "CreateWithinSphereTransform"],
  "textures": ["materials/particle/smoke1/smoke1.vtex"]
}
```

`sets` is what each particle starts with: a number, a random range `[min, max]`, or the name of what drives it. `parts` are the building blocks without their settings.
