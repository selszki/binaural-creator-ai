export type ActivityName = "sleep" | "study" | "workout" | "focus" | "custom";

export type AppStatus = "idle" | "needsAudio" | "generating" | "ready" | "playing" | "paused" | "error";

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  ts: number;
}

export interface ActivityProfile {
  id: ActivityName;
  label: string;
  description: string;
  bpmRange: [number, number];
  defaultBpm: number;
  key: string; // e.g. "C"
  scale: "major" | "minor" | "dorian" | "mixolydian";
  chordProgressions: string[][]; // e.g. [["i","VI","III","VII"], ...]
  density: "low" | "medium" | "high";
  drums: boolean;
  binauralTargetHz: { min: number; max: number; default: number };
}

export interface GenerationOptions {
  durationMinutes: number;
  seed: number;
  targetHz?: number;
  noDrums?: boolean;
}

export interface Intent {
  activity: ActivityName;
  durationMinutes: number;
  noDrums: boolean;
  energyHint: "calm" | "neutral" | "energetic";
  targetHz?: number;
}
