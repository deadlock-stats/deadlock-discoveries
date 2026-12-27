# Interface

| File | Content |
| --- | --- |
| `panels.json` | What each screen is made of: elements, IDs, text keys, values, images |
| `styles.json` | Colours, fonts, font sizes, definitions and named animations of each style sheet |
| `icons.json` | Width and height of every icon, by folder |

Example from `panels.json`:

```json
"panorama/layout/ability_hud_element_cast": {
  "elements": { "Citadel_AbilityHUDElement_Cast": 1, "Panel": 4 },
  "ids": ["cast", "center_circle", "left_progress", "right_progress"],
  "includes": ["panorama/styles/ability_hud_element_cast.vcss"]
}
```

`elements` counts each kind. `texts` are keys of the [names](../names/README.md), `values` the places the game fills in. The markup and the style rules themselves are Valve's code and stay out.
