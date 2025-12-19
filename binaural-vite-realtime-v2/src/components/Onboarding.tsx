import React from "react";

export function Onboarding({ onEnable }: { onEnable: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-2xl bg-zinc-900 p-5 shadow-xl">
        <h2 className="text-xl font-semibold">Tap to enable audio</h2>
        <p className="mt-2 text-sm text-zinc-300">
          Browsers require a user gesture to start audio. For binaural beats, use headphones.
        </p>
        <ul className="mt-3 space-y-1 text-sm text-zinc-300 list-disc pl-5">
          <li>If you hear nothing on iPhone: check Silent Switch and volume.</li>
          <li>Bluetooth routing is controlled by your device/OS.</li>
          <li>Keep volume moderate.</li>
        </ul>
        <button
          onClick={onEnable}
          className="mt-4 w-full rounded-xl bg-white px-4 py-2 text-zinc-950 font-medium hover:bg-zinc-200"
        >
          Enable Audio
        </button>
        <p className="mt-3 text-xs text-zinc-400">
          Not medical advice. Do not use while driving. This is a relaxation/focus tool.
        </p>
      </div>
    </div>
  );
}
