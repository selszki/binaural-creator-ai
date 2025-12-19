import React, { useState } from "react";
import type { TrackHandle } from "../audio/AudioEngine";

export function NowPlaying({ track, transportSeconds }: { track?: TrackHandle; transportSeconds: number }) {
  const [showDebug, setShowDebug] = useState(false);

  return (
    <div className="rounded-2xl bg-zinc-900/60 shadow-sm border border-zinc-800 p-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-lg font-semibold">Now Playing</div>
          <div className="mt-1 text-xs text-zinc-400">Track metadata and debug (dev-only)</div>
        </div>
        <button
          onClick={() => setShowDebug((s) => !s)}
          className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1 text-xs text-zinc-200"
        >
          {showDebug ? "Hide Debug" : "Show Debug"}
        </button>
      </div>

      {!track ? (
        <div className="mt-4 text-sm text-zinc-300">Generate a track from chat to begin.</div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="text-zinc-400">Profile</div>
          <div className="text-zinc-200">{track.profileId}</div>

          <div className="text-zinc-400">BPM</div>
          <div className="text-zinc-200">{track.bpm}</div>

          <div className="text-zinc-400">Target Hz</div>
          <div className="text-zinc-200">{track.targetHz.toFixed(2)}</div>

          <div className="text-zinc-400">Carrier Hz</div>
          <div className="text-zinc-200">{track.carrierHz.toFixed(0)}</div>

          <div className="text-zinc-400">Seed</div>
          <div className="text-zinc-200">{track.seed}</div>
        </div>
      )}

      {showDebug && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-300">
          <div className="text-zinc-400">Transport seconds</div>
          <div className="mt-1">{transportSeconds.toFixed(2)}</div>
          <div className="mt-3 text-zinc-500">
            Tip: if you hear glitches, reduce other CPU-heavy tabs and keep the UI lightweight.
          </div>
        </div>
      )}
    </div>
  );
}
