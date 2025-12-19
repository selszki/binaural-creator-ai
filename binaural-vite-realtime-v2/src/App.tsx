import React, { useEffect, useMemo, useRef, useState } from "react";
import { Chat } from "./components/Chat";
import { Player } from "./components/Player";
import { NowPlaying } from "./components/NowPlaying";
import { Onboarding } from "./components/Onboarding";
import { useAppStore } from "./store/useAppStore";
import { parseIntent } from "./utils/parseIntent";
import { getProfile } from "./audio/profiles";
import { AudioEngine } from "./audio/AudioEngine";

export function App() {
  const hydrate = useAppStore((s) => s.hydrate);
  const status = useAppStore((s) => s.status);
  const setStatus = useAppStore((s) => s.setStatus);
  const addMessage = useAppStore((s) => s.addMessage);
  const setIntent = useAppStore((s) => s.setIntent);
  const volume = useAppStore((s) => s.volume);
  const binauralIntensity = useAppStore((s) => s.binauralIntensity);
  const durationMinutes = useAppStore((s) => s.durationMinutes);
  const seed = useAppStore((s) => s.seed);
  const reseed = useAppStore((s) => s.reseed);
  const setVolume = useAppStore((s) => s.setVolume);
  const setBinauralIntensity = useAppStore((s) => s.setBinauralIntensity);
  const setDurationMinutes = useAppStore((s) => s.setDurationMinutes);
  const track = useAppStore((s) => s.track);
  const setTrack = useAppStore((s) => s.setTrack);
  const addHistory = useAppStore((s) => s.addHistory);

  const engineRef = useRef<AudioEngine | null>(null);

  const [elapsed, setElapsed] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(0);

  useEffect(() => {
    hydrate();
    engineRef.current = new AudioEngine();
    setStatus("needsAudio");
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [hydrate, setStatus]);

  // Tick timer while playing/ready
  useEffect(() => {
    const id = window.setInterval(() => {
      const e = engineRef.current;
      if (!e) return;
      const loopEnd = e.getLoopEndSeconds();
      setDurationSeconds(loopEnd || durationMinutes * 60);
      setElapsed(e.getTransportSeconds());
    }, 200);
    return () => window.clearInterval(id);
  }, [durationMinutes]);

  // Auto-pause when tab hidden (nice mobile behavior)
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        engineRef.current?.pause();
        setStatus("paused");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [setStatus]);

  const isReady = useMemo(() => status === "ready" || status === "playing" || status === "paused", [status]);
  const isPlaying = status === "playing";

  const handleEnableAudio = async () => {
    try {
      setStatus("generating");
      await engineRef.current?.initAudio();
      setStatus("idle");
      addMessage({
        id: crypto.randomUUID(),
        role: "assistant",
        content: "Audio enabled. Tell me an activity (sleep / study / workout / focus) and I’ll generate a track.",
        ts: Date.now(),
      });
    } catch (err: any) {
      setStatus("error", err?.message ?? "Failed to start audio");
    }
  };

  const handleSubmit = async (text: string) => {
    addMessage({ id: crypto.randomUUID(), role: "user", content: text, ts: Date.now() });

    const intent = parseIntent(text);
    setIntent(intent);

    const profile = getProfile(intent.activity);
    const target = intent.targetHz ?? profile.binauralTargetHz.default;

    addMessage({
      id: crypto.randomUUID(),
      role: "assistant",
      content:
        `Plan: ${profile.label} • ${intent.durationMinutes} min • target ${target.toFixed(2)} Hz` +
        (intent.noDrums ? " • no drums" : "") +
        `\nClick Generate to build a real-time composition.`,
      ts: Date.now(),
    });

    // Auto-generate for fast v1
    await handleGenerate(profile.id, intent.durationMinutes, target, intent.noDrums);
  };

  const handleGenerate = async (profileId: string, mins: number, targetHz: number, noDrums: boolean) => {
    try {
      const engine = engineRef.current;
      if (!engine) return;

      // Ensure audio is enabled first
      await engine.initAudio();

      setStatus("generating");

      const profile = getProfile(profileId as any);
      const t = await engine.generateTrack(profile, {
        durationMinutes: mins,
        seed,
        targetHz,
        noDrums,
      });

      engine.setVolume(volume);
      engine.setBinauralIntensity(binauralIntensity);

      setTrack(t);
      addHistory({
        id: crypto.randomUUID(),
        label: `${profile.label} • ${mins}m`,
        ts: Date.now(),
        seed: t.seed,
        durationMinutes: mins,
        activity: profile.id,
      });

      setDurationMinutes(mins);
      setStatus("ready");
      addMessage({
        id: crypto.randomUUID(),
        role: "assistant",
        content: "Generated. Press Play when ready.",
        ts: Date.now(),
      });
    } catch (err: any) {
      setStatus("error", err?.message ?? "Generation failed");
      addMessage({
        id: crypto.randomUUID(),
        role: "assistant",
        content: "Something went wrong generating audio. Try again (or reload).",
        ts: Date.now(),
      });
    }
  };

  const onPlay = () => {
    engineRef.current?.play();
    setStatus("playing");
  };

  const onPause = () => {
    engineRef.current?.pause();
    setStatus("paused");
  };

  const onStop = () => {
    engineRef.current?.stop();
    setStatus("ready");
  };

  const onSeek = (seconds: number) => {
    engineRef.current?.seek(seconds);
  };

  const onVolume = (v: number) => {
    setVolume(v);
    engineRef.current?.setVolume(v);
  };

  const onBinaural = (v: number) => {
    setBinauralIntensity(v);
    engineRef.current?.setBinauralIntensity(v);
  };

  const onReseed = () => {
    reseed();
    addMessage({
      id: crypto.randomUUID(),
      role: "assistant",
      content: "Reseeded. Generate again to get a new variation.",
      ts: Date.now(),
    });
  };

  return (
    <div className="min-h-screen p-4 md:p-6">
      {status === "needsAudio" && <Onboarding onEnable={handleEnableAudio} />}

      <div className="mx-auto max-w-6xl">
        <header className="mb-4 flex items-center justify-between">
          <div>
            <div className="text-2xl font-semibold">Binaural Composer</div>
            <div className="text-sm text-zinc-400">Real-time music + embedded binaural beats</div>
          </div>
          <div className="text-xs text-zinc-500">
            Heads up: Bluetooth routing is controlled by your device/OS.
          </div>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-[70vh] md:h-[78vh]">
            <Chat onSubmit={handleSubmit} />
          </div>

          <div className="space-y-4">
            <Player
              status={status}
              isReady={isReady}
              isPlaying={isPlaying}
              onPlay={onPlay}
              onPause={onPause}
              onStop={onStop}
              onSeek={onSeek}
              elapsed={elapsed}
              durationSeconds={durationSeconds || durationMinutes * 60}
              volume={volume}
              onVolume={onVolume}
              binauralIntensity={binauralIntensity}
              onBinaural={onBinaural}
              durationMinutes={durationMinutes}
              onDurationMinutes={setDurationMinutes}
              onReseed={onReseed}
            />
            <NowPlaying track={track} transportSeconds={elapsed} />
          </div>
        </div>
      </div>
    </div>
  );
}
