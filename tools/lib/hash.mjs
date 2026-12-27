const M = 0x5bd1e995;
export const ID_SEED = 0x31415926;

/** MurmurHash2 (32 bit). With Valve's seed it turns a class name into its item or ability ID. */
export function classId(name, seed = ID_SEED) {
  const data = Buffer.from(name);
  let left = data.length;
  let h = (seed ^ left) >>> 0;
  let i = 0;
  for (; left >= 4; i += 4, left -= 4) {
    let k = Math.imul(data.readUInt32LE(i), M);
    k = Math.imul(k ^ (k >>> 24), M);
    h = Math.imul(h, M) ^ k;
  }
  if (left === 3) h ^= data[i + 2] << 16;
  if (left >= 2) h ^= data[i + 1] << 8;
  if (left >= 1) h = Math.imul(h ^ data[i], M);
  h = Math.imul(h ^ (h >>> 13), M);
  return (h ^ (h >>> 15)) >>> 0;
}
