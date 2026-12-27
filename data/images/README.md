# Images

| File | Content |
| --- | --- |
| `sizes.json` | Width and height of every image, by folder |
| `looks.json` | Format, number of smaller copies, average colour |
| `sheets.json` | Images that hold several pictures for an effect |

Example from `looks.json`:

```json
"dev": {
  "point_worldtext_fullbright_vmat_g_tselfillummask_2b2ebb3f": { "format": "ATI1N", "mips": 1, "color": [1, 0, 0, 0] }
}
```

- `mips` is the number of smaller copies, and `color` the average as red, green, blue and alpha from 0 to 1. For anything but colour images it is the average of whatever the channels hold.
- **Sheets.** Each sequence has its number of `pictures` and its `time`, counted in the effect's own units. `picture_times` is there when the pictures do not all show equally long.
- File names stand without their extension under their folder.
