# Effects

| File | Content |
| --- | --- |
| `particles.json` | Every particle effect in short: lifetime, size, colour, amount, parts, control points, textures |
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

- `control_points` are the numbers of the points an effect names, through which the game hands it places, colours or strengths. A part that names no point uses 0, so 0 is only listed where a part names it.
- `attached` says on which attachment of a model a point hangs, such as `"10": "ability_apply"`. `preview` is the setup of Valve's effect editor. In a match the game's code can choose another place.
