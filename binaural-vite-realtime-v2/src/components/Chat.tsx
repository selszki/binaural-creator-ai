import React, { useMemo, useState } from "react";
import { useAppStore } from "../store/useAppStore";
import type { ActivityName } from "../types";

const chips: { label: string; value: string }[] = [
  { label: "Sleep", value: "sleep 15 min" },
  { label: "Study", value: "study 30 min" },
  { label: "Workout", value: "workout 30 min" },
  { label: "Focus", value: "focus 45 min no drums" },
];

export function Chat({ onSubmit }: { onSubmit: (text: string) => void }) {
  const messages = useAppStore((s) => s.messages);
  const history = useAppStore((s) => s.history);

  const [text, setText] = useState("");

  const canSend = text.trim().length > 0;

  const recent = useMemo(() => history.slice(0, 5), [history]);

  return (
    <div className="flex h-full flex-col rounded-2xl bg-zinc-900/60 shadow-sm border border-zinc-800">
      <div className="border-b border-zinc-800 p-4">
        <div className="text-lg font-semibold">Chat</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c.label}
              onClick={() => onSubmit(c.value)}
              className="rounded-full border border-zinc-700 bg-zinc-950 px-3 py-1 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              {c.label}
            </button>
          ))}
        </div>
        {recent.length > 0 && (
          <div className="mt-3">
            <div className="text-xs text-zinc-400">Recent</div>
            <div className="mt-1 flex flex-wrap gap-2">
              {recent.map((r) => (
                <button
                  key={r.id}
                  onClick={() => onSubmit(`${r.activity} ${r.durationMinutes} min`)}
                  className="rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-3">
        {messages.map((m) => (
          <div key={m.id} className={m.role === "user" ? "text-right" : "text-left"}>
            <div
              className={
                "inline-block max-w-[85%] rounded-2xl px-3 py-2 text-sm " +
                (m.role === "user"
                  ? "bg-white text-zinc-950"
                  : "bg-zinc-950 text-zinc-200 border border-zinc-800")
              }
            >
              {m.content}
            </div>
          </div>
        ))}
      </div>

      <form
        className="border-t border-zinc-800 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!canSend) return;
          onSubmit(text);
          setText("");
        }}
      >
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder='Try: "focus 45 min no drums"'
            className="flex-1 rounded-xl bg-zinc-950 px-3 py-2 text-sm text-zinc-100 border border-zinc-800"
          />
          <button
            type="submit"
            disabled={!canSend}
            className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-zinc-950 disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
