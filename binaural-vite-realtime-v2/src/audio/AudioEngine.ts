import * as Tone from "tone";
import type { ActivityProfile, GenerationOptions } from "../types";
import { clamp, mulberry32 } from "../utils/prng";
import { createCompositionPlan } from "./composer";
import { computeBinauralFrequencies } from "./binaural";

export type EngineState = "idle" | "ready" | "playing" | "paused" | "stopped" | "error";

export interface TrackHandle {
  id: string;
  profileId: string;
  seed: number;
  bpm: number;
  targetHz: number;
  carrierHz: number;
  createdAt: number;
}

export class AudioEngine {
  private state: EngineState = "idle";

  private masterGain?: Tone.Gain;
  private limiter?: Tone.Limiter;

  private musicBus?: Tone.Gain;
  private binauralBus?: Tone.Gain;

  // Per-layer buses (for arrangement toggles)
  private padBus?: Tone.Gain;
  private arpBus?: Tone.Gain;
  private bassBus?: Tone.Gain;
  private drumBus?: Tone.Gain;
  private textureBus?: Tone.Gain;

  // Filters for evolving automation
  private padFilter?: Tone.Filter;
  private arpFilter?: Tone.Filter;

  private binauralLeft?: Tone.Oscillator;
  private binauralRight?: Tone.Oscillator;
  private binauralLeftPan?: Tone.Panner;
  private binauralRightPan?: Tone.Panner;

  // instruments
  private pad?: Tone.PolySynth;
  private arp?: Tone.Synth;
  private bass?: Tone.MonoSynth;

  // Drums (synth layers, no samples)
  private kickBody?: Tone.MembraneSynth;
  private kickClick?: Tone.Synth;
  private snareNoise?: Tone.NoiseSynth;
  private snareTone?: Tone.Synth;
  private hat?: Tone.MetalSynth;

  // Texture layer (noise bed, very subtle)
  private texture?: Tone.Noise;
  private textureFilter?: Tone.Filter;

  private reverb?: Tone.Reverb;
  private delay?: Tone.FeedbackDelay;

  private disposables: Tone.ToneAudioNode[] = [];
  private loops: Tone.Loop[] = [];

  private current?: TrackHandle;

  async initAudio(): Promise<void> {
    // Must be called from user gesture
    await Tone.start();
    if (Tone.getContext().state !== "running") {
      await Tone.getContext().resume();
    }
  }

  getState() {
    return this.state;
  }

  getCurrent() {
    return this.current;
  }

  /**
   * Generates and wires a real-time composition graph.
   * This does NOT auto-play; call play() after generation.
   */
  async generateTrack(profile: ActivityProfile, options: GenerationOptions): Promise<TrackHandle> {
    this.stop();
    this.disposeGraph();

    this.state = "idle";

    // Safety defaults
    const durationMinutes = clamp(options.durationMinutes ?? 15, 5, 120);
    const seed = options.seed ?? Math.floor(Math.random() * 1e9);
    const targetHz = options.targetHz ?? profile.binauralTargetHz.default;
    const noDrums = options.noDrums ?? false;

    // Build graph
    this.masterGain = new Tone.Gain(0.6).toDestination();
    this.limiter = new Tone.Limiter(-1).connect(this.masterGain);

    this.musicBus = new Tone.Gain(1.0).connect(this.limiter);
    this.binauralBus = new Tone.Gain(0.15).connect(this.limiter);

    // Layer buses
    this.padBus = new Tone.Gain(1.0).connect(this.musicBus);
    this.arpBus = new Tone.Gain(profile.id === "sleep" ? 0.35 : 1.0).connect(this.musicBus);
    this.bassBus = new Tone.Gain(profile.id === "sleep" ? 0.0 : 1.0).connect(this.musicBus);
    this.drumBus = new Tone.Gain(profile.drums && !noDrums ? 1.0 : 0.0).connect(this.musicBus);
    this.textureBus = new Tone.Gain(profile.id === "sleep" || profile.id === "focus" ? 0.18 : 0.08).connect(this.musicBus);

    // FX (sends)
    this.reverb = new Tone.Reverb({
      decay: profile.id === "sleep" ? 8 : 4,
      wet: profile.id === "workout" ? 0.08 : 0.18,
    }).connect(this.padBus);

    this.delay = new Tone.FeedbackDelay({
      delayTime: "8n",
      feedback: 0.22,
      wet: profile.id === "focus" ? 0.12 : 0.06,
    }).connect(this.arpBus);

    // Filters for automation
    this.padFilter = new Tone.Filter({ type: "lowpass", frequency: profile.id === "workout" ? 1200 : 700, Q: 0.7 }).connect(this.reverb);
    this.arpFilter = new Tone.Filter({ type: "lowpass", frequency: profile.id === "workout" ? 1800 : 1100, Q: 0.9 }).connect(this.delay);

    this.trackDisposable(
      this.masterGain,
      this.limiter,
      this.musicBus,
      this.binauralBus,
      this.padBus,
      this.arpBus,
      this.bassBus,
      this.drumBus,
      this.textureBus,
      this.reverb,
      this.delay,
      this.padFilter,
      this.arpFilter,
    );

    // Instruments
    this.pad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "sine" },
      envelope: { attack: 1.2, decay: 0.2, sustain: 0.85, release: 2.8 },
    }).connect(this.padFilter);

    this.arp = new Tone.Synth({
      oscillator: { type: profile.id === "workout" ? "sawtooth" : "triangle" },
      envelope: { attack: 0.01, decay: 0.12, sustain: 0.12, release: 0.22 },
    }).connect(this.arpFilter);

    this.bass = new Tone.MonoSynth({
      oscillator: { type: "square" },
      filter: { Q: 1.5, type: "lowpass", rolloff: -24 },
      envelope: { attack: 0.01, decay: 0.2, sustain: 0.55, release: 0.45 },
      filterEnvelope: {
        attack: 0.01,
        decay: 0.2,
        sustain: 0.2,
        release: 0.3,
        baseFrequency: 70,
        octaves: 3,
      },
    }).connect(this.bassBus);

    this.trackDisposable(this.pad, this.arp, this.bass);

    // Drums: layered kick/snare, synth hats
    if (profile.drums && !noDrums) {
      this.kickBody = new Tone.MembraneSynth({
        pitchDecay: 0.02,
        octaves: 6,
        envelope: { attack: 0.001, decay: 0.32, sustain: 0 },
      }).connect(this.drumBus);

      this.kickClick = new Tone.Synth({
        oscillator: { type: "triangle" },
        envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 },
      }).connect(this.drumBus);

      this.snareNoise = new Tone.NoiseSynth({
        envelope: { attack: 0.001, decay: 0.14, sustain: 0 },
      }).connect(this.drumBus);

      this.snareTone = new Tone.Synth({
        oscillator: { type: "sine" },
        envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.01 },
      }).connect(this.drumBus);

      this.hat = new Tone.MetalSynth({
        frequency: 250,
        envelope: { attack: 0.001, decay: 0.07, release: 0.01 },
        harmonicity: 5.1,
        modulationIndex: 32,
        resonance: 4000,
      }).connect(this.drumBus);

      this.trackDisposable(this.kickBody, this.kickClick, this.snareNoise, this.snareTone, this.hat);
    }

    // Texture (subtle noise bed)
    this.texture = new Tone.Noise("pink");
    this.textureFilter = new Tone.Filter({
      type: "bandpass",
      frequency: profile.id === "sleep" ? 220 : 360,
      Q: 0.6,
    }).connect(this.textureBus);
    this.texture.connect(this.textureFilter);
    this.texture.start();
    this.trackDisposable(this.texture, this.textureFilter);

    // Binaural layer (stereo separated)
    const { leftHz, rightHz, carrierHz } = computeBinauralFrequencies(targetHz, 200, "split");
    this.binauralLeft = new Tone.Oscillator(leftHz, "sine");
    this.binauralRight = new Tone.Oscillator(rightHz, "sine");

    this.binauralLeftPan = new Tone.Panner(-1).connect(this.binauralBus);
    this.binauralRightPan = new Tone.Panner(1).connect(this.binauralBus);

    this.binauralLeft.connect(this.binauralLeftPan);
    this.binauralRight.connect(this.binauralRightPan);

    this.trackDisposable(this.binauralLeft, this.binauralRight, this.binauralLeftPan, this.binauralRightPan);

    // Composition plan (now includes swing/humanize/sections/motifs)
    const plan = createCompositionPlan(profile, seed);
    Tone.Transport.bpm.value = plan.bpm;
    Tone.Transport.timeSignature = [4, 4];
    Tone.Transport.swing = plan.swing;
    Tone.Transport.swingSubdivision = plan.swingSubdivision;

    const rand = mulberry32(seed);

    // Basic chord mapping helper (roman -> scale degrees)
    const romanToDegrees: Record<string, number[]> = {
      I: [0, 2, 4],
      ii: [1, 3, 5],
      iii: [2, 4, 6],
      IV: [3, 5, 0],
      V: [4, 6, 1],
      vi: [5, 0, 2],
      vii: [6, 1, 3],
      i: [0, 2, 4],
      iv: [3, 5, 0],
      v: [4, 6, 1],
      VI: [5, 0, 2],
      VII: [6, 1, 3],
      bVII: [6, 1, 3],
      III: [2, 4, 6],
    };

    // Scale in semitone steps relative to key
    const scales: Record<ActivityProfile["scale"], number[]> = {
      major: [0, 2, 4, 5, 7, 9, 11],
      minor: [0, 2, 3, 5, 7, 8, 10],
      dorian: [0, 2, 3, 5, 7, 9, 10],
      mixolydian: [0, 2, 4, 5, 7, 9, 10],
    };

    const keyToMidi: Record<string, number> = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71 };

    const rootMidi = keyToMidi[plan.key] ?? 60;
    const scaleSteps = scales[plan.scale];

    const degreeToMidi = (degree: number, octaveOffset: number) =>
      rootMidi + scaleSteps[((degree % 7) + 7) % 7] + octaveOffset * 12;

    const toNote = (midi: number) => Tone.Frequency(midi, "midi").toNote();

    // Voice-leading chord voicings (simple but effective)
    const buildVoicedChord = (roman: string, prev: number[] | null): number[] => {
      const degs = romanToDegrees[roman] ?? [0, 2, 4];
      const addSeventh = profile.id !== "workout" ? rand() < 0.35 : rand() < 0.2;
      const chordDegs = addSeventh ? [...degs, (degs[0] + 6) % 7] : [...degs];

      // Start in a comfortable pad register
      let base = chordDegs.map((d, i) => {
        const octave = profile.id === "sleep" ? 0 : 1; // sleep lower, others slightly higher
        let m = degreeToMidi(d, octave);
        // Open voicing: occasionally lift inner voices
        if (i === 1 && rand() < 0.6) m += 12;
        if (i === 2 && rand() < 0.4) m += 12;
        return m;
      });

      // Inversions: rotate
      const rot = rand() < 0.5 ? 0 : rand() < 0.8 ? 1 : 2;
      for (let i = 0; i < rot; i++) {
        const x = base.shift()!;
        base.push(x + 12);
      }

      // Voice lead toward prev
      if (prev && prev.length === base.length) {
        base = base.map((m, i) => {
          let best = m;
          while (best - prev[i] > 6) best -= 12;
          while (prev[i] - best > 6) best += 12;
          if (Math.abs(best - prev[i]) < 1 && rand() < 0.4) best += 12;
          return best;
        });
      }

      base.sort((a, b) => a - b);

      // Gentle spacing fix
      for (let i = 1; i < base.length; i++) {
        if (base[i] - base[i - 1] < 3) base[i] += 12;
      }

      return base;
    };

    // Humanization helpers
    const humanizeTime = (time: number) => time + ((rand() - 0.5) * plan.humanizeMs) / 1000;
    const jitterVel = (baseVel: number) => clamp(baseVel * (1 + (rand() - 0.5) * plan.velJitter), 0.01, 1);

    const barsToSeconds = (bars: number, bpm: number) => (bars * 4 * 60) / bpm; // 4/4
    const secondsPerBar = barsToSeconds(1, plan.bpm);

    // Session timer loop: loop at duration boundary
    const sessionSeconds = durationMinutes * 60;
    Tone.Transport.loop = true;
    Tone.Transport.loopStart = 0;
    Tone.Transport.loopEnd = sessionSeconds;

    // Arrangement scheduling (repeats within the Transport loop)
    let cursorBars = 0;
    for (const sec of plan.sections) {
      const secStartSeconds = barsToSeconds(cursorBars, plan.bpm);
      Tone.Transport.schedule((time) => {
        // Toggle layer buses
        this.drumBus?.gain.rampTo(sec.drumsOn ? 1.0 : 0.0, 0.15);
        this.arpBus?.gain.rampTo(sec.arpOn ? (profile.id === "sleep" ? 0.35 : 1.0) : 0.0, 0.15);
        this.bassBus?.gain.rampTo(sec.bassOn ? 1.0 : 0.0, 0.15);

        // Automate filters and FX
        if (this.padFilter) {
          this.padFilter.frequency.cancelAndHoldAtTime(time);
          this.padFilter.frequency.setValueAtTime(sec.padBrightness[0], time);
          this.padFilter.frequency.rampTo(sec.padBrightness[1], sec.bars * secondsPerBar * 0.8);
        }
        if (this.arpFilter) {
          this.arpFilter.frequency.cancelAndHoldAtTime(time);
          this.arpFilter.frequency.setValueAtTime(sec.arpBrightness[0], time);
          this.arpFilter.frequency.rampTo(sec.arpBrightness[1], sec.bars * secondsPerBar * 0.8);
        }
        if (this.reverb) {
          this.reverb.wet.cancelAndHoldAtTime(time);
          this.reverb.wet.setValueAtTime(sec.reverbWet[0], time);
          this.reverb.wet.rampTo(sec.reverbWet[1], sec.bars * secondsPerBar * 0.8);
        }
      }, secStartSeconds);

      cursorBars += sec.bars;
    }

    // Start oscillators (kept running; gated by bus gain/intensity)
    this.binauralLeft?.start();
    this.binauralRight?.start();

    // --- Musical loops ---

    // Pad: chord every bar (sleep every 2 bars)
    const chordEveryBars = profile.id === "sleep" ? 2 : 1;
    let prevChord: number[] | null = null;

    const chordLoop = new Tone.Loop((time) => {
      const barIndex = Math.floor(Tone.Transport.seconds / secondsPerBar);
      const idx = Math.floor(barIndex / chordEveryBars) % plan.progression.length;
      const roman = plan.progression[idx];

      const voiced = buildVoicedChord(roman, prevChord);
      prevChord = voiced;

      const notes = voiced.map(toNote);
      const vel = profile.id === "sleep" ? 0.32 : profile.id === "workout" ? 0.38 : 0.35;

      this.pad?.triggerAttackRelease(notes, chordEveryBars === 2 ? "2m" : "1m", humanizeTime(time), jitterVel(vel));
    }, "1m");
    this.trackLoop(chordLoop);

    // Motif-based arp/melody: uses phraseMap A/A'/B across bars
    const motifLoop = new Tone.Loop((time) => {
      const step = Math.floor((Tone.Transport.ticks / Tone.Time("16n").toTicks()) % 16);
      const barIndex = Math.floor(Tone.Transport.seconds / secondsPerBar);

      // Which chord for tonal center
      const roman = plan.progression[barIndex % plan.progression.length];
      const chordDegs = romanToDegrees[roman] ?? [0, 2, 4];

      // Phrase selection
      const phrase = plan.phraseMap[barIndex % plan.phraseMap.length];
      const baseMotif = phrase === "B" ? plan.motifB : plan.motifA;
      let degreeOffset = baseMotif[step];

      if (degreeOffset === null) return;

      // A' variation: slight transposition or note skipping
      if (phrase === "A'" && rand() < 0.35) degreeOffset = (degreeOffset + 2) % 7;
      if (phrase === "A'" && rand() < 0.15) return;

      // Anchor motif around the chord root degree
      const chordRoot = chordDegs[0] % 7;
      const degree = (chordRoot + degreeOffset) % 7;

      const octave = profile.id === "sleep" ? 0 : profile.id === "workout" ? 1 : 0;
      const midi = degreeToMidi(degree, octave) + (rand() < 0.06 ? 12 : 0);
      const note = toNote(midi);

      const velBase = profile.id === "sleep" ? 0.06 : profile.id === "workout" ? 0.16 : 0.11;
      this.arp?.triggerAttackRelease(note, "16n", humanizeTime(time), jitterVel(velBase));
    }, "16n");
    this.trackLoop(motifLoop);

    // Bass: groove + occasional rests
    const bassLoop = new Tone.Loop((time) => {
      if (profile.id === "sleep") return;

      const barIndex = Math.floor(Tone.Transport.seconds / secondsPerBar);
      const roman = plan.progression[barIndex % plan.progression.length];
      const degs = romanToDegrees[roman] ?? [0, 2, 4];
      const degree = degs[0] % 7;

      if (profile.id !== "workout" && rand() < 0.12) return;

      const midi = degreeToMidi(degree, -1); // bass register
      const note = toNote(midi);
      const vel = profile.id === "workout" ? 0.42 : 0.22;

      this.bass?.triggerAttackRelease(note, "8n", humanizeTime(time), jitterVel(vel));
    }, "4n");
    this.trackLoop(bassLoop);

    // Drums: 16-step sequencer with velocity variation
    if (this.kickBody && this.kickClick && this.snareNoise && this.snareTone && this.hat) {
      const drumLoop = new Tone.Loop((time) => {
        const step = Math.floor((Tone.Transport.ticks / Tone.Time("16n").toTicks()) % 16);
        const t = humanizeTime(time);

        if (plan.drumPattern.kick[step]) {
          const v = jitterVel(0.9);
          this.kickBody!.triggerAttackRelease("C1", "16n", t, v);
          if (rand() < 0.85) this.kickClick!.triggerAttackRelease("C3", "32n", t, jitterVel(0.12));
        }
        if (plan.drumPattern.snare[step]) {
          this.snareNoise!.triggerAttackRelease("16n", t, jitterVel(0.42));
          if (rand() < 0.65) this.snareTone!.triggerAttackRelease("D4", "32n", t, jitterVel(0.08));
        }
        if (plan.drumPattern.hat[step]) {
          // slight variation in decay to avoid robotic hats
          (this.hat!.envelope as any).decay = 0.05 + rand() * 0.04;
          this.hat!.triggerAttackRelease("16n", t, jitterVel(0.18));
        }
      }, "16n");
      this.trackLoop(drumLoop);
    }

    this.state = "ready";

    const track: TrackHandle = {
      id: crypto.randomUUID(),
      profileId: profile.id,
      seed,
      bpm: plan.bpm,
      targetHz,
      carrierHz,
      createdAt: Date.now(),
    };
    this.current = track;
    return track;
  }

  play() {
    if (!this.current) return;
    if (this.state === "playing") return;

    // Fade-in (avoid clicks)
    if (this.masterGain) {
      const now = Tone.now();
      this.masterGain.gain.cancelAndHoldAtTime(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.rampTo(this.masterGain.gain.value, 0.05);
    }

    Tone.Transport.start();
    this.state = "playing";
  }

  pause() {
    if (this.state !== "playing") return;
    Tone.Transport.pause();
    this.state = "paused";
  }

  stop() {
    Tone.Transport.stop();
    Tone.Transport.position = 0;
    this.state = "stopped";
  }

  seek(seconds: number) {
    const loopEnd = this.getLoopEndSeconds() || 3600;
    const s = clamp(seconds, 0, loopEnd);
    Tone.Transport.seconds = s;
  }

  setVolume(v01: number) {
    const v = clamp(v01, 0, 1);
    if (this.masterGain) this.masterGain.gain.rampTo(v, 0.03);
  }

  setBinauralIntensity(v01: number) {
    const v = clamp(v01, 0, 0.35);
    if (this.binauralBus) this.binauralBus.gain.rampTo(v, 0.05);
  }

  getTransportSeconds() {
    return Tone.Transport.seconds;
  }

  getLoopEndSeconds() {
    const end = Tone.Transport.loopEnd;
    if (!end) return 0;
    return typeof end === "number" ? end : Tone.Time(end).toSeconds();
  }

  dispose() {
    this.stop();
    this.disposeGraph();
    this.state = "idle";
    this.current = undefined;
  }

  private trackDisposable(...nodes: Tone.ToneAudioNode[]) {
    for (const n of nodes) this.disposables.push(n);
  }

  private trackLoop(loop: Tone.Loop) {
    loop.start(0);
    this.loops.push(loop);
    this.disposables.push(loop);
  }

  private disposeGraph() {
    try {
      for (const loop of this.loops) loop.dispose();
      this.loops = [];
      for (const n of this.disposables) n.dispose();
      this.disposables = [];
    } catch {
      // ignore
    }
  }
}
