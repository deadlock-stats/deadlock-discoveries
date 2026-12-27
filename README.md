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

Each folder in [`data/`](data/README.md) has a README that says what its files hold and how to read the values.

| Folder | Content |
| --- | --- |
| [`heroes`](data/heroes/README.md) | IDs, abilities, starting stats, growth per boon, scaling; Valve's default builds |
| [`abilities`](data/abilities/README.md) | Type, targeting, values, scaling, upgrades |
| [`items`](data/items/README.md) | Tier, slot, components, values, upgrades; Valve's pick and win rates |
| [`weapons`](data/weapons/README.md) | Damage, fire rate, magazine, reload, falloff, spread and recoil |
| [`economy`](data/economy/README.md) | Souls per level, shop prices and bonuses, rewards, pickups |
| [`modes`](data/modes/README.md) | Rules of Street Brawl, Urn, Rift and Christmas broker; corruption penalties |
| [`npcs`](data/npcs/README.md) | Troopers, bosses, neutrals and their camps |
| [`bots`](data/bots/README.md) | The four bot difficulties |
| [`ranked`](data/ranked/README.md) | Ranks; ranked seasons and their rules |
| [`stats`](data/stats/README.md) | Accolades and tracked match statistics |
| [`pings`](data/pings/README.md) | Ping wheel, and what the ping menu offers per target |
| [`modifiers`](data/modifiers/README.md) | Shared modifiers |
| [`names`](data/names/README.md) | Heroes, items, abilities, ranks, stats, units, pings and places in every language that has them |
| [`numbers`](data/numbers/README.md) | Which name a number stands for, in the game, the engine and the network messages |
| [`hashes`](data/hashes/README.md) | Class ID to class name; old names of renamed classes |
| [`history`](data/history/README.md) | Which value and which file changed in which update since August 2024 |
| [`tables`](data/tables/README.md) | The game's own tables with every field |
| [`maps`](data/maps/README.md) | Entities, lanes, districts, the mesh NPCs walk on, map scripts, how often each part is used |
| [`models`](data/models/README.md) | Size, bones, hitboxes, attachment points, joints; materials |
| [`animations`](data/animations/README.md) | Clips and their events, skeletons, animation graphs |
| [`effects`](data/effects/README.md) | Particle effects, image effects, light styles |
| [`images`](data/images/README.md) | Size, format and average colour; sheets with several pictures |
| [`sounds`](data/sounds/README.md) | Sound events, lengths, loudness, mixer, conversations |
| [`speech`](data/speech/README.md) | When heroes, troopers and announcers speak |
| [`physics`](data/physics/README.md) | Surfaces, collision rules, breakables, explosions, decals |
| [`events`](data/events/README.md) | Game events; seasonal events and their crates |
| [`interface`](data/interface/README.md) | What each screen is made of, colours, icon sizes |
| [`settings`](data/settings/README.md) | Default keys, graphics presets, server regions, match types, controllers |
| [`console`](data/console/README.md) | Console variables and commands |
| [`engine`](data/engine/README.md) | The engine's own settings, classes, script functions and assets; settings of each shader |
| [`links`](data/links/README.md) | Which file uses which; all files of each hero |
| [`files`](data/files/README.md) | Files next to the archives: sizes, videos, fonts, language packs |
| [`assets`](data/assets/README.md) | Every file path in the main archive, by type |
| [`coverage`](data/coverage/README.md) | Where each file type and table field of the game is here, or why it is not |

Next to `data/`:

| Folder | Content |
| --- | --- |
| `notes/` | Written by hand: what the data means, how it was checked |
| `changes/` | One report per refresh |
| `tools/` | Refresh script and parsers |
| `raw/`, `cache/` | Decompiled and old files of the game, ignored by git |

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
| Maps | `maps/*.vpk` of the four maps: all entity lumps, the shapes of the triggers, `.vwnod_c`, `.nav` and `.navflowmap`; the entity lumps of the maps under `maps/ui` |
| Models, materials, particles, graphs, skeletons | `pak01_dir.vpk`, `.vmdl_c`, `.vmat_c`, `.vpcf_c`, `.vnmgraph_c`, `.vnmskel_c` |
| Speech rules | `pak01_dir.vpk`, `scripts/talker/*.vrr_c` |
| Interface | `pak01_dir.vpk`, `panorama/**`: `.vxml_c`, `.vcss_c`, `.vsvg_c` |
| Controller layouts | the game's own `cfg/*_mapping*.vdf` |
| Pictures in other languages | the file lists of `citadel_*/pak01_dir.vpk` |
| Engine | `core/pak01_dir.vpk`, the names and settings in `shaders_*_dir.vpk` |
| Numbers | the class descriptions and message files in [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock) |
| History | the old versions of the tables, names, sound events, settings and lists that [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock) keeps |
| Videos, fonts, default keys, controller actions | the files next to the archives, only when they are the ones Steam delivers, by the manifest in GameTracking-Deadlock |
| Engine settings (`gameinfo.gi`) | [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock), because players and mod managers change the local file |
| Console variables and commands, entity classes, log channels, interfaces, script functions, network fields, files loaded at the start, hotkeys | [GameTracking-Deadlock](https://github.com/SteamTracking/GameTracking-Deadlock), because they live in the game's DLLs |

For class layouts (schemas), protobufs and full interface files, use GameTracking-Deadlock directly; from the first two, only the named numbers are here. For stats prepared for reading, use [deadlock-data](https://github.com/deadlock-wiki/deadlock-data) or [deadlock-api.com](https://deadlock-api.com). This repository does not copy them.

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

The license does not cover the data in `data/`. It comes from Deadlock, belongs to Valve and is under no license here: this repository grants no rights to it and cannot do so.

The [Steam Subscriber Agreement](https://store.steampowered.com/subscriber_agreement/) (section 2.G) forbids copying, publishing and decompiling game content without Valve's written consent, except where the agreement itself or applicable law allows it. Whether your use is allowed depends on where you live and what you do with the data. Check that yourself before you reuse it.
