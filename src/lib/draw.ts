export type DrawInput = {
  participants: string[];
  /** Наборы участников, которые не должны выпадать друг другу */
  exclusionSets: string[][];
  avoidMutualPairs: boolean;
};

export type DrawResult =
  | { ok: true; pairs: Map<string, string> }
  | { ok: false; reason: DrawFailure };

export type DrawFailure =
  | { kind: "too_few"; min: number }
  | { kind: "no_candidates"; participant: string }
  | { kind: "impossible" };

type Random = () => number;

function shuffle<T>(items: T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function buildForbidden(input: DrawInput): Map<string, Set<string>> {
  const forbidden = new Map<string, Set<string>>();
  for (const p of input.participants) forbidden.set(p, new Set([p]));
  for (const set of input.exclusionSets) {
    for (const a of set) {
      for (const b of set) forbidden.get(a)?.add(b);
    }
  }
  return forbidden;
}

function candidatesOf(input: DrawInput, forbidden: Map<string, Set<string>>) {
  const candidates = new Map<string, string[]>();
  for (const giver of input.participants) {
    const banned = forbidden.get(giver)!;
    candidates.set(
      giver,
      input.participants.filter((r) => !banned.has(r)),
    );
  }
  return candidates;
}

/** Проверка, что распределение вообще существует (паросочетание Куна) */
function hasPerfectMatching(
  givers: string[],
  candidates: Map<string, string[]>,
): boolean {
  const matchedGiver = new Map<string, string>();

  const tryAssign = (giver: string, visited: Set<string>): boolean => {
    for (const receiver of candidates.get(giver)!) {
      if (visited.has(receiver)) continue;
      visited.add(receiver);
      const current = matchedGiver.get(receiver);
      if (current === undefined || tryAssign(current, visited)) {
        matchedGiver.set(receiver, giver);
        return true;
      }
    }
    return false;
  };

  return givers.every((giver) => tryAssign(giver, new Set()));
}

export function draw(
  input: DrawInput,
  random: Random = Math.random,
  maxSteps = 200_000,
): DrawResult {
  const { participants, avoidMutualPairs } = input;
  const min = avoidMutualPairs ? 3 : 2;
  if (participants.length < min) {
    return { ok: false, reason: { kind: "too_few", min } };
  }

  const forbidden = buildForbidden(input);
  const candidates = candidatesOf(input, forbidden);

  for (const p of participants) {
    if (candidates.get(p)!.length === 0) {
      return { ok: false, reason: { kind: "no_candidates", participant: p } };
    }
  }
  if (!hasPerfectMatching(participants, candidates)) {
    return { ok: false, reason: { kind: "impossible" } };
  }

  // Самых ограниченных распределяем первыми: перебор с откатом сходится быстрее
  const givers = shuffle(participants, random).sort(
    (a, b) => candidates.get(a)!.length - candidates.get(b)!.length,
  );
  const pairs = new Map<string, string>();
  const taken = new Set<string>();
  let steps = 0;

  const assign = (index: number): boolean => {
    if (index === givers.length) return true;
    if (++steps > maxSteps) return false;
    const giver = givers[index];
    for (const receiver of shuffle(candidates.get(giver)!, random)) {
      if (taken.has(receiver)) continue;
      if (avoidMutualPairs && pairs.get(receiver) === giver) continue;
      pairs.set(giver, receiver);
      taken.add(receiver);
      if (assign(index + 1)) return true;
      pairs.delete(giver);
      taken.delete(receiver);
    }
    return false;
  };

  if (!assign(0)) {
    return { ok: false, reason: { kind: "impossible" } };
  }
  return { ok: true, pairs };
}
