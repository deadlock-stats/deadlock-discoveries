# Stats

| File | Content |
| --- | --- |
| `accolades.json` | Accolades with the statistic behind them |
| `tracked_stats.json` | Statistics the game counts, per match and player |

Example from `accolades.json`:

```json
"assists": { "id": 2, "name": "Accomplished Accomplice", "stat": "assists" }
```

`stat` is the name of an entry in `tracked_stats.json`, after `player/`. `expression` is how the game computes a statistic from others.
