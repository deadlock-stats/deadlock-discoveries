/** Which file uses which, from the lists of references the game keeps in its compiled files. */

const extension = (path) => /\.([a-z0-9]+)$/.exec(path)?.[1] ?? "other";

/** The files a printed file refers to. */
export const references = (text) => [...new Set([...text.matchAll(/^\t[0-9A-F]{16}  (\S.*?)\s*$/gm)].map(([, path]) => path))];

/** The same links from the other end. */
export function reversed(uses) {
  const users = {};
  for (const [path, list] of Object.entries(uses)) for (const used of list) (users[used] ??= []).push(path);
  for (const list of Object.values(users)) list.sort();
  return users;
}

const PLACES = { images: "panorama/images", resources: "panorama" };

/** Every file a text names, in the game's own spelling: `file://{images}/hud/a.svg` is `panorama/images/hud/a.vsvg`. */
export function* namedFiles(text) {
  for (const [, place, path, type] of text.matchAll(/(?:\{(\w+)\}\/|\b)([\w][\w\-./+]*)\.([a-z][a-z0-9_]{1,11})\b/g)) {
    const full = `${place ? `${PLACES[place] ?? place}/` : ""}${path}`;
    const plain = type.replace(/_c$/, "");
    yield `${full}.${plain}`;
    if (/^(xml|css|svg)$/.test(plain)) yield `${full}.v${plain}`;
    if (/^(png|psd|jpg|tga)$/.test(plain)) yield `${full}_${plain}.vtex`;
  }
}

/** Files by type that no other file names. */
export function unreferenced(paths, named) {
  const found = {};
  for (const path of paths) if (!named.has(path)) (found[extension(path)] ??= []).push(path);
  for (const list of Object.values(found)) list.sort();
  return found;
}

/** Everything that hangs on a list of files, directly or through others. */
export function closure(roots, uses) {
  const found = new Set(roots);
  for (const path of found) for (const used of uses[path] ?? []) found.add(used);
  return found;
}

/** For each owner, such as a hero: its files by type, apart from those others in the list share with it. */
export function filesOf(owners) {
  const count = new Map();
  for (const files of Object.values(owners)) for (const path of files) count.set(path, (count.get(path) ?? 0) + 1);
  const grouped = (list) => Object.fromEntries([...Map.groupBy(list.sort(), extension)].sort(([a], [b]) => (a < b ? -1 : 1)));
  return Object.fromEntries(
    Object.entries(owners).map(([owner, files]) => {
      const list = [...files];
      return [owner, { own: grouped(list.filter((path) => count.get(path) === 1)), shared: grouped(list.filter((path) => count.get(path) > 1)) }];
    }),
  );
}
