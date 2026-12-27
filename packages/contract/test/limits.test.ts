import { describe, expect, it } from "vitest";
import { LIMIT_BOUNDS, resolveLimits, type LimitName } from "../src/index.js";

const names = Object.keys(LIMIT_BOUNDS) as LimitName[];

describe("resolveLimits", () => {
  it("uses the defaults when nothing is configured", () => {
    expect(resolveLimits()).toEqual({
      event_text_max_length: 256,
      event_list_max_items: 16,
      event_metrics_max_keys: 16,
    });
  });

  it.each(names)("enforces the hard bounds of %s", (name) => {
    const { min, max } = LIMIT_BOUNDS[name];
    expect(resolveLimits({ [name]: min })[name]).toBe(min);
    expect(resolveLimits({ [name]: max })[name]).toBe(max);
    for (const value of [min - 1, max + 1, min + 0.5, Number.NaN]) {
      expect(() => resolveLimits({ [name]: value })).toThrow(RangeError);
    }
  });
});
