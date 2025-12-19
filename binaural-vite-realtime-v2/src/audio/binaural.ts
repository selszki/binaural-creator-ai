import { clamp } from "../utils/prng";

export type BinauralMode = "add" | "split";

/**
 * Compute left/right frequencies for binaural beats.
 * - add: left = carrier, right = carrier + target
 * - split: left = carrier - target/2, right = carrier + target/2
 */
export function computeBinauralFrequencies(
  targetHz: number,
  carrierHz = 200,
  mode: BinauralMode = "split",
) {
  const safeTarget = clamp(targetHz, 0.5, 50);
  const safeCarrier = clamp(carrierHz, 120, 280);

  if (mode === "add") {
    return { leftHz: safeCarrier, rightHz: safeCarrier + safeTarget, targetHz: safeTarget, carrierHz: safeCarrier };
  }

  return {
    leftHz: safeCarrier - safeTarget / 2,
    rightHz: safeCarrier + safeTarget / 2,
    targetHz: safeTarget,
    carrierHz: safeCarrier,
  };
}
