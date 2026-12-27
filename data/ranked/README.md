# Ranked

| File | Content |
| --- | --- |
| `seasons.json` | Ranked seasons that have started: dates, party sizes, points, entry rules |
| `ranks.json` | Ranks by number: name, older name, material of the badge |

Example from `seasons.json`:

```json
"season_2": {
  "name": "Beta Season 2",
  "intervals": [{ "from": "2026-11-05", "to": "2027-03-11" }],
  "party_sizes": [1, 2],
  "m_unMinWins": 60,
  "m_unCalibrationMatches": 8,
  "m_unBaseWinLossPointGrant": 350
}
```

The list with today's names came with client 6652 in July 2026. The files still hold the older one, as `old_name`. All languages: [names](../names/README.md).
