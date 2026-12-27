# Files next to the archives

| File | Content |
| --- | --- |
| `loose.json` | Path -> size in bytes |
| `videos.json` | Width, height, length and codec |
| `fonts.json` | Family, style, weight, number of characters |
| `language_packs.json` | Which files each language brings its own version of |

Example from `videos.json`:

```json
"citadel/panorama/videos/getting_started_combat_aim.webm": { "width": 1920, "height": 1080, "seconds": 5.467, "codec": "VP9" }
```

Only files Steam delivers are listed, by the manifest in [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock). Mods and personal files are not.
