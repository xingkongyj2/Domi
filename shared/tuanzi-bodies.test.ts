import { describe, expect, it } from "vitest";
import {
  freshTuanzi,
  isTuanziBody,
  mixTuanzi,
  tuanziBodyId,
  tuanziLook,
  tuanziVariantFromBodyId,
  TUANZI_BODY_IDS,
  TUANZI_COLORS,
  TUANZI_SHAPES,
  TUANZI_CHARMS,
  TUANZI_PRESETS,
} from "./tuanzi-bodies.ts";
import { botBodyId } from "./bot-body.ts";

describe("Domi mascot combinations", () => {
  it("keeps every preset and generated appearance valid in a saved or exported bot", () => {
    const all = TUANZI_BODY_IDS.filter((body) => body.startsWith("tuanzi-mix-"));
    expect(all).toHaveLength(TUANZI_COLORS.length * TUANZI_SHAPES.length * TUANZI_CHARMS.length * 2);
    expect(new Set(Object.values(TUANZI_PRESETS)).size).toBe(24);
    for (const key of Object.values(TUANZI_PRESETS)) expect(all).toContain(tuanziBodyId(key));
    for (const body of all) {
      expect(body).toMatch(/^[a-z0-9-]{1,40}$/);
      expect(botBodyId(body)).toBe(body);
      const look = tuanziLook(tuanziVariantFromBodyId(body));
      expect(tuanziBodyId(mixTuanzi(look))).toBe(body.endsWith("-fur") ? body : body + "-fur");
    }
    expect(isTuanziBody("tuanzi-mix-blue-spark-nope")).toBe(false);
    expect(isTuanziBody("tuanzi-mix-red-unknown-sprout")).toBe(false);
  });
  it("uses a single fur look for saved IDs with and without the suffix", () => {
    const legacy = "mix-yellow-mochi-plain";
    const fur = TUANZI_PRESETS.sun;
    expect(tuanziLook(legacy)).toEqual(tuanziLook(fur));
    expect(freshTuanzi([], undefined, () => 0)).toBe(fur);
    const next = freshTuanzi([tuanziBodyId(legacy)], undefined, () => 0);
    expect(next).toMatch(/-fur$/);
    expect(next).not.toBe(fur);
    expect(freshTuanzi([], legacy, () => 0)).toBe(next);
    expect(isTuanziBody(tuanziBodyId(fur) + "-fur")).toBe(false);
  });

  it("resolves all 90 saved looks and excludes their equivalents when shuffling", () => {
    const legacy = TUANZI_BODY_IDS.filter((body) => !body.startsWith("tuanzi-mix-"));
    expect(legacy).toHaveLength(90);
    const resolved = legacy.map((body) => mixTuanzi(tuanziLook(tuanziVariantFromBodyId(body))));
    expect(resolved[0]).toBe(TUANZI_PRESETS.sun);
    expect(resolved).toContain(TUANZI_PRESETS.recipes);
    expect(resolved).toContain(TUANZI_PRESETS.cinema);
    const next = freshTuanzi(legacy, undefined, () => 0);
    expect(resolved).not.toContain(next);
    expect(freshTuanzi(TUANZI_BODY_IDS, TUANZI_PRESETS.sun, () => 0)).not.toBe(TUANZI_PRESETS.sun);
  });
});
