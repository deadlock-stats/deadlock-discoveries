# Models

| File | Content |
| --- | --- |
| `details.json` | Every model: size, triangles, skins, hitboxes, attachment points, joints, cloth, face controls |
| `hero_bones.json` | Bones of the hero models |
| `hero_hitboxes.json` | Hitboxes of the hero models |
| `hero_attachments.json` | Points on the hero models where effects, weapons or the camera sit |
| `materials.json` | Every material: shader, textures, values |
| `smart_props.json` | Building blocks of the map: settings and the models they use |

Example from `hero_hitboxes.json`:

```json
"models/heroes_staging/haze/haze.vmdl": {
  "default": [
    {
      "name": "pelvis",
      "bone": "pelvis",
      "group": "generic",
      "shape": "capsule",
      "min": [1.150005, -0.000002, 4.144394],
      "max": [1.150009, -0.000002, -4.566376],
      "radius": 4.379848
    },
    {
      "name": "spine_1",
      "bone": "spine_1",
      "group": "generic",
      "shape": "capsule",
      "min": [0, 0, 0],
      "max": [2.300003, 0, -0.000004],
      "radius": 10.349999
    }
  ]
}
```

- **Size.** `size` is the box around all visible meshes, `solid` the box around the collision shape. Both are in game units.
- **Triangles** and `vertices` are listed per level of detail, nearest first. `lod_distances` has where each begins.
- **Hitboxes** come in sets; `default` is the hero's body. `min` and `max` are relative to `bone`: the corners of a `box`, or the two ends of a `capsule` with its `radius`. `group` is the body part from the game's `HitGroup_t`.
- **Attachments.** `offset` and `rotation` (a quaternion) are relative to `bone`, or to the model when there is none.
- **Joints** in `ragdoll` give in degrees how far `bone` can `swing` and `twist` against `parent`. Without a value, that direction is free.
- **Cloth** has the bones that swing on their own under `moving`, and those they hang on under `fixed`.
- **Morphs** are the controls of a face or another soft part, as `[lowest, highest]`.
