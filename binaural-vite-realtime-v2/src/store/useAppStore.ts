import { create } from "zustand";
import type { AppStatus, ChatMessage, Intent } from "../types";
import type { TrackHandle } from "../audio/AudioEngine";

export interface HistoryItem {
  id: string;
  label: string;
  ts: number;
  seed: number;
  durationMinutes: number;
  activity: string;
}

interface AppState {
  status: AppStatus;
  error?: string;

  messages: ChatMessage[];
  intent?: Intent;

  volume: number;
  binauralIntensity: number;
  durationMinutes: number;
  seed: number;

  track?: TrackHandle;

  history: HistoryItem[];

  setStatus: (s: AppStatus, error?: string) => void;
  addMessage: (m: ChatMessage) => void;
  setIntent: (i: Intent) => void;

  setVolume: (v: number) => void;
  setBinauralIntensity: (v: number) => void;
  setDurationMinutes: (m: number) => void;
  reseed: () => void;

  setTrack: (t?: TrackHandle) => void;
  addHistory: (h: HistoryItem) => void;

  hydrate: () => void;
}

const LS_KEY = "bb_app_state_v1";

export const useAppStore = create<AppState>((set, get) => ({
  status: "needsAudio",
  messages: [
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! Tell me what you're doing (sleep / study / workout / focus) and optionally duration (e.g., “focus 45 min no drums”). Use headphones for the binaural effect.",
      ts: Date.now(),
    },
  ],

  volume: 0.6,
  binauralIntensity: 0.15,
  durationMinutes: 15,
  seed: Math.floor(Math.random() * 1e9),

  history: [],

  setStatus: (status, error) => set({ status, error }),
  addMessage: (m) => set({ messages: [...get().messages, m] }),
  setIntent: (intent) => set({ intent }),

  setVolume: (volume) => {
    set({ volume });
    persist();
  },
  setBinauralIntensity: (binauralIntensity) => {
    set({ binauralIntensity });
    persist();
  },
  setDurationMinutes: (durationMinutes) => {
    set({ durationMinutes });
    persist();
  },
  reseed: () => {
    set({ seed: Math.floor(Math.random() * 1e9) });
    persist();
  },

  setTrack: (track) => {
    set({ track });
    persist();
  },

  addHistory: (h) => {
    const next = [h, ...get().history].slice(0, 12);
    set({ history: next });
    persist();
  },

  hydrate: () => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AppState>;
      set({
        volume: typeof parsed.volume === "number" ? parsed.volume : 0.6,
        binauralIntensity: typeof parsed.binauralIntensity === "number" ? parsed.binauralIntensity : 0.15,
        durationMinutes: typeof parsed.durationMinutes === "number" ? parsed.durationMinutes : 15,
        history: Array.isArray((parsed as any).history) ? ((parsed as any).history as any) : [],
      });
    } catch {
      // ignore
    }
  },
}));

function persist() {
  const s = useAppStore.getState();
  const payload = {
    volume: s.volume,
    binauralIntensity: s.binauralIntensity,
    durationMinutes: s.durationMinutes,
    history: s.history,
  };
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}
