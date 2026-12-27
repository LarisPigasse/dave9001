import { envelopeSchema } from "@dave9001/contract";
import { expect, it } from "vitest";
import { uuidv7 } from "../src/uuid.js";

it("creates valid UUIDv7 values, unique and ordered by time", () => {
  const ids = Array.from({ length: 256 }, (_, index) => uuidv7(1_700_000_000_000 + index));
  for (const id of ids) expect(envelopeSchema.shape.id.safeParse(id).success).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
  expect([...ids].sort()).toEqual(ids);
  expect(ids[0]?.replaceAll("-", "").slice(0, 12)).toBe((1_700_000_000_000).toString(16).padStart(12, "0"));
});
