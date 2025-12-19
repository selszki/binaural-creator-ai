import type { ActivityProfile } from "../types";
import { mulberry32, pick, clamp } from "../utils/prng";

export type SectionName = "intro" | "groove" | "breakdown" | "return";

export interface SectionPlan {
  name: SectionName;
  bars: number;
  drumsOn: boolean;
  arpOn: boolean;
  bassOn: boolean;
  padBrightness: [number, number]; // filter cutoff Hz range for this section
  reverbWet: [number, number];
  arpBrightness: [number, number];
}

/**
 * CompositionPlan is a deterministic "control plan" for real-time synthesis.
 * It intentionally avoids samples: Tone.js synths render everything on the fly.
 */
export interface CompositionPlan {
  bpm: number;
  key: string;
  scale: ActivityProfile["scale"];
  progression: string[];
  arpeggioPattern: number[];
  drumPattern: { kick: boolean[]; snare: boolean[]; hat: boolean[] };

  // Musicality improvements
  swing: number; // 0..1
  swingSubdivision: "8n" | "16n";
  humanizeMs: number; // timing jitter window
  velJitter: number; // 0..1

  // Motifs: scale-degree offsets per 16th step; null = rest
  motifA: Array<number | null>;
  motifB: Array<number | null>;
  phraseMap: Array<"A" | "A'" | "B">; // per-bar mapping

  sections: SectionPlan[];
}

function makeMotifs(profile: ActivityProfile, rand: () => number) {
  // Motifs are small and repetitive by design; variation comes from phraseMap + transposition/humanization.
  const A: Array<number | null>[] = [
    [0, null, 2, null, 4, null, 2, null, 0, null, 2, null, 4, null, 6, null],
    [0, 2, null, 4, 2, null, 0, null, 2, 4, null, 2, 0, null, 2, null],
    [0, null, 3, null, 5, null, 3, null, 0, null, 3, null, 5, null, 7, null],
  ];
  const B: Array<number | null>[] = [
    [0, null, 4, null, 2, null, 6, null, 4, null, 2, null, 0, null, 2, null],
    [0, 2, 4, null, 2, null, 0, null, 2, 5, 4, null, 2, null, 0, null],
    [0, null, 2, null, 5, null, 4, null, 2, null, 0, null, 2, null, 4, null],
  ];

  // Sleep should be less "note-y"
  const thinning = profile.id === "sleep" ? 0.5 : profile.id === "focus" ? 0.25 : 0.15;

  const motifA = pick(rand, A).map((v) => (v === null ? null : (rand() < thinning ? null : v)));
  const motifB = pick(rand, B).map((v) => (v === null ? null : (rand() < thinning ? null : v)));
  return { motifA, motifB };
}

function makePhraseMap(rand: () => number) {
  // 8-bar phrase map, then repeats
  const candidates: Array<Array<"A" | "A'" | "B">> = [
    ["A", "A'", "B", "A", "A", "B", "A'", "A"],
    ["A", "A", "B", "A'", "A", "B", "A", "A'"],
    ["A", "B", "A'", "A", "A", "B", "A", "A"],
  ];
  return pick(rand, candidates);
}

function makeSections(profile: ActivityProfile, rand: () => number): SectionPlan[] {
  // Lightweight arrangement: intro → groove → breakdown → return
  const introBars = profile.id === "sleep" ? 4 : profile.id === "workout" ? 2 : 2;
  const grooveBars = profile.id === "sleep" ? 8 : profile.id === "workout" ? 10 : 8;
  const breakdownBars = profile.id === "sleep" ? 4 : 4;
  const returnBars = profile.id === "sleep" ? 8 : profile.id === "workout" ? 10 : 8;

  const base = (a: number, b: number) => [a, b] as [number, number];

  const sleepPad = base(250, 650);
  const focusPad = base(350, 950);
  const studyPad = base(450, 1100);
  const workoutPad = base(700, 1600);

  const pad =
    profile.id === "sleep"
      ? sleepPad
      : profile.id === "focus"
        ? focusPad
        : profile.id === "workout"
          ? workoutPad
          : studyPad;

  const wetBase = profile.id === "sleep" ? base(0.18, 0.28) : base(0.08, 0.16);
  const arpBright =
    profile.id === "sleep" ? base(600, 900) : profile.id === "workout" ? base(900, 2400) : base(700, 1600);

  // small randomness per run
  const wobble = (x: [number, number]) =>
    base(Math.max(80, x[0] * (0.9 + rand() * 0.2)), Math.max(x[0] + 120, x[1] * (0.9 + rand() * 0.2)));

  return [
    {
      name: "intro",
      bars: introBars,
      drumsOn: profile.drums && profile.id !== "sleep" && profile.id !== "focus" ? rand() < 0.6 : false,
      arpOn: profile.id !== "sleep",
      bassOn: profile.id === "workout" || profile.id === "study" || profile.id === "focus",
      padBrightness: wobble(pad),
      reverbWet: wobble(wetBase),
      arpBrightness: wobble(arpBright),
    },
    {
      name: "groove",
      bars: grooveBars,
      drumsOn: profile.drums && profile.id !== "sleep" && !(profile.id === "focus" && rand() < 0.6),
      arpOn: profile.id !== "sleep",
      bassOn: profile.id !== "sleep",
      padBrightness: wobble([pad[0] * 1.1, pad[1] * 1.25]),
      reverbWet: wobble([wetBase[0] * 0.9, wetBase[1] * 0.95]),
      arpBrightness: wobble([arpBright[0] * 1.1, arpBright[1] * 1.2]),
    },
    {
      name: "breakdown",
      bars: breakdownBars,
      drumsOn: false,
      arpOn: profile.id !== "sleep",
      bassOn: profile.id === "workout" ? rand() < 0.4 : profile.id !== "sleep",
      padBrightness: wobble([pad[0] * 0.85, pad[1] * 0.95]),
      reverbWet: wobble([wetBase[0] * 1.2, wetBase[1] * 1.35]),
      arpBrightness: wobble([arpBright[0] * 0.85, arpBright[1] * 0.95]),
    },
    {
      name: "return",
      bars: returnBars,
      drumsOn: profile.drums && profile.id !== "sleep" && !(profile.id === "focus" && rand() < 0.4),
      arpOn: profile.id !== "sleep",
      bassOn: profile.id !== "sleep",
      padBrightness: wobble([pad[0] * 1.15, pad[1] * 1.35]),
      reverbWet: wobble([wetBase[0] * 0.9, wetBase[1] * 1.0]),
      arpBrightness: wobble([arpBright[0] * 1.15, arpBright[1] * 1.3]),
    },
  ];
}

export function createCompositionPlan(profile: ActivityProfile, seed: number): CompositionPlan {
  const rand = mulberry32(seed);

  const bpm = Math.round(profile.bpmRange[0] + rand() * (profile.bpmRange[1] - profile.bpmRange[0]));
  const progression = pick(rand, profile.chordProgressions);

  const patterns: number[][] = [
    [0, 2, 4, 2, 0, 2, 4, 6, 4, 2, 0, 2, 4, 2, 0, 2],
    [0, 3, 5, 3, 0, 3, 5, 7, 5, 3, 0, 3, 5, 3, 0, 3],
    [0, 2, 0, 4, 2, 5, 4, 7, 4, 2, 0, 2, 4, 5, 2, 0],
  ];
  const arpeggioPattern = pick(rand, patterns);

  const empty = Array.from({ length: 16 }, () => false);

  const drumPresets = [
    {
      kick: [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
      snare: [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
      hat: [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true],
    },
    {
      kick: [true, false, false, true, false, false, true, false, true, false, false, true, false, false, true, false],
      snare: [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false],
      hat: [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
    },
    {
      kick: [true, false, false, false, false, false, true, false, true, false, false, false, false, false, true, false],
      snare: [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
      hat: [true, true, false, true, true, true, false, true, true, true, false, true, true, true, false, true],
    },
  ];

  const drumPattern = profile.drums ? pick(rand, drumPresets) : { kick: empty, snare: empty, hat: empty };

  const swing =
    profile.id === "workout" ? 0.18 : profile.id === "study" ? 0.12 : profile.id === "focus" ? 0.06 : 0.0;

  const swingSubdivision: "8n" | "16n" = profile.id === "workout" ? "8n" : "16n";

  const humanizeMs = profile.id === "sleep" ? 22 : profile.id === "workout" ? 10 : 14;

  const velJitter = profile.id === "sleep" ? 0.18 : profile.id === "workout" ? 0.12 : 0.14;

  const { motifA, motifB } = makeMotifs(profile, rand);
  const phraseMap = makePhraseMap(rand);
  const sections = makeSections(profile, rand);

  return {
    bpm,
    key: profile.key,
    scale: profile.scale,
    progression,
    arpeggioPattern,
    drumPattern,
    swing: clamp(swing, 0, 0.35),
    swingSubdivision,
    humanizeMs,
    velJitter,
    motifA,
    motifB,
    phraseMap,
    sections,
  };
}
