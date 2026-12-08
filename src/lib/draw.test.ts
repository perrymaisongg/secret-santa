import { describe, expect, it } from "vitest";
import { draw, type DrawInput } from "./draw";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };
}

function expectValid(input: DrawInput, pairs: Map<string, string>) {
  const { participants, exclusionSets, avoidMutualPairs } = input;
  expect([...pairs.keys()].sort()).toEqual([...participants].sort());
  expect([...pairs.values()].sort()).toEqual([...participants].sort());
  for (const [giver, receiver] of pairs) {
    expect(receiver).not.toBe(giver);
    for (const set of exclusionSets) {
      expect(set.includes(giver) && set.includes(receiver)).toBe(false);
    }
    if (avoidMutualPairs) expect(pairs.get(receiver)).not.toBe(giver);
  }
}

describe("draw", () => {
  it("распределяет всех без самоназначений", () => {
    const input: DrawInput = {
      participants: ["a", "b", "c", "d", "e"],
      exclusionSets: [],
      avoidMutualPairs: false,
    };
    for (let seed = 1; seed <= 50; seed++) {
      const result = draw(input, seeded(seed));
      expect(result.ok).toBe(true);
      if (result.ok) expectValid(input, result.pairs);
    }
  });

  it("соблюдает ограничения и запрет взаимных пар", () => {
    const input: DrawInput = {
      participants: ["a", "b", "c", "d", "e", "f"],
      exclusionSets: [["a", "b"], ["c", "d", "e"]],
      avoidMutualPairs: true,
    };
    for (let seed = 1; seed <= 100; seed++) {
      const result = draw(input, seeded(seed));
      expect(result.ok).toBe(true);
      if (result.ok) expectValid(input, result.pairs);
    }
  });

  it("сообщает, что участников слишком мало", () => {
    expect(
      draw({ participants: ["a", "b"], exclusionSets: [], avoidMutualPairs: true }),
    ).toEqual({ ok: false, reason: { kind: "too_few", min: 3 } });
    expect(
      draw({ participants: ["a", "b"], exclusionSets: [], avoidMutualPairs: false }).ok,
    ).toBe(true);
  });

  it("находит участника без допустимых подопечных", () => {
    const result = draw({
      participants: ["a", "b", "c"],
      exclusionSets: [["a", "b", "c"]],
      avoidMutualPairs: false,
    });
    expect(result).toEqual({
      ok: false,
      reason: { kind: "no_candidates", participant: "a" },
    });
  });

  it("определяет невозможное распределение", () => {
    // a, b, c могут дарить только d — на всех не хватит
    const result = draw({
      participants: ["a", "b", "c", "d"],
      exclusionSets: [["a", "b", "c"]],
      avoidMutualPairs: false,
    });
    expect(result).toEqual({ ok: false, reason: { kind: "impossible" } });
  });

  it("учитывает запрет взаимных пар при поиске", () => {
    // Две пары a,b и c,d: без взаимных пар подходит только цикл из четырёх
    const input: DrawInput = {
      participants: ["a", "b", "c", "d"],
      exclusionSets: [["a", "b"], ["c", "d"]],
      avoidMutualPairs: true,
    };
    for (let seed = 1; seed <= 50; seed++) {
      const result = draw(input, seeded(seed));
      expect(result.ok).toBe(true);
      if (result.ok) expectValid(input, result.pairs);
    }

    // Паросочетание есть (a→c, c→a, b→d, d→b), но только с взаимными парами
    const impossible = draw({
      participants: ["a", "b", "c", "d"],
      exclusionSets: [["a", "b"], ["c", "d"], ["a", "d"], ["b", "c"]],
      avoidMutualPairs: true,
    });
    expect(impossible).toEqual({ ok: false, reason: { kind: "impossible" } });
  });
});
