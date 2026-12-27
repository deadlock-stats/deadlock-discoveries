#!/usr/bin/env node
/**
 * Rebuilds data/ from the locally installed Deadlock.
 *
 *   node tools/refresh.mjs             refresh when the game has a new version
 *   node tools/refresh.mjs --force     refresh anyway
 *   node tools/refresh.mjs --check     only say whether data/ is current (exit code 1 when not)
 *   node tools/refresh.mjs --offline   skip console variables and commands (they come from GitHub)
 *   node tools/refresh.mjs --auto      for the scheduled task: also writes to refresh.log and shows a Windows notification
 *
 * Reads files only. It never starts, attaches to or changes the game.
 * Environment: DEADLOCK_DIR (game folder), S2V_CLI (own Source 2 Viewer CLI).
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync } from "node:fs";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { defaultBuilds } from "./lib/builds.mjs";
import { castDetails, corruptionPenalties, heroDetails, itemDetails, matchRules, seasonalEvents, streetBrawl } from "./lib/details.mjs";
import { fileCoverage, looseCoverage, mapCoverage, newTypes, tableCoverage } from "./lib/coverage.mjs";
import { namedLists, networkFields, scriptFunctions } from "./lib/metadata.mjs";
import { enumerations } from "./lib/enums.mjs";
import { shaderSettings } from "./lib/shaders.mjs";
import { engineSettings, entityClasses, iconSize, interfaces, logChannels, panelFacts, plainFile, styleFacts, tidy } from "./lib/engine.mjs";
import { levels, pickups, rewards, shop, weaponOf } from "./lib/economy.mjs";
import { byUpdate, changedFields, fileHistory, readHistory } from "./lib/history.mjs";
import { classId } from "./lib/hash.mjs";
import { parseConsole, parseEntities, parseGameEvents, parseKv3, parseModel, parseTokens } from "./lib/parse.mjs";
import {
  accolades,
  botDifficulty,
  camps,
  itemPopularity,
  npcDetails,
  npcWeapons,
  pingTargets,
  pingWheel,
  rankedSeasons,
  shopGroups,
  trackedStats,
} from "./lib/reference.mjs";
import { closure, filesOf, namedFiles, references, reversed, unreferenced } from "./lib/links.mjs";
import { toJson } from "./lib/layout.mjs";
import { fontDetails, original, steamFiles, videoDetails } from "./lib/loose.mjs";
import { archivePlaces, byFolder, clipDetails, collisionRules, conversation, eachFile, plainTable, readArt, renamedClasses, shares, soundMixer, soundFiles, soundLength, soundValues, surfaces, textures } from "./lib/media.mjs";
import { byRank, ranks, shortened, tokensBetween, tokensOf, translations } from "./lib/names.mjs";
import { keyBindings, matchConfig, parseVdf, serverRegions, videoPreset } from "./lib/settings.mjs";
import { navGraph, navMesh, navSettings } from "./lib/nav.mjs";
import { dataOf, speech } from "./lib/speech.mjs";
import { currentFiles } from "./lib/tracker.mjs";
import { complete, reachable, remembered, texts } from "./lib/tables.mjs";
import { districts, entityDetails, entityFields, entityLinks, lanes, placedParts, volumes } from "./lib/world.mjs";
import { releasedContent } from "./lib/release.mjs";
import { heroScaling, perBoon, scalingTable } from "./lib/scaling.mjs";

const run = promisify(execFile);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "data");
const RAW = join(ROOT, "raw");
const CACHE = join(ROOT, "cache");
const APP_ID = "1422450";
// The match map comes first: camps and pickups are taken from it.
const MAPS = ["dl_midtown", "dl_hideout", "hero_testing", "new_player_basics"];
// The file types that can name others. Sounds are read on their own, images never do.
const LINKING = "vmat_c,vmdl_c,vpcf_c,vnmclip_c,vnmgraph_c,vnmskel_c,vnmvar_c,vsnap_c,vsmart_c,vxml_c,vcss_c,vts_c,vsndevts_c,vdata_c,vpulse_c,vsurf_c,vmix_c,vsndstck_c,vpost_c,vrr_c,vcd_c,vrman_c,vdsp_c";
const HERO_MODELS = ["models/hero_bones", "models/hero_attachments", "models/hero_hitboxes"];
// What the facts about a model come from: its own data, meshes, collision, morphs.
const MODEL_BLOCKS = "DATA,MDAT,PHYS,MRPH";
// Steam's packages of the game: programs, client, content.
const DEPOTS = [1422451, 1422452, 1422456];
// The programs whose lists of files and hotkeys the tracker keeps.
const PROGRAMS = ["assetpreview", "client", "engine2", "materialsystem2", "meshsystem", "particles", "physicsbuilder", "resourcecompiler", "scenesystem", "server", "soundsystem", "toolframework2", "valve_avi", "vphysics2", "worldrenderer"];
const TOOLS = ["assetpreview", "helpsystem", "propertyeditor", "toolframework2"];
const TRACKER = "https://raw.githubusercontent.com/SteamTracking/GameTracking-Deadlock/master/";

// Pinned: a new release can change the text output the parsers read.
const S2V = {
  version: "21.2",
  sha256: "baf2c34a5d6a7b8424a9f67444823871bdf585f3a3be8d1bd1c2e92974da41ba",
};

// Fewer than this means a format changed, not that Valve deleted the content.
const MINIMUM = {
  "heroes/heroes": 30,
  "abilities/abilities": 200,
  "items/items": 150,
  "weapons/weapons": 40,
  "economy/levels": 30,
  "economy/shop": 3,
  "economy/rewards": 6,
  "economy/pickups": 20,
  "economy/pickup_sources": 3,
  "items/shop_groups": 20,
  "items/popularity": 30,
  "heroes/default_builds": 20,
  "modes/street_brawl": 20,
  "tables/heroes": 30,
  "tables/items": 150,
  "tables/abilities": 200,
  "tables/npc_units": 50,
  "tables/modifiers": 50,
  "tables/generic_data": 50,
  "tables/misc": 40,
  "tables/small_files": 15,
  "speech/rules": 40,
  "speech/conditions": 10,
  "sounds/formats": 500,
  "effects/particles": 5000,
  "effects/snapshots": 30,
  "models/details": 2000,
  "models/materials": 1000,
  "models/smart_props": 50,
  "animations/skeletons": 40,
  "animations/graphs": 300,
  "animations/graph_variations": 10,
  "maps/scripts": 3,
  "sounds/graphs": 10,
  "sounds/stacks": 10,
  "effects/post_processing": 5,
  "interface/panels": 100,
  "interface/styles": 100,
  "interface/icons": 20,
  "engine/tables": 5,
  "engine/files": 10,
  "engine/shaders": 50,
  "engine/shader_settings": 100,
  "settings/controllers": 5,
  "names/text_keys": 5,
  "maps/scenes": 50,
  "maps/dl_midtown/entity_fields": 40,
  "maps/dl_midtown/parts": 2,
  "maps/dl_midtown/nav_corners": 10000,
  "maps/dl_midtown/nav_areas": 10000,
  "maps/dl_midtown/nav_graph": 500,
  "modes/rules": 5,
  "modes/corruption_penalties": 5,
  "maps/districts": 10,
  "maps/lanes": 3,
  "settings/key_bindings": 60,
  "settings/server_regions": 20,
  "settings/video_presets": 4,
  "settings/match_configs": 5,
  "names/heroes": 30,
  "names/items": 150,
  "names/abilities": 150,
  "names/ranks": 12,
  "names/npc_units": 40,
  "names/pickups": 20,
  "names/districts": 10,
  "names/pings": 100,
  "names/key_bindings": 60,
  "names/accolades": 20,
  "names/hero_tags": 60,
  "names/properties": 300,
  "names/modifier_values": 50,
  "names/stats": 30,
  "names/units": 300,
  "ranked/ranks": 12,
  "sounds/lengths": 500,
  "sounds/loops": 20,
  "sounds/music": 1,
  "sounds/mix_groups": 30,
  "sounds/mixers": 1,
  "sounds/mix_layers": 10,
  "sounds/soundscapes": 5,
  "sounds/conversations": 500,
  "effects/light_styles": 5,
  "settings/hardware_levels": 20,
  "animations/clips": 100,
  "animations/tagged_sounds": 20,
  "images/sizes": 200,
  "images/looks": 200,
  "images/sheets": 20,
  "animations/bone_masks": 50,
  "engine/models": 30,
  "engine/effects": 30,
  "engine/materials": 300,
  "engine/images": 200,
  "engine/sounds": 40,
  "tables/asset_tags": 5,
  "files/language_packs": 5,
  "sounds/loudness": 500,
  "links/uses": 20000,
  "links/used_by": 20000,
  "links/heroes": 30,
  "physics/surfaces": 30,
  "physics/collision_rules": 8,
  "physics/breakables": 30,
  "physics/explosions": 5,
  "physics/decals": 10,
  "npcs/nav_hulls": 2,
  "npcs/npc_weapons": 30,
  "npcs/neutral_camps": 4,
  "bots/difficulty": 3,
  "ranked/seasons": 1,
  "stats/accolades": 20,
  "stats/tracked_stats": 30,
  "pings/wheel": 100,
  "pings/targets": 20,
  "npcs/npc_units": 30,
  "sounds/soundevents": 3000,
  "maps/dl_midtown/entities": 1000,
  "events/game_events": 50,
  "models/hero_bones": 30,
  "models/hero_attachments": 30,
  "models/hero_hitboxes": 30,
};
// These come from GitHub, so they are only checked when they are there.
const MINIMUM_ONLINE = {
  "engine/log_channels": 50,
  "engine/interfaces": 20,
  "engine/script_functions": 3,
  "engine/network_fields": 200,
  "engine/loaded_at_start": 5,
  "engine/tool_hotkeys": 3,
  "engine/entity_classes_server": 500,
  "engine/entity_classes_client": 200,
  "numbers/game": 300,
  "numbers/engine": 150,
  "numbers/messages": 15,
  "files/loose": 1000,
  "files/videos": 10,
  "files/fonts": 30,
  "names/engine_text_keys": 10,
  "history/heroes": 30,
  "history/abilities": 200,
  "history/items": 150,
  "history/names": 500,
  "history/updates": 300,
  "history/files": 1000,
  "history/files_removed": 200,
  "history/sounds": 30000,
  "history/settings": 1000,
  "history/small_tables": 500,
  "history/default_builds": 20,
  "history/console_variables": 3000,
  "history/console_commands": 800,
  "history/game_events": 50,
  "history/entity_classes": 500,
  "history/downloads": 2,
};
// The same for a field that would otherwise go missing without a trace.
const MINIMUM_WITH = [
  ["heroes/heroes", "per_boon", 30],
  ["heroes/heroes", "scaling", 5],
  ["abilities/abilities", "upgrades", 100],
  ["abilities/abilities", "scaling", 200],
  ["items/items", "upgrades", 100],
  ["items/items", "scaling", 100],
];

const LOG = join(ROOT, "refresh.log");

const flags = new Set(process.argv.slice(2));
function say(text) {
  console.log(text);
  if (flags.has("--auto")) appendFileSync(LOG, `${new Date().toLocaleString("sv")}  ${text}\n`);
}

/** The scheduled task has no window, so its results show up as a Windows notification. */
async function notify(title, text) {
  if (!flags.has("--auto")) return;
  const script = join(ROOT, "tools", "notify.ps1");
  await run("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Title", title, "-Text", text], { windowsHide: true }).catch(
    (error) => say(`Note: no notification (${error.message})`),
  );
}

/** The task tries again every few hours; the same failure is worth one notification. */
async function failedTheSameWay(message) {
  if (!existsSync(LOG)) return false;
  const results = (await readFile(LOG, "utf8")).split("\n").filter((line) => /  (Refresh failed:|Done in)/.test(line));
  return results.at(-1)?.endsWith(message) ?? false;
}

async function gameDir() {
  if (process.env.DEADLOCK_DIR) return process.env.DEADLOCK_DIR;
  const { stdout } = await run("reg", ["query", "HKCU\\Software\\Valve\\Steam", "/v", "SteamPath"]);
  const steam = /SteamPath\s+REG_SZ\s+(.+)/.exec(stdout)?.[1].trim();
  const folders = await readFile(join(steam, "steamapps", "libraryfolders.vdf"), "utf8");
  for (const [, path] of folders.matchAll(/"path"\s+"([^"]+)"/g)) {
    const library = path.replaceAll("\\\\", "\\");
    if (existsSync(join(library, "steamapps", `appmanifest_${APP_ID}.acf`))) {
      return join(library, "steamapps", "common", "Deadlock");
    }
  }
  throw new Error("Deadlock not found. Set DEADLOCK_DIR to its folder.");
}

/** False while Steam downloads or installs an update: the files are then a mix of two versions. */
async function installed(game) {
  const manifest = resolve(game, "..", "..", `appmanifest_${APP_ID}.acf`);
  return !existsSync(manifest) || /"StateFlags"\s+"4"/.test(await readFile(manifest, "utf8"));
}

const readVersion = (inf) => ({
  client: Number(/ClientVersion=(\d+)/.exec(inf)?.[1]),
  date: /VersionDate=(.+)/.exec(inf)?.[1].trim(),
});

async function viewer() {
  if (process.env.S2V_CLI) return process.env.S2V_CLI;
  if (process.platform !== "win32") throw new Error("Set S2V_CLI to your Source 2 Viewer CLI.");
  const dir = join(ROOT, "tools", "bin", S2V.version);
  const exe = join(dir, "Source2Viewer-CLI.exe");
  if (existsSync(exe)) return exe;
  say(`Downloading Source 2 Viewer CLI ${S2V.version} (65 MB)`);
  const url = `https://github.com/ValveResourceFormat/ValveResourceFormat/releases/download/${S2V.version}/cli-windows-x64.zip`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Source 2 Viewer download: HTTP ${response.status}`);
  const zip = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(zip).digest("hex") !== S2V.sha256) throw new Error("Source 2 Viewer: wrong checksum");
  await mkdir(dir, { recursive: true });
  const file = join(dir, "cli.zip");
  await writeFile(file, zip);
  await run(join(process.env.SystemRoot, "System32", "tar.exe"), ["-xf", file, "-C", dir]);
  await rm(file);
  return exe;
}

/** Same work for every item, at most `size` at a time. */
async function pool(list, size, work) {
  const queue = [...list.entries()];
  const results = [];
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let next; (next = queue.shift()); ) results[next[0]] = await work(next[1]);
    }),
  );
  return results;
}

/** The files of an archive, from `-l`. */
const pathsIn = (listing) => [...listing.matchAll(/^(.+?\.[a-z0-9_]+) CRC:/gm)].map(([, path]) => path);

/** Every file under a folder, with forward slashes. */
const filesIn = async (folder) => (await readdir(folder, { recursive: true })).map((file) => file.replaceAll("\\", "/")).sort();

const sorted = (object) => Object.fromEntries(Object.entries(object).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const defined = (object) => Object.fromEntries(Object.entries(object).filter(([, v]) => v !== undefined && v !== ""));
const definedEach = (table) => Object.fromEntries(Object.entries(table).map(([key, entry]) => [key, defined(entry)]));
const suffix = (value) => value?.replace(/^E[A-Za-z]+_/, "");

/** One list per upgrade tier. Without `type` the bonus is added to the base value. */
function upgrades(entry) {
  const tiers = (entry.m_vecAbilityUpgrades ?? []).map((tier) =>
    (tier.m_vecPropertyUpgrades ?? []).map((upgrade) =>
      defined({
        property: upgrade.m_strPropertyName,
        bonus: upgrade.m_strBonus,
        type: upgrade.m_eUpgradeType,
        scale_stat: upgrade.m_eScaleStatFilter,
        street_brawl_bonus: upgrade.m_strStreetBrawlBonus,
      }),
    ),
  );
  return tiers.some((tier) => tier.length) ? tiers : undefined;
}

/**
 * Every named entry of a data table: no header field, no abstract base. The game marks bases with
 * `_not_pickable`, but also one ability a hero really has, so keys in `always` stay in.
 */
const entries = (table, always = new Set()) =>
  Object.entries(table).filter(([key, v]) => v && typeof v === "object" && !Array.isArray(v) && (!v._not_pickable || always.has(key)));

async function build(game, cli, version) {
  const citadel = join(game, "game", "citadel");
  const pak = join(citadel, "pak01_dir.vpk");
  const s2v = (args) => run(cli, args, { maxBuffer: 256 * 1024 * 1024, windowsHide: true });

  await rm(RAW, { recursive: true, force: true });
  await mkdir(RAW, { recursive: true });
  const icons = {};
  const shaderFiles = { core: {}, citadel: {} };
  const mapPak = (map) => join(citadel, "maps", `${map}.vpk`);
  const corePak = join(game, "game", "core", "pak01_dir.vpk");
  const [listing, shapes] = await Promise.all([
    s2v(["-i", pak, "-l"]),
    Promise.all(MAPS.map((map) => s2v(["-i", mapPak(map), "-f", `maps/${map}/entities/`, "-e", "vmdl_c", "-b", "PHYS"]))),
    s2v(["-i", pak, "-e", "vdata_c,vsndevts_c,gameevents,kv3,lst,txt,vsurf_c,vcd_c", "-d", "-q", "-o", `${RAW}/pak`, "--threads", "4"]),
    ...MAPS.map((map) => s2v(["-i", mapPak(map), "-f", `maps/${map}/entities/`, "-e", "vents_c", "-d", "-q", "-o", `${RAW}/maps/`])),
    ...MAPS.map((map) => s2v(["-i", mapPak(map), "-e", "nav,navflowmap", "-q", "-o", `${RAW}/nav/`])),
  ]);
  const systemsRead = Promise.all([
    s2v(["-i", pak, "-e", "vpulse_c,vmix_c,vsndstck_c,vdsp_c,vpost_c,vxml_c,vcss_c,vrman_c", "-d", "-q", "-o", `${RAW}/systems`]),
    s2v(["-i", corePak, "-e", "vdata_c,gameevents,vmix_c,vsndstck_c,vdsp_c,vsurf_c", "-d", "-q", "-o", `${RAW}/core`]),
    s2v(["-i", corePak, "-l"]),
    pool(["core", "citadel"].flatMap((folder) => ["pc", "vulkan"].map((api) => [folder, api])), 4, async ([folder, api]) => [
      `${folder}/${api}`,
      (await s2v(["-i", join(game, "game", folder, `shaders_${api}_dir.vpk`), "-l"])).stdout,
    ]),
    eachFile(cli, ["-i", pak, "-e", "vsvg_c", "-b", "DATA"], (path, text) => (icons[path] = iconSize(text))),
    ...["core", "citadel"].map((folder) => eachFile(cli, ["-i", join(game, "game", folder, "shaders_pc_dir.vpk"), "-e", "vcs", "-b", "DATA"], (path, text) => (shaderFiles[folder][path] = text))),
  ]);
  systemsRead.catch(() => {});
  const sizes = Object.assign({}, ...shapes.map(({ stdout }) => volumes(stdout)));

  const table = async (path) => parseKv3(await readFile(join(RAW, "pak", `${path}.vdata`), "utf8"));
  const localization = join(citadel, "resource", "localization");
  const nameFiles = await readdir(localization, { recursive: true });
  const namesIn = async (language) => {
    const files = nameFiles.filter((file) => file.endsWith(`_${language}.txt`));
    files.sort(byRank);
    const found = {};
    for (const text of await Promise.all(files.map((file) => readFile(join(localization, file), "utf8")))) {
      for (const [key, value] of Object.entries(parseTokens(text))) found[key] ??= value;
    }
    return found;
  };
  const names = await namesIn("english");

  const [heroTable, abilityTable, npcTable, modifierTable, generic, miscTable] = await Promise.all(
    ["scripts/heroes", "scripts/abilities", "scripts/npc_units", "scripts/modifiers", "scripts/generic_data", "scripts/misc"].map(table),
  );
  const paths = pathsIn(listing.stdout);
  const heroEntries = entries(heroTable);
  const heroAbilities = new Set(heroEntries.flatMap(([, hero]) => Object.values(hero.m_mapBoundAbilities ?? {})));
  const abilityEntries = entries(abilityTable, heroAbilities);
  const release = releasedContent({
    heroes: heroEntries,
    abilities: abilityEntries,
    npcs: entries(npcTable),
    names,
    paths,
  });
  const archiveIn = (folder) => (archive) => join(folder, `pak01_${String(archive).padStart(3, "0")}.vpk`);
  // Lengths are printed file by file, so the folders are shared out over several processes.
  const lengths = {};
  const uses = {};
  const classIds = Object.fromEntries(Object.keys(abilityTable).map((key) => [classId(key), key]));
  const historyRead = flags.has("--offline")
    ? undefined
    : readHistory(join(CACHE, "tracker.git"), { names, ids: classIds }).catch((error) => say(`Note: history not refreshed (${error.message})`));
  const clips = {};
  const scan = (folder, extension, block, onFile) => eachFile(cli, ["-i", pak, "-f", folder, "-e", extension, "-b", block], onFile);
  const measured = Promise.all([
    ...shares(paths.filter((path) => path.endsWith(".vsnd_c")), 5).map((folders) => scan(folders, "vsnd_c", "CTRL", (path, text) => {
      lengths[path] = soundLength(text);
      // Some sounds only blend others.
      const found = references(text);
      if (found.length) uses[path] = found;
    })),
    ...shares(paths.filter((path) => path.endsWith(".vnmclip_c")), 3).map((folders) => scan(folders, "vnmclip_c", "DATA", (path, text) => (clips[path] = clipDetails(text, release.isHidden)))),
    s2v(["-i", pak, "--vpk_dir", "-e", "vtex_c"]).then(({ stdout }) =>
      textures(archivePlaces(stdout), archiveIn(citadel)),
    ),
  ]);
  const sceneMaps = (await filesIn(join(citadel, "maps"))).filter((file) => file.endsWith(".vpk") && !MAPS.includes(file.slice(0, -4)));
  const mapsRead = Promise.all([
    pool(sceneMaps, 6, (file) => s2v(["-i", join(citadel, "maps", file), "-e", "vents_c", "-d", "-q", "-o", `${RAW}/scenes/${file.slice(0, -4)}`])),
    pool(MAPS, 2, (map) => s2v(["-i", mapPak(map), "-f", `maps/${map}/entities/default_ents`, "-e", "vents_c", "-b", "DATA"])),
    pool(await readdir(join(RAW, "nav", "maps")), 4, async (file) => [file, (await s2v(["-i", join(RAW, "nav", "maps", file)])).stdout]),
  ]);
  mapsRead.catch(() => {});
  const mapFiles = [];
  const worldMaterials = {};
  const worldNodes = {};
  const linksRead = Promise.all([
    pool(MAPS, 2, (map) => eachFile(cli, ["-i", mapPak(map), "-e", "vwnod_c", "-b", "DATA"], (path, text) => (worldNodes[map] ??= []).push(text))),
    eachFile(cli, ["-i", pak, "-e", LINKING, "-b", "RERL"], (path, text) => (uses[path] = references(text))),
    // A map is cut into thousands of parts, so its own files stand together under the map's name.
    pool([...MAPS.map((map) => `${map}.vpk`), ...sceneMaps], 6, async (file) => {
      const archive = join(citadel, "maps", file);
      const outside = new Set();
      await eachFile(cli, ["-i", archive, "-e", "vmdl_c,vmap_c,vwrld_c,vwnod_c,vrman_c,vents_c", "-b", "RERL"], (path, text) => {
        const used = references(text);
        used.forEach((other) => outside.add(other));
        if (path.includes("/worldnodes/")) worldMaterials[path] = used.find((other) => other.endsWith(".vmat"));
      });
      const own = pathsIn((await s2v(["-i", archive, "-l"])).stdout).map((path) => path.replace(/_c$/, ""));
      mapFiles.push(...own);
      for (const path of own) outside.delete(path);
      uses[`maps/${file.replace(".vpk", ".vmap")}`] = [...outside];
    }),
  ]);
  linksRead.catch(() => {});
  const talk = {};
  const talkRead = eachFile(cli, ["-i", pak, "-e", "vrr_c", "-b", "DATA"], (path, text) => (talk[path] = dataOf(text)));
  talkRead.catch(() => {});
  const artOf = (archive) => (reader, extension, block = "DATA", folder) => readArt(cli, ["-i", archive, "-e", extension, "-b", block, ...(folder ? ["-f", folder] : [])], reader);
  const [art, coreArt] = [pak, corePak].map(artOf);
  const artRead = Promise.all([
    Promise.all(shares(paths.filter((path) => path.endsWith(".vpcf_c")), 3, 2).map((folders) => art("particleDetails", "vpcf_c", "DATA", folders))),
    Promise.all(shares(paths.filter((path) => path.endsWith(".vmdl_c")), 2, 2).map((folders) => art("modelDetails", "vmdl_c", MODEL_BLOCKS, folders))),
    art("materialDetails", "vmat_c"),
    art("skeletonDetails", "vnmskel_c"),
    art("graphDetails", "vnmgraph_c"),
    art("variationDetails", "vnmvar_c"),
    art("smartPropDetails", "vsmart_c"),
    art("snapshotDetails", "vsnap_c"),
    art("boneMasks", "vnmskel_c"),
  ]);
  artRead.catch(() => {});
  const packs = (await readdir(join(game, "game"))).filter((folder) => /^citadel_/.test(folder) && existsSync(join(game, "game", folder, "pak01_dir.vpk")));
  const packsRead = pool(packs, 4, async (folder) => [folder.replace("citadel_", ""), await s2v(["-i", join(game, "game", folder, "pak01_dir.vpk"), "-l"])]);
  packsRead.catch(() => {});
  const coreLengths = {};
  const coreRead = Promise.all([
    coreArt("modelDetails", "vmdl_c", MODEL_BLOCKS),
    coreArt("particleDetails", "vpcf_c"),
    coreArt("materialDetails", "vmat_c"),
    s2v(["-i", corePak, "--vpk_dir", "-e", "vtex_c"]).then(({ stdout }) => textures(archivePlaces(stdout), archiveIn(join(game, "game", "core")))),
    eachFile(cli, ["-i", corePak, "-e", "vsnd_c", "-b", "CTRL"], (path, text) => (coreLengths[path] = soundLength(text))),
  ]);
  coreRead.catch(() => {});
  measured.catch(() => {}); // Reported where it is awaited. Without this, an early failure ends the process without a notification.

  const byToken = (token) => names[token?.replace(/^#|:f$/g, "")]?.replace(/<[^>]+>/g, "");
  const out = {};

  const heroes = {};
  const usedBy = {};
  for (const [key, hero] of heroEntries) {
    if (!release.heroes.has(key)) continue;
    const abilities = hero.m_mapBoundAbilities ?? {};
    for (const ability of Object.values(abilities)) (usedBy[ability] ??= []).push(key);
    heroes[key] = defined({
      id: hero.m_HeroID,
      name: names[key],
      complexity: hero.m_nComplexity,
      model: hero.m_strModelName,
      abilities,
      starting_stats: hero.m_mapStartingStats,
      per_boon: perBoon(hero),
      scaling: heroScaling(hero),
      ...heroDetails(hero, byToken, release.abilities),
    });
  }
  out["heroes/heroes"] = heroes;

  const items = {};
  const abilities = {};
  const weapons = {};
  const ids = {};
  for (const [key, entry] of abilityEntries) {
    if (!release.abilities.has(key)) continue;
    const id = classId(key);
    ids[id] = key;
    const properties = Object.fromEntries(
      Object.entries(entry.m_mapAbilityProperties ?? {})
        .map(([name, property]) => [name, property?.m_strValue])
        .filter(([, value]) => value !== undefined && value !== "" && String(value) !== "0"),
    );
    const tiers = upgrades(entry);
    const scaling = scalingTable(entry.m_mapAbilityProperties, properties, tiers);
    const common = { id, name: names[key], code_class: entry._class };
    if (entry.m_eAbilityType === "EAbilityType_Item") {
      items[key] = defined({
        ...common,
        tier: Number(suffix(entry.m_iItemTier)) || undefined,
        slot: suffix(entry.m_eItemSlotType),
        components: entry.m_vecComponentItems,
        ...itemDetails(entry, release.heroes),
        ...castDetails(entry, release.abilities),
        properties,
        scaling,
        upgrades: tiers,
      });
    } else {
      abilities[key] = defined({ ...common, type: suffix(entry.m_eAbilityType), heroes: usedBy[key], ...castDetails(entry, release.abilities), properties, scaling, upgrades: tiers });
      const weapon = weaponOf(entry);
      if (weapon) weapons[key] = defined({ name: names[key], heroes: usedBy[key], ...weapon });
    }
  }
  out["items/items"] = items;
  out["abilities/abilities"] = abilities;
  out["weapons/weapons"] = weapons;
  out["hashes/class_ids"] = ids;

  out["npcs/npc_units"] = Object.fromEntries(
    entries(npcTable).map(([key, npc]) => [
      key,
      defined({
        name: byToken(npc.m_sLocUnitName),
        code_class: npc._class,
        model: npc.m_hModel ?? npc.m_strModelName,
        ...npcDetails(npc),
        ...Object.fromEntries(Object.entries(npc).filter(([, v]) => typeof v === "number" || typeof v === "boolean")),
      }),
    ]),
  );
  out["modifiers/modifiers"] = Object.fromEntries(
    entries(modifierTable).map(([key, modifier]) => [key, defined({ code_class: modifier._class, name: names[key] ?? byToken(modifier.m_sLocalizationName) })]),
  );

  const sounds = {};
  for (const file of await readdir(join(RAW, "pak", "soundevents"), { recursive: true })) {
    if (!file.endsWith(".vsndevts")) continue;
    const source = file.replaceAll("\\", "/").replace(".vsndevts", "");
    // Heroes without generated voice lines have a file that only says `null`.
    const events = parseKv3(await readFile(join(RAW, "pak", "soundevents", file), "utf8")) ?? {};
    for (const [key, event] of Object.entries(events)) {
      if (event && typeof event === "object") sounds[key] = defined({ source, base: event.base, ...soundValues(event), files: soundFiles(event, release.isHidden) });
    }
  }
  out["sounds/soundevents"] = sounds;

  out["events/game_events"] = parseGameEvents(await readFile(join(RAW, "pak", "resource", "game.gameevents"), "utf8"));

  const placedNames = new Map();
  const onAnyMap = new Set();
  for (const map of MAPS) {
    const entities = parseEntities(await readFile(join(RAW, "maps", "maps", map, "entities", "default_ents.vents"), "utf8"));
    const classes = {};
    const placed = {};
    for (const entity of entities) {
      if (!entity.classname) continue;
      for (const name of [entity.classname, entity.subclass_name, entity.pickup_subclass]) if (name) onAnyMap.add(name);
      if (map === MAPS[0]) {
        for (const name of [entity.classname, entity.subclass_name, entity.pickup_subclass]) placedNames.set(name, (placedNames.get(name) ?? 0) + 1);
      }
      classes[entity.classname] = (classes[entity.classname] ?? 0) + 1;
      if (/^(light_|env_|func_brush|prop_static|point_camera|worldspawn)/.test(entity.classname)) continue;
      const id = entity.hammerUniqueId ?? `${entity.classname}@${entity.origin}`;
      placed[id] = defined({
        class: entity.classname,
        subclass: entity.subclass_name,
        name: entity.targetname,
        team: entity.teamnumber,
        lane: entity.lane_number ?? entity.LaneNum,
        spawn_time: entity.initial_spawn_time_override,
        spawn_group: entity.breakable_spawn_group && Number(entity.breakable_spawn_group),
        pickup: entity.pickup_subclass,
        npc: entity.NeutralSubclass,
        camp: entity.CampName,
        origin: entity.origin,
        angles: entity.angles,
        ...entityDetails(entity, sizes),
      });
    }
    out[`maps/${map}/entity_classes`] = classes;
    out[`maps/${map}/entities`] = placed;
  }

  const [, linkTexts, navTexts] = await mapsRead;
  const entitiesIn = async (folder) => {
    const files = (await filesIn(folder)).filter((file) => file.endsWith(".vents"));
    return Object.fromEntries(await Promise.all(files.map(async (file) => [basename(file, ".vents"), parseEntities(await readFile(join(folder, file), "utf8"))])));
  };
  const shown = (list) => list.filter((entity) => !release.isHidden(JSON.stringify(entity)));
  for (const [i, map] of MAPS.entries()) {
    const { default_ents: main, ...parts } = await entitiesIn(join(RAW, "maps", "maps", map, "entities"));
    const links = entityLinks(linkTexts[i].stdout);
    if (links.length !== main.length) throw new Error(`${map}: ${main.length} entities, but links of ${links.length}`);
    links.forEach((list, at) => list.length && (main[at].links = list));
    for (const [part, list] of Object.entries(parts)) for (const entity of list) main.push({ ...entity, part: part.replace("#entitylumpname", "") });
    out[`maps/${map}/entity_fields`] = entityFields(shown(main));
  }
  const navText = Object.fromEntries(navTexts);
  for (const map of MAPS) {
    const { corners, areas } = navMesh(await readFile(join(RAW, "nav", "maps", `${map}.nav`)));
    out[`maps/${map}/nav_settings`] = navSettings(navText[`${map}.nav`]);
    out[`maps/${map}/nav_corners`] = corners;
    out[`maps/${map}/nav_areas`] = areas;
    if (navText[`${map}.navflowmap`]) out[`maps/${map}/nav_graph`] = navGraph(navText[`${map}.navflowmap`]);
  }
  out["maps/scenes"] = {};
  for (const file of sceneMaps.map((file) => file.slice(0, -4)).filter((file) => !release.isHidden(file))) {
    const entities = shown(Object.values(await entitiesIn(join(RAW, "scenes", file))).flat());
    if (entities.length) out["maps/scenes"][file] = entityFields(entities);
  }

  out["maps/districts"] = definedEach(districts(generic, byToken));
  out["maps/lanes"] = definedEach(lanes(generic, byToken));

  const cfg = (name) => readFile(join(RAW, "pak", name), "utf8");
  out["settings/key_bindings"] = definedEach(keyBindings(await cfg("cfg/citadel_keys.lst"), byToken));
  out["settings/server_regions"] = serverRegions(await cfg("scripts/regions.txt"));
  const presets = ["low", "medium", "high", "very_high"].map(async (level, index) => [level, videoPreset(await cfg(`cfg/video_defaults_${index}.txt`))]);
  out["settings/video_presets"] = Object.fromEntries(await Promise.all(presets));
  // Only the game's own files: the same folder holds the player's settings.
  const configs = (await readdir(join(citadel, "cfg"))).filter((file) => /^citadel_(1v1_match|sandbox_match|server|hideout|local_botmatch|botmatch_\w+)\.cfg$/.test(file));
  out["settings/match_configs"] = Object.fromEntries(
    await Promise.all(configs.map(async (file) => [file.replace(/^citadel_|\.cfg$/g, ""), matchConfig(await readFile(join(citadel, "cfg", file), "utf8"))])),
  );

  const languages = [...new Set(nameFiles.map((file) => /_([a-z]+)\.txt$/.exec(file)?.[1]).filter(Boolean))];
  const translated = await Promise.all(languages.map(async (language) => [language, await namesIn(language)]));
  for (const [name, table] of Object.entries({ heroes, items, abilities })) {
    out[`names/${name}`] = translations(Object.fromEntries(Object.keys(table).map((key) => [key, key])), translated);
  }

  const images = (await measured).at(-1);
  const part = (files, field) => Object.fromEntries(Object.entries(files).map(([path, found]) => [path, found?.[field]]));
  const visible = (files) => byFolder(Object.fromEntries(Object.entries(files).filter(([path, value]) => value && !release.isHidden(path))));
  out["sounds/lengths"] = visible(part(lengths, "seconds"));
  out["sounds/loudness"] = visible(part(lengths, "loudness"));
  // Most folders hold a single format, which then stands for the whole folder.
  out["sounds/formats"] = Object.fromEntries(
    Object.entries(visible(part(lengths, "format"))).map(([folder, files]) => {
      const formats = new Set(Object.values(files));
      return [folder, formats.size === 1 ? [...formats][0] : files];
    }),
  );
  out["sounds/loops"] = visible(part(lengths, "loop"));
  out["animations/clips"] = visible(clips);
  out["images/sizes"] = visible(part(images, "size"));
  out["images/looks"] = visible(part(images, "look"));
  out["images/sheets"] = visible(part(images, "sheet"));
  const tagged = (await readdir(join(RAW, "pak", "scripts", "tagged_sounds"))).filter((file) => !release.isHidden(file));
  out["animations/tagged_sounds"] = Object.fromEntries(
    await Promise.all(
      tagged.map(async (file) => [
        file.replace("_anim_sounds", "").replace(".vdata", ""),
        Object.fromEntries(Object.entries(plainTable(await cfg(`scripts/tagged_sounds/${file}`))).map(([tag, sound]) => [tag, sound.m_soundEvent])),
      ]),
    ),
  );
  out["physics/surfaces"] = surfaces(
    await Promise.all(
      ["surfaceproperties/surfaceproperties.vsurf", ...["game", "impact_effects", "steamaudio"].map((part) => `scripts/surfaceproperties_${part}.txt`)].map(cfg),
    ),
  );
  out["physics/collision_rules"] = collisionRules(await cfg("scripts/collision_properties.txt"));
  const lists = { "physics/breakables": "propdata", "physics/explosions": "explosion_types", "physics/decals": "decalgroups", "npcs/nav_hulls": "nav_hulls", "sounds/music": "music_data", "effects/light_styles": "light_styles", "effects/snow_carvers": "snow_carvers", "settings/new_in_menu": "new_settings" };
  const mixer = soundMixer(await cfg("scripts/soundmixers.txt"));
  out["sounds/mix_groups"] = mixer.groups;
  out["sounds/mixers"] = mixer.mixers;
  out["sounds/mix_layers"] = mixer.layers;
  out["sounds/soundscapes"] = parseVdf(await cfg("scripts/soundscapes_citadel.txt"));
  out["sounds/event_groups"] = plainTable(await cfg("soundstacks/soundeventgroups.vdata"));
  const scenes = (await readdir(join(RAW, "pak", "scenes"), { recursive: true })).filter((file) => file.endsWith(".vcd") && file.includes("conversations"));
  const spoken = await Promise.all(scenes.map(async (file) => [basename(file, ".vcd"), conversation(await cfg(`scenes/${file}`))]));
  out["sounds/conversations"] = Object.fromEntries(spoken.filter(([, lines]) => lines.length));
  out["settings/hardware_levels"] = parseVdf(await cfg("cfg/moddefaults.txt")).dxsupport;
  out["hashes/renamed_classes"] = Object.fromEntries(Object.entries(renamedClasses(await cfg("scripts/replay_compatability_settings.txt"))).filter((names) => !names.some(release.isHidden)));
  for (const [name, file] of Object.entries(lists)) out[name] = plainTable(await cfg(`scripts/${file}.vdata`));

  // Levels and shop bonuses are the same for every hero, so any released one will do.
  const releasedHeroes = heroEntries.filter(([key]) => release.heroes.has(key));
  const [[, anyHero]] = releasedHeroes;
  const misc = entries(miscTable);
  const found = pickups({ misc, placed: placedNames, generic, nameOf: (token) => names[token] });
  out["economy/levels"] = levels(anyHero);
  out["economy/shop"] = shop(generic, anyHero);
  out["economy/rewards"] = defined(rewards(generic));
  out["economy/pickups"] = definedEach(found.pickups);
  out["economy/pickup_sources"] = definedEach(found.sources);

  out["npcs/npc_weapons"] = npcWeapons(entries(npcTable));
  out["npcs/neutral_camps"] = definedEach(camps(misc, placedNames));
  const builds = defaultBuilds(await readFile(join(RAW, "pak", "cfg", "valve_builds.kv3"), "utf8"), byToken, (id) => ids[id]);
  out["heroes/default_builds"] = Object.fromEntries(Object.entries(builds).filter(([key]) => release.heroes.has(key)));
  out["items/shop_groups"] = shopGroups(generic, release.abilities);
  out["items/popularity"] = itemPopularity(releasedHeroes, release.abilities);

  const load = async (path) => entries(await table(path));
  const [bots, seasons, honors, wheel, targets, player, team, match, events] = await Promise.all(
    [
      "scripts/bots/bot_difficulty",
      "scripts/ranked_seasons",
      "scripts/accolades",
      "scripts/ping_wheel_messages",
      "scripts/ping_targets",
      "stats/tracked_stats_player",
      "stats/tracked_stats_team",
      "stats/tracked_stats_match",
      "events/events",
    ].map(load),
  );
  const releasedAt = Date.parse(`${version.date} UTC`);
  out["modes/street_brawl"] = streetBrawl(generic);
  out["modes/rules"] = matchRules(generic, release.abilities);
  out["modes/corruption_penalties"] = corruptionPenalties(generic);
  out["events/seasonal"] = seasonalEvents(events, releasedAt);
  out["bots/difficulty"] = botDifficulty(bots);
  out["ranked/seasons"] = definedEach(rankedSeasons(seasons, releasedAt, byToken));
  out["stats/accolades"] = definedEach(accolades(honors, byToken));
  out["stats/tracked_stats"] = definedEach(trackedStats({ player, team, match }));
  out["pings/wheel"] = definedEach(pingWheel(wheel, byToken));
  out["pings/targets"] = definedEach(pingTargets(targets));

  const present = new Set(paths);
  const models = [...new Set(Object.values(heroes).map((hero) => hero.model))].filter((model) => model && present.has(`${model}_c`));
  const parts = await pool(models, 4, async (model) => {
    const { stdout } = await s2v(["-i", pak, "-f", `${model}_c`, "-b", "DATA,MDAT"]);
    return [model, parseModel(stdout)];
  });
  for (const table of HERO_MODELS) {
    const part = table.replace("models/hero_", "");
    out[table] = Object.fromEntries(
      parts.map(([model, found]) => [model, found[part]]).filter(([, found]) => Object.keys(found).length),
    );
  }

  // The same tables with every field. An entry that is not released is not named in another one either.
  const unreleased = new Set([
    ...abilityEntries.filter(([key]) => !release.abilities.has(key)).map(([key]) => key),
    ...heroEntries.filter(([key]) => !release.heroes.has(key)).map(([key]) => key),
  ]);
  const isOut = remembered((text) => unreleased.has(text) || release.namesHiddenHero(text));
  const whole = (list) => complete(Object.fromEntries(list), isOut);
  const isItem = ([, entry]) => entry?.m_eAbilityType === "EAbilityType_Item";
  const releasedEntries = abilityEntries.filter(([key]) => release.abilities.has(key));
  out["tables/heroes"] = whole(releasedHeroes);
  out["tables/items"] = whole(releasedEntries.filter(isItem));
  out["tables/abilities"] = whole(releasedEntries.filter((entry) => !isItem(entry)));
  out["tables/npc_units"] = whole(entries(npcTable));
  out["tables/modifiers"] = whole(entries(modifierTable));
  out["tables/generic_data"] = complete(generic, isOut);
  const started = events.filter(([, event]) => event.m_rtEventStartTime * 1000 <= releasedAt);
  out["tables/events"] = whole(started);
  const inUse = [[...onAnyMap], out["tables/abilities"], out["tables/items"], out["tables/npc_units"], out["tables/generic_data"], started];
  out["tables/misc"] = complete(reachable(Object.fromEntries(misc), inUse, release.namesReleasedHero), isOut);

  // The names of everything else. The parsers give the token instead of the text when they are not told how to look it up.
  const asToken = (token) => token;
  const properties = new Set([out["tables/items"], out["tables/abilities"]].flatMap((table) => Object.values(table)).flatMap((entry) => Object.keys(entry.m_mapAbilityProperties ?? {})));
  const ofProperties = (end) => Object.fromEntries([...properties].map((name) => [name, name + end]));
  const values = (end) => Object.fromEntries(Object.values(tokensBetween(names, "MODIFIER_VALUE_", end)).map((token) => [token.slice(0, -end.length), token]).filter(([name]) => !/_(pre|post)value$/.test(name)));
  const placesByToken = Object.entries(districts(generic, asToken));
  const tokens = {
    ranks: tokensBetween(names, "Citadel_ranks_", ""),
    ranked_seasons: tokensOf(rankedSeasons(seasons, releasedAt, asToken), "name"),
    npc_units: tokensOf(npcTable, "m_sLocUnitName"),
    modifiers: Object.fromEntries(entries(modifierTable).map(([key, modifier]) => [key, names[key] ? key : modifier.m_sLocalizationName]).filter(([, token]) => token)),
    pickups: tokensOf(pickups({ misc, placed: placedNames, generic, nameOf: asToken }).pickups, "name"),
    districts: Object.fromEntries(placesByToken.flatMap(([, { key, building }]) => [key, building]).filter(Boolean).map((token) => [token, token])),
    lanes: tokensOf(lanes(generic, asToken), "name"),
    pings: tokensOf(pingWheel(wheel, asToken), "label"),
    key_bindings: tokensOf(keyBindings(await cfg("cfg/citadel_keys.lst"), asToken), "label"),
    accolades: tokensOf(accolades(honors, asToken), "name"),
    hero_tags: Object.fromEntries(releasedHeroes.flatMap(([, hero]) => [...(hero.m_vecHeroTags ?? []), hero.m_strGunTag]).filter(Boolean).map((token) => [token.replace(/^#(Citadel_)?/, ""), token])),
    properties: ofProperties("_label"),
    modifier_values: values("_label"),
    stats: tokensBetween(names, "StatDesc_", "_postvalue_label"),
    units: { ...ofProperties("_postfix"), ...values("_postfix"), ...Object.fromEntries(Object.entries(tokensBetween(names, "StatDesc_", "_postfix")).map(([stat, token]) => [`StatDesc_${stat}`, token])) },
  };
  // Their own tables are filtered by name when they are written.
  const byName = new Set(["npc_units", "modifiers", "key_bindings", "districts", "lanes"]);
  const nameTokens = new Set([...Object.keys(heroes), ...Object.keys(items), ...Object.keys(abilities)]);
  for (const [name, table] of Object.entries(tokens)) {
    const isKept = ([key, { english }]) => !(byName.has(name) ? release.isHidden : isOut)(key) && !release.namesHiddenHero(english);
    const found = Object.fromEntries(Object.entries(translations(table, translated)).filter(isKept));
    for (const key of Object.keys(found)) nameTokens.add(table[key].replace(/^#|:f$/g, ""));
    out[`names/${name}`] = name === "units" ? shortened(found) : found;
  }
  // The old names have a list of their own numbers, `rank3`.
  out["ranked/ranks"] = definedEach(ranks(names));

  const [effects, shapesRead, ...others] = await artRead;
  const facts = { "effects/particles": Object.assign({}, ...effects), "models/details": Object.assign({}, ...shapesRead) };
  ["models/materials", "animations/skeletons", "animations/graphs", "animations/graph_variations", "models/smart_props", "effects/snapshots", "animations/bone_masks"].forEach((name, i) => (facts[name] = others[i]));
  // Names inside a file, such as the attachment `low_health_2`, are too general for the words of dropped abilities; paths are not.
  const isOutInside = remembered((text) => (text.includes("/") ? release.isHidden(text) : release.namesHiddenHero(text)));
  for (const [name, files] of Object.entries(facts)) {
    out[name] = Object.fromEntries(Object.entries(files).filter(([path]) => !release.isHidden(path)).map(([path, details]) => [path, complete(details, isOutInside)]));
  }

  const [, , coreListing, shaders] = await systemsRead;
  const systems = async (folder, extension) => {
    const root = join(RAW, folder);
    const kept = (await filesIn(root)).filter((file) => file.endsWith(`.${extension}`) && !release.isHidden(file) && !/\/(dev|tools)\/|^textures\//.test(file));
    return Promise.all(kept.map(async (file) => [file.slice(0, -extension.length - 1), await readFile(join(root, file), "utf8")]));
  };
  const fromFiles = async (folder, extension, read) => {
    const files = (await systems(folder, extension)).map(([file, text]) => [file, complete(read(text), isOutInside)]);
    return Object.fromEntries(files.filter(([, found]) => found && Object.keys(found).length));
  };
  out["maps/scripts"] = await fromFiles("systems", "vpulse", plainFile);
  out["sounds/graphs"] = await fromFiles("systems", "vmix", plainFile);
  out["sounds/stacks"] = await fromFiles("systems", "vsndstck", plainFile);
  out["sounds/room_effects"] = await fromFiles("systems", "vdsp", plainFile);
  out["effects/post_processing"] = await fromFiles("systems", "vpost", plainFile);
  out["interface/panels"] = await fromFiles("systems", "xml", panelFacts);
  // Colours are named like `hazeColor`, also those of heroes dropped early.
  out["interface/styles"] = complete(await fromFiles("systems", "css", styleFacts), (text) => release.namesLeftHero(text.replace(/(?=[A-Z])/g, "_")));
  out["interface/icons"] = visible(icons);
  out["engine/manifests"] = await fromFiles("systems", "vrman", plainFile);
  out["engine/tables"] = await fromFiles("core", "vdata", plainFile);
  out["engine/surfaces"] = await fromFiles("core", "vsurf", plainFile);
  out["engine/sound_graphs"] = { ...(await fromFiles("core", "vmix", plainFile)), ...(await fromFiles("core", "vsndstck", plainFile)), ...(await fromFiles("core", "vdsp", plainFile)) };
  out["engine/game_events"] = parseGameEvents(await readFile(join(RAW, "core", "resource", "core.gameevents"), "utf8"));
  out["engine/files"] = {};
  for (const path of pathsIn(coreListing.stdout).sort()) (out["engine/files"][/\.([a-z0-9]+?)(?:_c)?$/.exec(path)?.[1] ?? "other"] ??= []).push(path);
  const [coreModels, coreEffects, coreMaterials, coreImages] = await coreRead;
  Object.assign(out, { "engine/models": coreModels, "engine/effects": coreEffects, "engine/materials": coreMaterials, "engine/images": coreImages, "engine/sounds": coreLengths });
  out["engine/shaders"] = {};
  for (const [place, text] of shaders) {
    for (const path of pathsIn(text)) {
      const [, name, stage] = /([^/]+?)(?:_(?:pc|vulkan|mobile\w*)_\d+_(\w+))?\.\w+$/.exec(path) ?? [];
      if (name) ((out["engine/shaders"][name] ??= {})[place] ??= []).push(stage ?? "settings");
    }
  }
  out["engine/shader_settings"] = complete({ ...shaderSettings(shaderFiles.core), ...shaderSettings(shaderFiles.citadel) }, release.isHidden);
  const pads = (await readdir(join(citadel, "cfg"))).filter((file) => /_mapping\w*\.vdf$/.test(file));
  out["settings/controllers"] = Object.fromEntries(
    await Promise.all(pads.map(async (file) => [file.replace(".vdf", ""), tidy(parseVdf(await readFile(join(citadel, "cfg", file), "utf8")).controller_mappings)])),
  );
  // The main tables have their own files above; tagged_sounds is in animations/, and the staging lists are Valve's drafts.
  const inOwnFile = /^(scripts\/(heroes|abilities|npc_units|modifiers|generic_data|misc)|events\/events)\.|tagged_sounds\/|staging|book_library/;
  out["tables/small_files"] = {};
  for (const file of await filesIn(join(RAW, "pak"))) {
    if (!/^(scripts|stats|events|soundstacks|surfaceproperties)\/.*\.(vdata|txt|vsurf)$/.test(file) || /\/tools\//.test(file) || inOwnFile.test(file) || release.isHidden(file)) continue;
    const text = await cfg(file);
    const found = complete(/^\uFEFF?<!-- kv3/.test(text) ? parseKv3(text) : parseVdf(text), isOut);
    if (Object.keys(found).length) out["tables/small_files"][file] = found;
  }
  // How Valve's editor sorts the files.
  out["tables/asset_tags"] = complete(parseKv3(await cfg("scripts/tools/game_asset_tags.vdata")), isOut);
  out["files/language_packs"] = Object.fromEntries((await packsRead).map(([language, { stdout }]) => [language, pathsIn(stdout).filter((path) => !release.isHidden(path)).sort()]));
  const abilityList = Object.entries(abilityTable);
  out["coverage/tables"] = {
    heroes: tableCoverage(heroTable, out["tables/heroes"]),
    items: tableCoverage(Object.fromEntries(abilityList.filter(isItem)), out["tables/items"]),
    abilities: tableCoverage(Object.fromEntries(abilityList.filter((entry) => !isItem(entry))), out["tables/abilities"]),
    npc_units: tableCoverage(npcTable, out["tables/npc_units"]),
    modifiers: tableCoverage(modifierTable, out["tables/modifiers"]),
    generic_data: tableCoverage(generic, out["tables/generic_data"]),
    misc: tableCoverage(miscTable, out["tables/misc"]),
  };
  out["coverage/files"] = fileCoverage(paths, release.isHidden);

  // Some dropped heroes are left only in the texts. Their names are everyday words, so they count only where they name a hero.
  const inTexts = Object.keys(names).map((key) => /^hero_([a-z0-9_]+)_search$/.exec(key)?.[1]).filter((name) => name && !release.heroes.has(`hero_${name}`));
  const namesDropped = new RegExp(`(^|_)(hero|melee)_(${inTexts.join("|")})(_|$)`);
  out["names/text_keys"] = Object.fromEntries(
    await Promise.all(
      nameFiles
        .filter((file) => file.endsWith("_english.txt"))
        .map(async (file) => [basename(file, "_english.txt"), Object.keys(parseTokens(await readFile(join(localization, file), "utf8"))).filter((key) => !isOut(key) && !release.namesLeftHero(key) && !namesDropped.test(key))]),
    ),
  );

  await talkRead;
  const { spoken: rules, conditions, priorities } = speech(talk, (text) => isOut(text) || release.namesLeftHero(text));
  out["speech/rules"] = rules;
  out["speech/conditions"] = conditions;
  out["speech/priorities"] = priorities;

  const history = await historyRead;
  if (history) {
    // Old versions name what was dropped since then, so those entries count as not released here.
    const gone = (table) => Object.entries(history[table].entries).filter(([, entry]) => entry.until);
    const past = releasedContent({
      heroes: [...heroEntries, ...gone("heroes").map(([key]) => [key, {}])],
      abilities: [...abilityEntries, ...gone("abilities").map(([key, { fields }]) => [key, { m_eAbilityType: fields.m_eAbilityType?.findLast(([, type]) => type)?.[1], m_bDisabled: true }])],
      npcs: entries(npcTable),
      names,
      paths,
      oldPaths: Object.keys(history.files.files),
    });
    const dropped = new Set(["heroes", "abilities", "npc_units", "misc"].flatMap((table) => gone(table).map(([key]) => key)));
    // What today's tables say is fine in the old ones too, such as `tech_armor_down`, which shares its words with a dropped item. The names of stats are never content.
    const today = new Set();
    for (const [name, table] of Object.entries(out)) if (name.startsWith("tables/")) for (const text of texts(table)) today.add(text);
    const wasOut = remembered((text) => !today.has(text) && (isOut(text) || dropped.has(text) || (!text.startsWith("MODIFIER_VALUE_") && past.isHidden(text))));
    Object.assign(out, historyTables(history, out, wasOut, remembered(release.isHidden), nameTokens));
  }

  await linksRead;
  for (const map of MAPS) out[`maps/${map}/parts`] = placedParts(worldNodes[map] ?? [], worldMaterials);
  // Building blocks name their models as plain text.
  for (const [path, block] of Object.entries(facts["models/smart_props"])) uses[path] = [...new Set([...(uses[path] ?? []), ...(block.uses ?? [])])];
  const hidden = remembered(release.isHidden);
  const shownUses = Object.fromEntries(
    Object.entries(uses)
      .filter(([path]) => !hidden(path))
      .map(([path, list]) => [path, list.filter((used) => !hidden(used)).sort()])
      .filter(([, list]) => list.length),
  );
  out["links/uses"] = shownUses;
  out["links/used_by"] = reversed(shownUses);
  out["links/sound_events_of"] = reversed(Object.fromEntries(Object.entries(out["sounds/soundevents"]).filter(([event]) => !hidden(event)).map(([event, { files = [] }]) => [event, files])));

  const files = new Set(paths.map((path) => path.replace(/_c$/, "")));
  // A sound event stands for the sounds it plays.
  const played = (text) => out["sounds/soundevents"][text]?.files ?? [];
  const namedIn = (value) => {
    const found = new Set();
    for (const [, text] of JSON.stringify(value).matchAll(/"((?:[^"\\]|\\.)*)"/g)) for (const path of [...namedFiles(text), ...played(text)]) if (files.has(path) && !hidden(path)) found.add(path);
    return found;
  };
  out["links/heroes"] = filesOf(
    Object.fromEntries(releasedHeroes.map(([key, hero]) => [key, closure(namedIn([hero, ...Object.values(hero.m_mapBoundAbilities ?? {}).map((ability) => abilityTable[ability])]), shownUses)])),
  );

  const named = new Set(Object.values(uses).flat());
  const libraries = ["client", "server"].map((name) => join(citadel, "bin", "win64", `${name}.dll`)).filter(existsSync);
  const sources = [...(await filesIn(RAW)).filter((file) => /\.\w+$/.test(file)).map((file) => join(RAW, file)), ...libraries];
  await pool(sources, 16, async (file) => {
    for (const path of namedFiles(await readFile(file, "latin1"))) if (files.has(path)) named.add(path);
  });
  out["links/unreferenced"] = unreferenced([...files].filter((path) => !hidden(path)), named);

  out["coverage/maps"] = mapCoverage(mapFiles);
  return { tables: out, paths, isHidden: release.isHidden };
}

/** The history of everything that is in data/, in the same division. */
function historyTables(history, out, isOut, isHidden, nameTokens) {
  for (const { unread = [] } of Object.values(history)) for (const text of unread) say(`Note: history skips a version it cannot read, ${text}`);
  const shown = (key, value) => !isOut(key) && !isHidden(key) && !isHidden(JSON.stringify(value));
  const small = ([key]) => {
    const [file, entry] = key.split(": ");
    if (file.startsWith("events/")) return entry in out["tables/events"];
    return file.includes("tagged_sounds/") ? shown(file, entry) : entry in (out["tables/small_files"][file] ?? {});
  };
  const visible = ([key, { fields }]) => shown(key, fields);
  const sounds = out["sounds/soundevents"];
  // Without a rule of its own, a table lists what today's table has.
  const kept = {
    small_tables: small,
    sounds: ([key]) => key in sounds && shown(key, sounds[key]),
    default_builds: ([key]) => key in out["heroes/default_builds"],
    names: ([key]) => nameTokens.has(key),
    settings: visible,
    game_events: visible,
    console_variables: visible,
    console_commands: visible,
    entity_classes: visible,
    downloads: visible,
  };
  const { files, abilities, ...others } = history;
  const tables = {};
  for (const [name, { entries: all }] of Object.entries({ ...others, abilities, items: abilities })) {
    const isKept = kept[name] ?? (([key]) => key in out[`tables/${name}`]);
    // What left the engine's own lists was in it; for the game's tables nobody can tell.
    const withGone = kept[name] === visible;
    const keys = Object.entries(all).filter((entry) => (withGone || !entry[1].until) && isKept(entry)).map(([key]) => key);
    tables[name] = changedFields(all, keys, isOut);
  }
  const lists = fileHistory(files.files, (path, isGone) => !isHidden(path) && !(isGone && isOut(path)));
  const updates = byUpdate(tables, lists, Object.assign({}, ...Object.values(history).map(({ dates }) => dates)));
  return {
    ...Object.fromEntries(Object.entries(tables).map(([name, table]) => [`history/${name}`, table])),
    "history/files": byFolder(lists.files, true),
    "history/files_removed": byFolder(lists.removed, true),
    "history/updates": updates,
  };
}

/** What lies next to the archives, by Steam's own list: everything else in the folder belongs to the player. */
async function looseTables(game, isHidden) {
  const texts = await Promise.all(DEPOTS.map((depot) => fromTracker(`manifests/manifest_${depot}.txt`)));
  const files = Object.fromEntries(Object.entries(Object.assign({}, ...texts.map(steamFiles))).filter(([path]) => path.startsWith("game/") && !isHidden(path)));
  const read = async (pattern, reader) => {
    const found = await pool(Object.keys(files).filter((path) => pattern.test(path)), 8, async (path) => {
      const content = await original(game, path, files);
      return [path.replace("game/", ""), content && reader(content)];
    });
    return Object.fromEntries(found.filter(([, entry]) => entry && Object.keys(entry).length));
  };
  const vdf = (content) => Object.values(parseVdf(content.toString("utf8")))[0];
  // Valve's line ends break the 16-bit files on every second line; the keys are plain letters, so the empty bytes can go.
  const keysOf = (content) => Object.keys(parseTokens(content[0] === 0xff ? content.filter(Boolean).toString("latin1") : content.toString("utf8"))).filter((key) => key !== "Language");
  const [videos, fonts, defaultKeys, [input], textKeys] = await Promise.all([
    read(/\.webm$/, videoDetails),
    read(/\.(ttf|otf)$/, fontDetails),
    read(/\/user_keys_\w*default\.vcfg$/, (content) => vdf(content).bindings),
    read(/\/steam_input_manifest\.vdf$/, (content) => {
      const { localization, ...rest } = vdf(content);
      return rest;
    }).then(Object.values),
    read(/\/resource\/(?!localization\/)\w+(_english|rich_presence)\.txt$/, keysOf),
  ]);
  return {
    "files/loose": Object.fromEntries(Object.entries(files).map(([path, { size }]) => [path.replace("game/", ""), size])),
    "files/videos": videos,
    "files/fonts": fonts,
    "settings/default_keys": defaultKeys,
    "settings/steam_input": input ?? {},
    "names/engine_text_keys": textKeys,
    "coverage/loose_files": looseCoverage(Object.keys(files)),
  };
}

async function fromTracker(path) {
  const response = await fetch(TRACKER + path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.text();
}

const trackerClient = async () => readVersion(await fromTracker("game/citadel/steam.inf")).client;

/** The game keeps console variables in its DLLs, so they come from SteamDB's tracker. */
async function trackerTables(game, isHidden) {
  // The local gameinfo.gi is where players and mod managers put their own changes, so the original comes from the tracker too.
  const [version, variables, commands, gameInfo, coreInfo, channels, offered, server, client, loose] = await Promise.all([
    trackerClient(),
    fromTracker("DumpSource2/convars.txt"),
    fromTracker("DumpSource2/commands.txt"),
    fromTracker("game/citadel/gameinfo.gi"),
    fromTracker("game/core/gameinfo.gi"),
    fromTracker("DumpSource2/logging_channels.txt"),
    fromTracker("DumpSource2/interfaces.txt"),
    fromTracker("DumpSource2/entities/server.fgd"),
    fromTracker("DumpSource2/entities/client.fgd"),
    looseTables(game, isHidden),
  ]);
  const [numbers, scripts, clientScripts, sharedScripts, network, started, hotkeys] = await Promise.all([
    // Thousands of small files, so they come from the copy the history has made.
    currentFiles(join(CACHE, "tracker.git"), ["DumpSource2/schemas", "Protobufs"]).then(enumerations).catch((error) => say(`Note: number lists not refreshed (${error.message})`)),
    ...["server", "client", "pulse_system"].map((program) => fromTracker(`DumpSource2/module_metadata/${program}/pulse_bindings.txt`)),
    fromTracker("DumpSource2/network/server.txt"),
    Promise.all(PROGRAMS.map(async (program) => [program, namedLists(await fromTracker(`DumpSource2/module_metadata/${program}/resource_manifests.txt`), "files")])),
    Promise.all(TOOLS.map(async (program) => [program, namedLists(await fromTracker(`DumpSource2/module_metadata/${program}/bind_targets.txt`), "actions")])),
  ]);
  const shownLists = (programs) => Object.fromEntries(programs.map(([program, lists]) => [program, complete(lists, isHidden)]));
  // The names of stats are never content, even where they share words with a dropped ability.
  const shownNumbers = (lists) => Object.fromEntries(Object.entries(complete(lists, (text) => !text.startsWith("MODIFIER_VALUE_") && isHidden(text))).filter(([, values]) => Object.keys(values).length));
  const visibleOnly = (table) => complete(Object.fromEntries(Object.entries(table).filter(([, { code_class = "" }]) => !isHidden(code_class))), isHidden);
  return {
    version,
    tables: {
      "console/variables": parseConsole(variables, true),
      "console/commands": parseConsole(commands, false),
      "engine/game_settings": engineSettings(gameInfo),
      "engine/core_settings": engineSettings(coreInfo),
      "engine/log_channels": visibleOnly(logChannels(channels)),
      "engine/interfaces": interfaces(offered),
      "engine/entity_classes_server": visibleOnly(entityClasses(server)),
      "engine/entity_classes_client": visibleOnly(entityClasses(client)),
      "engine/script_functions": complete({ server: scriptFunctions(scripts), client: scriptFunctions(clientScripts), shared: scriptFunctions(sharedScripts) }, isHidden),
      "engine/network_fields": complete(networkFields(network), isHidden),
      "engine/loaded_at_start": shownLists(started),
      "engine/tool_hotkeys": shownLists(hotkeys),
      ...(numbers && Object.fromEntries(Object.entries(numbers).map(([kind, lists]) => [`numbers/${kind}`, shownNumbers(lists)]))),
      ...loose,
    },
  };
}

const readJson = async (path) => (existsSync(path) ? JSON.parse(await readFile(path, "utf8")) : undefined);

function compare(before, after) {
  if (!before) return undefined;
  const added = Object.keys(after).filter((key) => !(key in before));
  const removed = Object.keys(before).filter((key) => !(key in after));
  const changed = Object.keys(after).filter((key) => key in before && JSON.stringify(before[key]) !== JSON.stringify(after[key]));
  return added.length + removed.length + changed.length ? { added, removed, changed } : undefined;
}

const some = (keys) => keys.slice(0, 40).map((key) => `\`${key}\``).join(", ") + (keys.length > 40 ? `, ${keys.length - 40} more` : "");

async function main() {
  const started = performance.now();
  const game = await gameDir();
  const version = readVersion(await readFile(join(game, "game", "citadel", "steam.inf"), "utf8"));
  const previous = await readJson(join(DATA, "meta.json"));
  const current = previous?.client === version.client;
  if (flags.has("--check")) {
    say(`Game ${version.client}, data ${previous?.client ?? "none"}: ${current ? "current" : "refresh needed"}`);
    process.exitCode = current ? 0 : 1;
    return;
  }
  if (current && !flags.has("--force")) {
    // The tracker follows an update with some delay, so the console data may have to be caught up on.
    const behind = previous.console_client !== version.client && !flags.has("--offline");
    if (!behind || (await trackerClient().catch(() => undefined)) !== version.client) {
      return console.log(`Data is already at client ${version.client}. Use --force to rebuild.`);
    }
  }
  if (!(await installed(game))) return console.log("Steam is still updating Deadlock. Run this again when it is done.");

  const cli = await viewer();
  say(`Reading Deadlock client ${version.client} (${version.date})`);
  const { tables, paths, isHidden } = await build(game, cli, version);
  if (!(await installed(game))) throw new Error("Nothing written, Steam started an update meanwhile.");

  let consoleVersion = previous?.console_client;
  if (!flags.has("--offline")) {
    try {
      const remote = await trackerTables(game, isHidden);
      Object.assign(tables, remote.tables);
      consoleVersion = remote.version;
      if (remote.version !== version.client) say(`Note: console data is from client ${remote.version}`);
    } catch (error) {
      say(`Note: console data and loose files not refreshed (${error.message})`);
    }
  }

  // These are picked by release, are rules of the running game or were filtered file by file; everything else goes by name.
  const picked = /^(heroes|abilities|items|weapons|economy|modes|hashes|bots|ranked|stats|pings|names|models|animations|images|tables|speech|interface|engine|numbers|coverage|links|files|history)\/|^sounds\/(lengths|loudness|loops|formats|graphs|stacks|room_effects)$|^effects\/(particles|snapshots|post_processing)$|^settings\/(controllers|steam_input|default_keys)$|^maps\/((scenes|scripts)$|.*\/(entity_fields|nav_\w+)$)/;
  for (const [name, table] of Object.entries(tables)) {
    if (picked.test(name)) continue;
    tables[name] = Object.fromEntries(Object.entries(table).filter(([key, value]) => !isHidden(key) && !isHidden(JSON.stringify(value))));
  }
  const assets = {};
  for (const path of paths) {
    if (!isHidden(path)) (assets[/\.([a-z0-9]+?)(?:_c)?$/.exec(path)?.[1] ?? "other"] ??= []).push(path);
  }

  const unknown = ["files", "maps", "loose_files"].flatMap((name) => newTypes(tables[`coverage/${name}`] ?? {}));
  if (unknown.length) say(`Note: the game has file types nobody has looked at yet: ${unknown.join(", ")}`);

  const problems = [...Object.entries(MINIMUM), ...Object.entries(MINIMUM_ONLINE).filter(([name]) => tables[name])]
    .map(([name, least]) => [name, least, Object.keys(tables[name]).length])
    .filter(([, least, count]) => count < least)
    .map(([name, least, count]) => `${name}: ${count} entries, expected at least ${least}`);
  for (const [name, field, least] of MINIMUM_WITH) {
    const count = Object.values(tables[name]).filter((entry) => entry[field]).length;
    if (count < least) problems.push(`${name}: ${count} entries with ${field}, expected at least ${least}`);
  }
  if (problems.length) throw new Error(`Nothing written, a format probably changed.\n${problems.join("\n")}`);

  const report = [];
  for (const [name, table] of Object.entries(tables)) {
    const file = join(DATA, `${name}.json`);
    const diff = compare(await readJson(file), JSON.parse(JSON.stringify(table)));
    if (diff) {
      report.push(`## ${name}\n`);
      for (const [kind, keys] of Object.entries(diff)) if (keys.length) report.push(`- ${kind} (${keys.length}): ${some(keys)}`);
      report.push("");
    }
    await mkdir(dirname(file), { recursive: true });
    await writeFile(`${file}.tmp`, toJson(sorted(table)));
    await rename(`${file}.tmp`, file);
  }
  await mkdir(join(DATA, "assets"), { recursive: true });
  for (const file of await readdir(join(DATA, "assets"))) if (file.endsWith(".txt")) await rm(join(DATA, "assets", file));
  for (const [extension, list] of Object.entries(assets)) {
    await writeFile(join(DATA, "assets", `${extension}.txt`), `${list.sort().join("\n")}\n`);
  }

  const counts = Object.fromEntries(Object.entries(tables).map(([name, table]) => [name, Object.keys(table).length]));
  const meta = { ...version, console_client: consoleVersion, source2viewer: S2V.version, counts, assets: Object.values(assets).flat().length };
  await writeFile(join(DATA, "meta.json"), `${JSON.stringify(meta, null, 2)}\n`);
  if (previous && report.length) {
    await mkdir(join(ROOT, "changes"), { recursive: true });
    const file = join(ROOT, "changes", `${version.client}.md`);
    // A second run for the same version only adds what came in late.
    const before = current && existsSync(file) ? await readFile(file, "utf8") : `# ${previous.client} to ${version.client} (${version.date})\n`;
    await writeFile(file, `${before}\n${report.join("\n")}`);
    say(`Changes: changes/${version.client}.md`);
  }
  for (const [name, count] of Object.entries(counts)) say(`${String(count).padStart(7)}  ${name}`);
  say(`${String(meta.assets).padStart(7)}  assets`);
  say(`Done in ${((performance.now() - started) / 1000).toFixed(1)} s`);
  await notify(`Deadlock data is at client ${version.client}`, "deadlock-discoveries has new data, not committed yet.");
}

main().catch(async (error) => {
  process.exitCode = 1;
  const message = `Refresh failed: ${error.message}`;
  const known = await failedTheSameWay(message.split("\n")[0]);
  say(message);
  if (!known) await notify("Deadlock data refresh failed", `See refresh.log: ${error.message.split("\n")[0]}`);
});
