import React from "react";
import type { AppStatus } from "../types";

function fmt(seconds: number) {
  if (!isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export function Player(props: {
  status: AppStatus;
  isReady: boolean;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onSeek: (seconds: number) => void;
  elapsed: number;
  durationSeconds: number;
  volume: number;
  onVolume: (v: number) => void;
  binauralIntensity: number;
  onBinaural: (v: number) => void;
  durationMinutes: number;
  onDurationMinutes: (m: number) => void;
  onReseed: () => void;
}) {
  const pct =
    props.durationSeconds > 0 ? Math.min(1, Math.max(0, props.elapsed / props.durationSeconds)) : 0;

  return (
    <div className="rounded-2xl bg-zinc-900/60 shadow-sm border border-zinc-800 p-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-lg font-semibold">Player</div>
          <div className="mt-1 text-xs text-zinc-400">
            Real-time synthesis • Use headphones for binaural effect
          </div>
        </div>
        <div className="text-xs text-zinc-400">
          Status: <span className="text-zinc-200">{props.status}</span>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <button
          onClick={props.isPlaying ? props.onPause : props.onPlay}
          disabled={!props.isReady}
          className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-zinc-950 disabled:opacity-50"
          aria-label={props.isPlaying ? "Pause" : "Play"}
        >
          {props.isPlaying ? "Pause" : "Play"}
        </button>
        <button
          onClick={props.onStop}
          disabled={!props.isReady}
          className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm text-zinc-200 disabled:opacity-50"
        >
          Stop
        </button>
        <button
          onClick={props.onReseed}
          className="ml-auto rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm text-zinc-200"
        >
          Reseed
        </button>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <div>{fmt(props.elapsed)}</div>
          <div>{fmt(props.durationSeconds)}</div>
        </div>
        <input
          type="range"
          min={0}
          max={props.durationSeconds || 0}
          value={Math.min(props.elapsed, props.durationSeconds || 0)}
          onChange={(e) => props.onSeek(Number(e.target.value))}
          className="mt-2 w-full"
          aria-label="Seek"
        />
        <div className="mt-1 h-1 w-full rounded bg-zinc-800">
          <div className="h-1 rounded bg-zinc-200" style={{ width: `${pct * 100}%` }} />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <div className="text-xs text-zinc-400">Volume</div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={props.volume}
            onChange={(e) => props.onVolume(Number(e.target.value))}
            className="mt-2 w-full"
            aria-label="Volume"
          />
        </div>

        <div>
          <div className="text-xs text-zinc-400">Binaural intensity</div>
          <input
            type="range"
            min={0}
            max={0.35}
            step={0.01}
            value={props.binauralIntensity}
            onChange={(e) => props.onBinaural(Number(e.target.value))}
            className="mt-2 w-full"
            aria-label="Binaural intensity"
          />
          <div className="mt-1 text-xs text-zinc-500">Recommended ≤ 0.35</div>
        </div>

        <div>
          <div className="text-xs text-zinc-400">Session length</div>
          <select
            value={props.durationMinutes}
            onChange={(e) => props.onDurationMinutes(Number(e.target.value))}
            className="mt-2 w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm"
            aria-label="Session length"
          >
            <option value={5}>5 minutes</option>
            <option value={15}>15 minutes</option>
            <option value={30}>30 minutes</option>
            <option value={60}>60 minutes</option>
          </select>
        </div>

        <div className="text-xs text-zinc-400">
          <div className="font-medium text-zinc-200">Disclaimer</div>
          <div className="mt-1">
            Not medical advice. Do not use while driving. Keep volume moderate.
          </div>
        </div>
      </div>
    </div>
  );
}
