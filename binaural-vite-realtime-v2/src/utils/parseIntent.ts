import type { ActivityName, Intent } from "../types";
import { clamp } from "./prng";

const ACTIVITY_ALIASES: Record<string, ActivityName> = {
  sleep: "sleep",
  sleeping: "sleep",
  rest: "sleep",
  nap: "sleep",
  study: "study",
  studying: "study",
  learn: "study",
  workout: "workout",
  gym: "workout",
  run: "workout",
  running: "workout",
  focus: "focus",
  deep: "focus",
  "deep work": "focus",
};

export function parseIntent(text: string): Intent {
  const t = text.trim().toLowerCase();

  let activity: ActivityName = "custom";
  for (const [k, v] of Object.entries(ACTIVITY_ALIASES)) {
    if (t.includes(k)) {
      activity = v;
      break;
    }
  }

  // duration: "45 min", "for 30 minutes", "1 hour"
  let durationMinutes = 15;
  const minMatch = t.match(/(\d{1,3})\s*(min|mins|minute|minutes)\b/);
  const hourMatch = t.match(/(\d{1,2})\s*(hr|hrs|hour|hours)\b/);
  if (hourMatch) durationMinutes = parseInt(hourMatch[1], 10) * 60;
  else if (minMatch) durationMinutes = parseInt(minMatch[1], 10);

  durationMinutes = clamp(durationMinutes, 5, 120);

  const noDrums = /\b(no drums|without drums|no percussion)\b/.test(t);

  let energyHint: Intent["energyHint"] = "neutral";
  if (/\b(energetic|upbeat|hard|intense|pump)\b/.test(t)) energyHint = "energetic";
  if (/\b(calm|soft|gentle|ambient|relax)\b/.test(t)) energyHint = "calm";

  // optional targetHz: "10hz" or "target 2.5 hz"
  let targetHz: number | undefined;
  const hzMatch = t.match(/(\d{1,2}(?:\.\d{1,2})?)\s*hz\b/);
  if (hzMatch) targetHz = parseFloat(hzMatch[1]);

  return { activity, durationMinutes, noDrums, energyHint, targetHz };
}
