/**
 * Returns the candidate that `word` was most likely meant to be. Short words
 * allow one mistake, because most other short words are only two away.
 */
export function closest(word: string, candidates: Iterable<string>): string | undefined {
  const target = word.toLowerCase();
  let best: string | undefined;
  let bestDistance = 3;
  for (const candidate of candidates) {
    const limit = Math.min(
      bestDistance - 1,
      Math.floor(Math.max(word.length, candidate.length) / 3),
    );
    const distance = editDistance(target, candidate.toLowerCase(), limit);
    if (distance <= limit) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Counts the insertions, deletions, substitutions, and adjacent swaps between
 * two words, and gives up with `Infinity` above `limit`.
 */
function editDistance(left: string, right: string, limit: number): number {
  if (Math.abs(left.length - right.length) > limit) {
    return Infinity;
  }
  let start = 0;
  while (start < left.length && left[start] === right[start]) {
    start += 1;
  }
  const from = left.slice(start);
  const to = right.slice(start);
  if (from === "" || to === "") {
    return from.length + to.length;
  }
  if (limit === 0) {
    return Infinity;
  }
  const isSwap = from[0] === to[1] && from[1] === to[0];
  return (
    1 +
    Math.min(
      editDistance(from.slice(1), to, limit - 1),
      editDistance(from, to.slice(1), limit - 1),
      editDistance(from.slice(1), to.slice(1), limit - 1),
      isSwap ? editDistance(from.slice(2), to.slice(2), limit - 1) : Infinity,
    )
  );
}
