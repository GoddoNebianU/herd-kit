# @herd/audio-contract

Manifest and loader/engine interface types only. Each engine supplies its own
adapter (Phaser sound, raw Web Audio, canvas synth). Nothing here loads,
decodes, or plays audio.

## Types

```ts
import { defineManifest, type AudioLoader, type SoundEngine } from "@herd/audio-contract";

const manifest = defineManifest({
  version: 1,
  basePath: "/sounds",
  assets: [
    { id: "coin", generator: "blip", volume: 0.6 },
    { id: "theme", src: "theme.ogg", loop: true },
  ],
});

const loader: AudioLoader<AudioBuffer> = {
  load: (asset, m) => fetch(`${m.basePath}/${asset.src}`).then((r) => r.arrayBuffer()).then(decode),
  unload: (buffer) => { /* adapter-specific */ },
};

const engine: SoundEngine<AudioBufferSourceNode> = {
  play: (id, options) => { /* adapter */ return null; },
  stop: (handle) => handle.stop(),
  setMuted: () => {},
  setVolume: () => {},
  dispose: () => {},
};
```

- `AudioAsset`: `id` plus either `src` or an adapter-defined `generator`.
- `AudioManifest`: `version`, optional `basePath`, assets.
- `AudioLoader<Handle>`: `load(asset, manifest)` and `unload(handle)`.
- `SoundEngine<Handle>`: `play`, `stop`, `setMuted`, `setVolume`, `dispose`.
- `defineManifest` freezes the literal for stable ids and types.

## Removal (under a day)

1. Inline the four interfaces into the game's `audio.ts` (they are ~30 lines).
2. Keep the manifest object and adapter; delete the import and dependency.
3. No behavior lives in this package, so there is nothing else to migrate.

## Limits

- No mixer, no channel management, no asset discovery, no codec support.
- No validation of manifests against an engine: the adapter owns that.
