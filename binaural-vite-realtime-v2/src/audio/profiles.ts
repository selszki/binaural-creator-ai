import type { ActivityProfile, ActivityName } from "../types";

export const PROFILES: Record<ActivityName, ActivityProfile> = {
  sleep: {
    id: "sleep",
    label: "Sleep",
    description: "Delta-range binaural beats with slow ambient harmony.",
    bpmRange: [50, 70],
    defaultBpm: 60,
    key: "D",
    scale: "minor",
    chordProgressions: [
      ["i", "VI", "III", "VII"],
      ["i", "iv", "VI", "v"],
      ["i", "VII", "VI", "VII"],
    ],
    density: "low",
    drums: false,
    binauralTargetHz: { min: 0.5, max: 4, default: 2.5 },
  },
  study: {
    id: "study",
    label: "Study",
    description: "Alpha-range support with calm melody and gentle pulse.",
    bpmRange: [70, 95],
    defaultBpm: 84,
    key: "C",
    scale: "major",
    chordProgressions: [
      ["I", "V", "vi", "IV"],
      ["I", "IV", "V", "I"],
      ["vi", "IV", "I", "V"],
    ],
    density: "medium",
    drums: true,
    binauralTargetHz: { min: 8, max: 13, default: 10 },
  },
  workout: {
    id: "workout",
    label: "Workout",
    description: "Beta-range drive with drums, bass, and energetic motifs.",
    bpmRange: [120, 150],
    defaultBpm: 132,
    key: "E",
    scale: "mixolydian",
    chordProgressions: [
      ["I", "bVII", "IV", "I"],
      ["I", "V", "IV", "I"],
      ["I", "IV", "bVII", "IV"],
    ],
    density: "high",
    drums: true,
    binauralTargetHz: { min: 13, max: 30, default: 18 },
  },
  focus: {
    id: "focus",
    label: "Focus",
    description: "Gamma-range focus bed with structured arps and low distraction.",
    bpmRange: [90, 120],
    defaultBpm: 108,
    key: "A",
    scale: "dorian",
    chordProgressions: [
      ["i", "IV", "i", "VII"],
      ["i", "VII", "IV", "i"],
      ["i", "IV", "VII", "IV"],
    ],
    density: "medium",
    drums: true,
    binauralTargetHz: { min: 30, max: 50, default: 40 },
  },
  custom: {
    id: "custom",
    label: "Custom",
    description: "Custom profile derived from your prompt.",
    bpmRange: [60, 140],
    defaultBpm: 96,
    key: "C",
    scale: "minor",
    chordProgressions: [["i", "VI", "III", "VII"]],
    density: "medium",
    drums: true,
    binauralTargetHz: { min: 4, max: 20, default: 10 },
  },
};

export function getProfile(activity: ActivityName): ActivityProfile {
  return PROFILES[activity] ?? PROFILES.custom;
}
