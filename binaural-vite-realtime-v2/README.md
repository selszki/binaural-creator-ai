# Binaural Composer (Vite + Real-time Tone.js)

Client-side web app that generates **musical soundscapes** with an embedded **binaural beat layer** (stereo) based on an activity prompt.

## Requirements
- Node 18+ recommended

## Install
```bash
npm install
```

## Run
```bash
npm run dev
```

## Tests
```bash
npm test
```

## Notes on Audio (Important)
- Browsers require a **user gesture** to start audio. This app shows a **Tap to enable audio** overlay.
- Binaural beats require **stereo separation** (use headphones).

## Architecture
- `src/audio/AudioEngine.ts` is the only file that touches Tone/WebAudio.
- `src/audio/profiles.ts` maps activities to musical + binaural parameters.
- `src/audio/composer.ts` generates a deterministic composition plan from a seed.
- `src/audio/binaural.ts` contains frequency math (left/right tones).

## Disclaimer
Not medical advice. Do not use while driving. Keep volume moderate.

## Musicality upgrades in v2
- Voice-led chord voicings + occasional 7ths
- Motif/phrase structure (A/A'/B)
- Humanization + swing (activity-dependent)
- Intro/Groove/Breakdown/Return arrangement with automation (filters + reverb)
- Layered synth drums (no samples)
