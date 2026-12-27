# deadlock-discoveries

A reference of Deadlock's internal data: heroes, weapons, abilities, items, economy, NPCs, camps, game modes, bots, ranked seasons, pings, sounds, animations, maps, skeletons, surfaces, events, default controls, console variables and asset paths. The lists are generated from the installed game, not collected by hand.

Deadlock is still in development, so everything here can change with the next update. `data/meta.json` says which client version the data is from.

> **Unofficial and non-commercial.** This project is not affiliated with or endorsed by Valve. Deadlock, its names and its data belong to Valve Corporation. It is a reference for people who make mods and tools, not for cheats. If Valve wants something removed, write to [contact@deadlockstats.app](mailto:contact@deadlockstats.app) or open an issue, and it will be taken down.

## Refresh

Needs Windows, Node 22 or newer, Git and an installed, updated Deadlock.

```powershell
npm run refresh
```

The first run downloads [Source 2 Viewer](https://github.com/ValveResourceFormat/ValveResourceFormat) CLI 21.2 (65 MB, checksum verified) into `tools/bin/`. The first run also gets the old versions of the game's files for the history (80 MB) into `cache/`. A refresh takes one to two minutes and does nothing when the data is already current.

| Command | Does |
| --- | --- |
| `npm run refresh` | Rebuilds `data/` when the game has a new version |
| `npm run refresh -- --force` | Rebuilds anyway |
| `npm run refresh -- --offline` | Leaves out what comes from GitHub: console variables, history and the files next to the archives |
| `npm run check` | Says whether `data/` is current, exit code 1 when not |
| `npm run schedule` | Sets up a Windows task that refreshes by itself, see below |
| `npm run unschedule` | Removes that task |
| `npm test` | Tests the parsers |

`DEADLOCK_DIR` points to the game folder when it is not found by itself. `S2V_CLI` uses your own Source 2 Viewer CLI, which is also the way to run this on Linux.

When a file format changes and a table comes out far too small, the refresh stops and leaves `data/` as it was. After a successful one, `changes/<version>.md` lists what was added, removed and changed.

### Automatic refresh

`npm run schedule` sets up the Windows task `deadlock-discoveries refresh`. While you are signed in, it looks for a new game version every 3 hours, waits while Steam is still updating, and rebuilds `data/`. It never commits or pushes. A Windows notification tells you about new data, and once about each failure; `refresh.log` has the details. When the console data on GitHub is behind the game, a later run adds it. Moving this folder or Node needs a new `npm run schedule`.

## Layout

```
data/       generated, never edit by hand
  meta.json           client version and entry counts
  heroes/             IDs, names, model, bound abilities, tags, starting stats, growth per boon, scaling; Valve's default builds
  abilities/          IDs, type, heroes using it, targeting, projectiles, melee, effects, property values, scaling, upgrades
  items/              IDs, tier, slot, components, property values, scaling, upgrades; shop groups; Valve's pick and win rates
  weapons/            damage, fire rate, magazine, reload, falloff, spread and recoil of every weapon
  economy/            souls per level, shop prices and bonuses, rewards, pickups and where they come from
  modes/              Street Brawl rounds, rules of Urn, Rift and Christmas broker, corruption penalties
  history/            which value changed in which update since August 2024: heroes, items, abilities, NPCs, sound events,
                      settings, default builds, console, entity classes; which file came, changed or went; download sizes
  links/              which file uses which, and the other way round; all files of each hero;
                      the events that play a sound; files nothing refers to
  files/              files next to the archives: sizes, videos, fonts; what each language brings its own pictures for
  names/              names of heroes, items and abilities in every language that has them
  hashes/             class ID -> class name; old names of renamed classes
  npcs/               troopers, bosses, neutrals: health, speed, ranges, modifiers, weapons; neutral camps; sizes for pathfinding
  bots/               settings of the four bot difficulties
  ranked/             ranked seasons and their rules
  stats/              accolades and tracked match statistics
  pings/              ping wheel messages, and what the ping menu offers per target
  modifiers/          class names of shared modifiers
  tables/             the game's own tables of all of the above with every field, for released entries;
                      the tags Valve's editor sorts files by
  speech/             when heroes, troopers and announcers speak: conditions, sounds, delays, priorities
  sounds/             sound events and the files they play; length, loudness and loop of every sound file; music cues;
                      mixer groups, mixes and layers; soundscapes; who says which line when in conversations;
                      formats, mixer graphs, sound stacks and room effects
  effects/            particle effects in short: lifetime, size, colour, amount, parts, textures;
                      image effects, light styles, marks in the snow
  animations/         length, frames and events of every clip; which sound event a clip's tag stands for;
                      skeletons and how strongly each bone follows a mask; animation graphs in short: parameters,
                      states, transitions
  images/             width, height, format and average colour of every image; sheets with several pictures
  physics/            surfaces, collision rules, breakables, explosions, decals
  events/             game events and their fields; seasonal events and their crates
  maps/               entity counts, position and size of gameplay entities: the match map (dl_midtown),
                      the hideout, the hero testing map and the tutorial; districts and lanes;
                      every field of every entity, lights included; the mesh NPCs and bots walk on;
                      map scripts; the small scenes behind the hero pages
  settings/           default keys, graphics presets, server regions, settings of the match types,
                      hardware levels, settings marked as new, controller layouts and actions
  models/             size, triangles, skins, hitboxes, attachment points, joints, cloth and face controls of every model;
                      bones of the hero models;
                      materials with their shader, textures and values; building blocks of the map
  interface/          what each screen is made of, colours and animations of the style sheets, icon sizes
  engine/             the engine's own settings, tables, events, sound graphs, shaders and file list;
                      entity classes with inputs and outputs, log channels, interfaces; its own models, effects,
                      materials, images and sounds; functions for map scripts; fields the server sends;
                      files loaded at the start; hotkeys of Valve's tools
  console/            console variables and commands
  assets/             every file path in the main archive, by type
  coverage/           for every file type and table field of the game: where it is here, or why it is not
notes/      written by hand: what the data means, how it was checked
changes/    one report per refresh
tools/      refresh script and parsers
raw/        decompiled game files, ignored by git
cache/      old versions of the game's files, ignored by git
```

JSON files hold one entry per line, so a git diff shows single entries.

## Where the data comes from

| Data | Source |
| --- | --- |
| Heroes, weapons, abilities, items, economy, NPCs, modifiers, bots, ranked, pings, accolades | `pak01_dir.vpk`, `scripts/**/*.vdata_c` |
| Tracked statistics | `pak01_dir.vpk`, `stats/*.vdata_c` |
| Default builds | `pak01_dir.vpk`, `cfg/valve_builds.kv3` |
| Names | `resource/localization/*/*.txt` |
| Sounds, animations | `pak01_dir.vpk`, `soundevents/*.vsndevts_c`, `.vsnd_c`, `.vnmclip_c` |
| Images | the head of every `.vtex_c` |
| Links | the list of references in every compiled file, plus file names in tables, interface and map entities |
| Conversations | `pak01_dir.vpk`, `scenes/conversations/*.vcd_c` |
| Surfaces, collision, breakables, mixer, light | `pak01_dir.vpk`, `surfaceproperties/`, `scripts/` |
| Settings | `pak01_dir.vpk`, `cfg/`, `scripts/regions.txt`; match types from the game's own `cfg/citadel_*.cfg` |
| Events | `pak01_dir.vpk`, `resource/game.gameevents` |
| Maps | `maps/*.vpk` of the four maps: all entity lumps, the shapes of the triggers, `.nav` and `.navflowmap`; the entity lumps of the maps under `maps/ui` |
| Models, materials, particles, graphs, skeletons | `pak01_dir.vpk`, `.vmdl_c`, `.vmat_c`, `.vpcf_c`, `.vnmgraph_c`, `.vnmskel_c` |
| Speech rules | `pak01_dir.vpk`, `scripts/talker/*.vrr_c` |
| Interface | `pak01_dir.vpk`, `panorama/**`: `.vxml_c`, `.vcss_c`, `.vsvg_c` |
| Controller layouts | the game's own `cfg/*_mapping*.vdf` |
| Pictures in other languages | the file lists of `citadel_*/pak01_dir.vpk` |
| Engine | `core/pak01_dir.vpk`, the names in `shaders_*_dir.vpk` |
| History | the old versions of the tables, sound events, settings and lists that [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock) keeps |
| Videos, fonts, default keys, controller actions | the files next to the archives, only when they are the ones Steam delivers, by the manifest in GameTracking-Deadlock |
| Engine settings (`gameinfo.gi`) | [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock), because players and mod managers change the local file |
| Console variables and commands, entity classes, log channels, interfaces, script functions, network fields, files loaded at the start, hotkeys | [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock), because they live in the game's DLLs |

For class layouts (schemas), protobufs and full interface files, use GameTracking-Deadlock directly. For stats prepared for reading, use [deadlock-data](https://github.com/deadlock-wiki/deadlock-data) or [deadlock-api.com](https://deadlock-api.com). This repository does not copy them.

## Reading the values

- **Upgrades** are a list of tiers, each a list of changes. Without `type` the `bonus` is added to the base value. `EMultiplyBase` multiplies it, `EAddToScale` and `EMultiplyScale` change its scaling, for `scale_stat` only if that is given. `street_brawl_bonus` is the value for Street Brawl; that it replaces `bonus` is read from the field name, not checked in a match.
- **Scaling** says which stats change a property. `stats` holds the game's names:

  | Stat | In the game |
  | --- | --- |
  | `ETechPower` | Spirit Power |
  | `ETechRange` | Ability Range |
  | `ETechDuration` | Ability Duration |
  | `ETechCooldown`, `EItemCooldown` | cooldown of abilities, of items |
  | `ETechCooldownBetweenChargeUses` | Charge Cooldown |
  | `EMaxChargesIncrease` | extra charges |
  | `ELevelUpBoons` | boons |

  `scale` is the factor; without it the game's default of 1 applies. With several `stats`, `scale_stat` is the one the factor belongs to. `street_brawl_scale` is the factor for Street Brawl.

  `implied` means the game file names only the kind of function, and the stat comes from other entries that use it and do name one. For `healing_boon_scale` there is no such entry, so its `ELevelUpBoons` is read from the name. `base_weapon_damage` stays without a stat.

  Properties without scaling do not scale, or the game has it switched off.
- **Heroes** grow in two ways. `per_boon` is what every level from 2 to 36 adds, such as `BASE_HEALTH_FROM_LEVEL` and `TECH_POWER` (Spirit). `scaling` lists stats that grow with another stat, in the same form as above; only some heroes have it. The names are the game's, without `MODIFIER_VALUE_` and without entries that are 0.
- **Weapons** keep the game's field names. `m_flCycleTime` is the time between shots in seconds, `m_iBullets` the number of bullets per shot. Distances are in game units, 39.37 to a meter: a falloff start of 787 is 20 m. Most weapons have one mode, `primary`.
- **Levels** list the total souls needed. `boon` means the level gives the hero's `per_boon` stats.
- **Shop.** `bonus_for_souls_spent` is what a slot type gives in total at that many souls; the file does not name the stat. Tier 5 has the price 9999 and is not sold in the shop.
- **Rewards.** The kill shares are lists by number of players involved; that is read from the names and values, not checked in a match. NPC rewards are in `npcs/npc_units.json` as `m_flGoldReward`.
- **Crates** get their times from the map: `spawn_group` of the entity is the place in `crate_spawn_times`, counted from 0. This, too, is read from the data and not checked in a match.
- **Pickups** with `min` and `max` grow between the two `growth_minutes`. `permanent` effects stay for the match. All times are in seconds, except `growth_minutes`.
- **Camps** give `first_spawn` and `respawn` in seconds. The Midboss respawn time changes by `respawn_change` down to `respawn_min`; that it does so with every kill is read from the names, not checked in a match. `on_map` counts the camps on Midtown.
- **NPCs.** `versus` is what a trooper does against each kind of target, `m_flDamageResist` in percent. `modifiers` are the effects its entry contains, including those that only apply in certain situations.
- **Pick and win rates** in `items/popularity.json` are Valve's own, in percent, for early, mid and late game. They are a snapshot from `as_of`, not current numbers, and the file gives no sample size.
- **Bots** keep the game's setting names; the file does not explain them.
- **Street Brawl** lists hold one value per round. A list for tiers starts at tier 1 in `modes/corruption_penalties.json`; elsewhere the game's lists start at tier 0.
- **Default builds** keep Valve's order. A category without a `name` has none in the file. The comments in the builds are left out.
- **Map entities.** `size` is the box around a trigger, relative to `origin` before turning it by `angles`. `path` lists points relative to `origin`. Names in `connects`, `teleport_to` and `jumps_to` are the `name` of another entity.
- **Sounds** give seconds; `sounds/loops.json` has start and end of the part that repeats. File names stand without their extension under their folder, as they do for animations and images. A sound event without `files` takes them from its `base`. About 1,400 listed files do not exist in the game.
- **Conversations** give the times Valve planned in the scene. The sound file itself can be a little longer or shorter, see `sounds/lengths.json`.
- **Animation events** have `at` and `for` in seconds. The game stores a share of the clip, converted here.
- **Attachments** are points on a model where effects, weapons or the camera sit. `offset` and `rotation` (a quaternion) are relative to `bone`, or to the model when there is none.
- **Full tables** in `tables/` have the game's names and values unchanged. The prepared files next to them say the same in fewer words. `_base` and `_multibase` name the abstract entries an entry is built on; their values are already in it.
- **History.** `since` is the first client version with the entry; 5044 is where the records start. `fields` lists only what ever changed, as `[client, value]` from that version on. `null` means the field was not there. A field that comes for every entry at once is usually new in the game's code. Items of a list go by their name, such as `m_vecAbilityUpgrades.0.AbilityCooldown.m_strBonus`, or by their place, counted from 0. `(not released)` stands for a value that names something not in the game. `updates.json` has the same by version, with the number of changed fields. The date is the day the tracker saw the update.

  An entry with `until` was gone from that version on. The records of the console start at 6395, those of entity classes at 6723 and those of downloads at 6745. `files.json` lists the versions of each file: the first with it, then each with another content or in which it came back. `files_removed.json` has the first version with the file and the first without. In `updates.json`, files and sounds are only counted.
- **Links** go by file name. A map stands for all its parts. In `heroes.json`, `own` is what no other hero leads to and `shared` the rest; it starts from the hero's and its abilities' entries, so voice lines and sounds of animations are not in it. `unreferenced.json` lists files that no other file and no name in the game's libraries leads to. Many are leftovers, but the game can also put a name together while running.
- **Images** have `mips`, the number of smaller copies, and `color`, the average as red, green, blue and alpha from 0 to 1. For anything but colour images it is the average of whatever the channels hold.
- **Sheets** are images that hold several pictures for an effect. Each sequence has its number of `pictures` and its `time`, counted in the effect's own units. `picture_times` is there when the pictures do not all show equally long.
- **Bone masks** give each bone's weight from 0 to 1. Bones with 0 are left out.
- **Joints** in `ragdoll` give in degrees how far `bone` can `swing` and `twist` against `parent`. Without a value, that direction is free.
- **Cloth** has the bones that swing on their own under `moving`, and those they hang on under `fixed`.
- **Morphs** are the controls of a face or another soft part, as `[lowest, highest]`.
- **Script functions.** An `input` is called on a thing, an `output` is what it reports, a `node` is a building block of a script. `takes` and `gives` list the values with their type and preset.
- **Loudness** gives the average and the peak of the curve the game keeps for a sound.
- **Triangles** and `vertices` are listed per level of detail, nearest first. `lod_distances` has where each begins.
- **Speech rules** are nested: a rule under `then` needs the conditions of all rules above it. `when` names conditions from `speech/conditions.json`, `says` lists sound events, one of which is played. `delay`, `respeak_delay` and `cooldown` are in seconds; those with `rule_` in front belong to the rule, the others to the line.
- **Entity fields** give what most entities of a class share once, under `common`. An entity lists only what differs; `null` means the field is not set there.
- **Walking mesh.** `nav_areas.json` has the areas by ID: `corners` are numbers in `nav_corners.json`, `edges` lists for each side the areas it leads to. `hull` is the size of the walker, described in `nav_settings.json`. `nav_graph.json` is the coarse graph for long routes. What its `flow_map` numbers mean is not known.
- **Particle effects.** `sets` is what each particle starts with: a number, a random range `[min, max]`, or the name of what drives it. `parts` are the building blocks without their settings.
- **Models.** `size` is the box around all visible meshes, `solid` the box around the collision shape. Both are in game units.
- **Hitboxes** come in sets; `default` is the hero's body. `min` and `max` are relative to `bone`: the corners of a `box`, or the two ends of a `capsule` with its `radius`. `group` is the body part from the game's `HitGroup_t`.

## Released content only

`data/` leaves out heroes, abilities and items that are not released. The refresh decides this by itself:

- **Heroes** count once Valve sets their state to `EHeroDevState_Release` in the game files. A hero without that state is left out, so a new one appears here with the first refresh after its release.
- **Abilities** count when a released hero, a released item or an NPC uses them. Something any player can carry, such as the Urn, counts when it has an English name.
- **Items** count when they are switched on and have an English name.
- **Weapons** follow their ability.
- **Coming modes** are named in `tools/lib/release.mjs` (`COMING_MODES`), the only list here to keep by hand: the files do not say when a mode is released.
- **Camps** count when the match map has them, **ranked seasons** once they have started.
- **Pickups** count when the map places them, a crate or spawner on it gives them, or the loot by match time lists them. Event pickups stay out this way.
- **Sounds, animations, images, file paths, NPCs, modifiers, map entities and console entries** are left out when they carry the name of something above that is not released. Hero folders with an unknown name are left out as well, unless a released hero takes its effects from there: then it is an older codename of that hero. The same goes for heroes dropped so early that only a search word in the texts and an unused folder are left.
- **History** of the game's tables only has entries that are released today. Items and abilities taken out of the game are missing, because the old files do not say whether they ever were in it. Console entries, entity classes, game events, settings and files that are gone are listed, unless they carry a hidden name. A removed file is also left out when nothing is left in its folder. Heroes that only old voice lines still name, as in `killed_by_…`, count as hidden here.

Bots, statistics and pings are listed in full.

This goes by names. An unannounced mode or item that only shows up in a sound or file name without a telling codename can still slip through. The other way round, a few harmless entries go missing because they share a word with a hidden hero. `raw/` and `cache/` on your own computer are not filtered.

## Known gaps

- Pickups that only the game code creates, such as dropped souls, are not listed.
- `coverage/` lists what stays out by file type and table field, for the archives, the maps and the files next to them. The refresh reports a file type nobody has looked at yet.
- Entities the game creates during a match are not on the maps.
- The baked files of a map are not read: light, visibility, acoustics and the space for flying NPCs (`.navspace`).
- The formulas behind the scaling functions are in the game code. The data has the stat and the factor, not the calculation.
- Conversations have speaker, time and sound, not the words. The spoken text is Valve's writing and stays out, like descriptions and lore.
- Particles, animation graphs, models and interface files are kept in short. Their full contents are artwork and code.
- Crosshair defaults (`citadel_hero_settings.lst`) are left out: mod managers change the local file, and there is no original to compare with.
- 47 sound files only trigger or mix others and have no length of their own.
- Rules without a value in the files, such as how fast the Urn is delivered, are in the game code.
- Entries without a `name` have no English text in the game files.
- Abstract base entries (`_not_pickable`) are left out.

## Rules

- Read files only. Nothing here reads the game's memory, attaches to its process, changes its files or automates it. Tools that dump the running game stay out.
- Nothing that helps cheating: no memory offsets, no signatures.
- `raw/` holds the files as they come out of the game, decompiled. They are Valve's work and are never published. The same goes for images, sounds and models.
- A finding in `notes/` says how it was checked and on which client version.

## License

The code in `tools/` and `tests/` is under the [GPL-3.0](LICENSE).

The license does not cover `data/`. It comes from Deadlock, belongs to Valve and is under no license here: this repository grants no rights to it and cannot do so.

The [Steam Subscriber Agreement](https://store.steampowered.com/subscriber_agreement/) (section 2.G) forbids copying, publishing and decompiling game content without Valve's written consent, except where the agreement itself or applicable law allows it. Whether your use is allowed depends on where you live and what you do with the data. Check that yourself before you reuse it.
