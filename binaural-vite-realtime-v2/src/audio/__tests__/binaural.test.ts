import { describe, expect, it } from "vitest";
import { computeBinauralFrequencies } from "../binaural";

describe("binaural frequencies", () => {
  it("split mode difference equals target", () => {
    const { leftHz, rightHz, targetHz } = computeBinauralFrequencies(10, 200, "split");
    expect(Number((rightHz - leftHz).toFixed(6))).toBe(Number(targetHz.toFixed(6)));
  });

  it("add mode difference equals target", () => {
    const { leftHz, rightHz, targetHz } = computeBinauralFrequencies(2.5, 180, "add");
    expect(Number((rightHz - leftHz).toFixed(6))).toBe(Number(targetHz.toFixed(6)));
  });

  it("clamps targetHz to safe range", () => {
    const { targetHz } = computeBinauralFrequencies(200, 200, "split");
    expect(targetHz).toBeLessThanOrEqual(50);
  });
});
