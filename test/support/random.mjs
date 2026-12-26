// Random input that is the same in every run: a failure names its seed, and that seed brings
// the failure back.

/** Mulberry32: small, and good enough to mix characters. */
export const randomFrom = (seed) => {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const below = (n) => Math.floor(next() * n);
  const pick = (list) => list[below(list.length)];
  const some = (max, make) => Array.from({ length: below(max + 1) }, () => make());
  const shuffled = (list) =>
    list
      .map((item) => [next(), item])
      .sort(([a], [b]) => a - b)
      .map(([, item]) => item);
  return { below, pick, some, shuffled };
};

/** Runs a check with many seeds, and says which one failed. */
export const always = (times, check) => {
  for (let seed = 1; seed <= times; seed += 1) {
    try {
      check(randomFrom(seed));
    } catch (error) {
      error.message = `seed ${seed}: ${error.message}`;
      throw error;
    }
  }
};
