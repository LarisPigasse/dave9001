/** Default value and hard bounds of each configurable limit. Bounds are not configurable. */
export const LIMIT_BOUNDS = {
  event_text_max_length: { default: 256, min: 64, max: 1024 },
  event_list_max_items: { default: 16, min: 4, max: 64 },
  event_metrics_max_keys: { default: 16, min: 4, max: 64 },
} as const;

export type LimitName = keyof typeof LIMIT_BOUNDS;
export type ContractLimits = Record<LimitName, number>;

/** Fills in the defaults and rejects any value outside its hard bounds. */
export function resolveLimits(overrides: Partial<ContractLimits> = {}): ContractLimits {
  const resolve = (name: LimitName): number => {
    const { default: fallback, min, max } = LIMIT_BOUNDS[name];
    const value = overrides[name] ?? fallback;
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new RangeError(`${name} must be an integer between ${min} and ${max}, got ${value}`);
    }
    return value;
  };

  return {
    event_text_max_length: resolve("event_text_max_length"),
    event_list_max_items: resolve("event_list_max_items"),
    event_metrics_max_keys: resolve("event_metrics_max_keys"),
  };
}
