# Sounds

| File | Content |
| --- | --- |
| `soundevents.json` | Sound events: the files they pick from, volume, pitch |
| `lengths.json`, `loops.json`, `loudness.json`, `formats.json` | Facts about every sound file, by folder |
| `conversations.json` | Who says which line when |
| `music.json` | Music cues |
| `soundscapes.json` | Background sound by place |
| `mix_groups.json`, `mixers.json`, `mix_layers.json` | The mixer: groups, volume per group, layers that change it for a while |
| `event_groups.json` | Rules for groups of events, such as how many may play at once |
| `graphs.json`, `stacks.json`, `room_effects.json` | Mixer graphs, sound stacks, room effects |

Example from `soundevents.json`:

```json
"Abrams.Charge.HitEnemy": {
  "source": "hero/abrams",
  "base": "Base.Ability.Hit",
  "volume": -2,
  "volume_offset_attacker_db": 6,
  "pitch_rand_min": -0.05,
  "pitch_rand_max": 0.05,
  "files": [
    "sounds/abilities/abrams/a2_charge/abrams_charge_hero_impact_01.vsnd",
    "sounds/abilities/abrams/a2_charge/abrams_charge_hero_impact_02.vsnd",
    "sounds/abilities/abrams/a2_charge/abrams_charge_hero_impact_03.vsnd"
  ]
}
```

- **Events.** One without `files` takes them from its `base`. About 1,400 listed files do not exist in the game. Which events play a file is in [`links/sound_events_of.json`](../links/README.md).
- **Length** is in seconds. `loops.json` has start and end of the part that repeats. 47 sound files only trigger or mix others and have no length of their own.
- **Loudness** gives the average and the peak of the curve the game keeps for a sound.
- **Conversations** give the times Valve planned in the scene. The sound file itself can be a little longer or shorter, see `lengths.json`. The words are Valve's writing and stay out.
- File names stand without their extension under their folder.
