# Weapons

| File | Content |
| --- | --- |
| `weapons.json` | Damage, fire rate, magazine, reload, falloff, spread and recoil of every weapon |

Example from `weapons.json`:

```json
"citadel_weapon_haze_set": {
  "name": "Censure & Penance",
  "heroes": ["hero_haze"],
  "primary": {
    "m_flBulletDamage": 5.26,
    "m_flCycleTime": 0.105,
    "m_iBullets": 1,
    "m_iClipSize": 25,
    "m_reloadDuration": 2.35,
    "m_flDamageFalloffStartRange": 787,
    "m_flDamageFalloffEndRange": 1811
  }
}
```

- Most weapons have one mode, `primary`. The field names are the game's.
- `m_flCycleTime` is the time between shots in seconds, `m_iBullets` the number of bullets per shot.
- Distances are in game units, 39.37 to a meter: a falloff start of 787 is 20 m.
- What a hero gains per boon is in [`heroes/heroes.json`](../heroes/README.md).
