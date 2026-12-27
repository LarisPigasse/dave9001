/** Default value and hard bounds of a configurable quantity. Bounds are not configurable. */
export interface Bounds {
  readonly default: number;
  readonly min: number;
  readonly max: number;
}

/** Fills in the defaults and rejects any value outside its hard bounds. */
export function resolveBounded<Name extends string>(
  bounds: Record<Name, Bounds>,
  overrides: Partial<Record<Name, number>> = {},
): Record<Name, number> {
  const resolved = {} as Record<Name, number>;
  for (const name of Object.keys(bounds) as Name[]) {
    const { default: fallback, min, max } = bounds[name];
    const value = overrides[name] ?? fallback;
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new RangeError(`${name} must be an integer between ${min} and ${max}, got ${value}`);
    }
    resolved[name] = value;
  }
  return resolved;
}

export const LIMIT_BOUNDS = {
  event_text_max_length: { default: 256, min: 64, max: 1024 },
  event_list_max_items: { default: 16, min: 4, max: 64 },
  event_metrics_max_keys: { default: 16, min: 4, max: 64 },
} as const;

export type LimitName = keyof typeof LIMIT_BOUNDS;
export type ContractLimits = Record<LimitName, number>;

export function resolveLimits(overrides: Partial<ContractLimits> = {}): ContractLimits {
  return resolveBounded(LIMIT_BOUNDS, overrides);
}
