# Economy

| File | Content |
| --- | --- |
| `levels.json` | Souls needed per level and what it gives |
| `shop.json` | Price per tier, active item slots, bonus for souls spent per slot type |
| `rewards.json` | Souls for objectives, kill shares, Rejuvenator, crate times, pickups by match time |
| `pickups.json` | What each pickup gives |
| `pickup_sources.json` | Crates and spawners, and what they drop |

Example from `levels.json`:

```json
"3": { "souls": 500, "grants": { "EAbilityUnlocks": 1 }, "boon": true }
```

- **Levels** list the total souls needed. `boon` means the level gives the hero's `per_boon` stats, see [heroes](../heroes/README.md).
- **Shop.** `bonus_for_souls_spent` is what a slot type gives in total at that many souls; the file does not name the stat. Tier 5 has the price 9999 and is not sold in the shop.
- **Rewards.** The kill shares are lists by number of players involved; that is read from the names and values, not checked in a match. NPC rewards are in [`npcs/npc_units.json`](../npcs/README.md) as `m_flGoldReward`.
- **Crates** get their times from the map: `spawn_group` of the [map entity](../maps/README.md) is the place in `crate_spawn_times`, counted from 0. This, too, is read from the data and not checked in a match.
- **Pickups** with `min` and `max` grow between the two `growth_minutes`, which are match minutes. `permanent` effects stay for the match. `lies_for` is how long a pickup stays on the ground.
