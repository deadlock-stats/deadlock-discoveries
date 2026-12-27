/** Names in every language, and what they were called before. */
import { cleanName } from "./settings.mjs";

const keyOf = (token) => token?.replace(/^#|:f$/g, "");
/** Without colours, line breaks, places to hyphenate, grammar marks and the colon some names end with. */
const plain = (text) => cleanName(text)?.replace(/<[^>]+>|[\u00ad\u200b]/g, "").replaceAll("&amp;", "&").replace(/\s*\\n\s*/g, " ").replace(/\s*[:：]\s*$/, "").trim();

/** Events bring their own text files, and some keys are in several. The files with the short names (gc) win. */
export const byRank = (a, b) => Number(b.includes("_gc_")) - Number(a.includes("_gc_")) || (a < b ? -1 : a > b ? 1 : 0);

/**
 * { key: { language: text } } for every key whose token has an English text.
 * @param tokens  { key: token of the game's texts }
 * @param languages  [language, its texts by token] list
 */
export function translations(tokens, languages) {
  const found = {};
  for (const [key, token] of Object.entries(tokens)) {
    const texts = Object.fromEntries(languages.map(([language, texts]) => [language, plain(texts[keyOf(token)])]).filter(([, text]) => text));
    if (texts.english) found[key] = texts;
  }
  return found;
}

/** Units are mostly the same everywhere; one that is stands alone instead of once per language. */
export const shortened = (table) =>
  Object.fromEntries(
    Object.entries(table).map(([key, texts]) => {
      const different = new Set(Object.values(texts));
      return [key, different.size === 1 ? [...different][0] : texts];
    }),
  );

/** The tokens that start with `start` and end with `end`, by what stands between them. */
export const tokensBetween = (names, start, end) =>
  Object.fromEntries(Object.keys(names).filter((key) => key.startsWith(start) && key.endsWith(end)).map((key) => [key.slice(start.length, key.length - end.length), key]));

/** One field of every entry, for tables whose names were not looked up yet. */
export const tokensOf = (table, field) => Object.fromEntries(Object.entries(table).map(([key, entry]) => [key, entry[field]]).filter(([, token]) => token));

/** The ranks by number. Client 6652 brought a second list of names; the program still knows both. */
export const ranks = (names) =>
  Object.fromEntries(
    Object.entries(tokensBetween(names, "Citadel_ranks_", ""))
      .filter(([rank]) => /^\d+$/.test(rank))
      .map(([rank, token]) => [rank, { name: names[token], old_name: names[`Citadel_ranks_rank${rank}`], material: names[`Citadel_rank_material_${rank}`] }]),
  );

/** What a text file says that can be a name: no descriptions, no lore. */
export const nameTexts = (tokens) => Object.entries(tokens).filter(([key, text]) => text && text.length <= 80 && !/_(desc|quip|lore|search)\d*$/i.test(key)).map(([key, text]) => [key, plain(text)]);

/**
 * The history of each token over all files that ever had it, from entries named `file: token`.
 * In the game one file wins where several have the same token, so only its text counts at that time.
 */
export function mergedNames(entries) {
  const tokens = {};
  for (const [place, entry] of Object.entries(entries)) {
    const [, file, token] = /^(.*?): (.*)$/s.exec(place);
    (tokens[token] ??= []).push([file, entry]);
  }
  return Object.fromEntries(
    Object.entries(tokens).map(([token, files]) => {
      const ranked = files.sort(([a], [b]) => byRank(a, b)).map(([, entry]) => ({ ...entry, line: entry.fields[""] ?? [] }));
      const at = (client) => {
        const winner = ranked.find(({ since, until }) => since <= client && !(client >= until));
        return winner?.line.findLast(([from]) => from <= client)?.[1] ?? null;
      };
      const clients = [...new Set(ranked.flatMap(({ since, until, line }) => [since, until, ...line.map(([client]) => client)]))].filter(Boolean).sort((a, b) => a - b);
      const line = clients.map((client) => [client, at(client)]).filter(([, text], i, all) => !i || text !== all[i - 1][1]);
      const entry = { since: clients[0], fields: { "": line } };
      if (line.at(-1)[1] === null) entry.until = line.at(-1)[0];
      return [token, entry];
    }),
  );
}
