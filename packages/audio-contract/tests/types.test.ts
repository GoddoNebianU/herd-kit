import { describe, expect, test } from "bun:test";
import { defineManifest, type AudioLoader, type AudioManifest, type SoundEngine } from "../src/index.ts";

const manifest = defineManifest({
  version: 1,
  basePath: "/audio",
  assets: [
    { id: "coin", generator: "blip", volume: 0.6 },
    { id: "theme", src: "theme.ogg", loop: true },
  ],
});

describe("audio contract", () => {
  test("defineManifest preserves ids and freezes the manifest", () => {
    expect(manifest.assets.map((asset) => asset.id)).toEqual(["coin", "theme"]);
    expect(Object.isFrozen(manifest)).toBe(true);
  });

  test("engine adapters satisfy the loader and engine interfaces at runtime shape", async () => {
    const loader: AudioLoader<{ id: string }> = {
      load: async (asset) => ({ id: asset.id }),
      unload: () => {},
    };
    const engine: SoundEngine<{ id: string }> = {
      play: (id) => (id ? { id } : null),
      stop: () => {},
      setMuted: () => {},
      setVolume: () => {},
      dispose: () => {},
    };
    const [first] = manifest.assets;
    const handle = await loader.load(first!, manifest satisfies AudioManifest);
    expect(handle.id).toBe("coin");
    expect(engine.play("coin")?.id).toBe("coin");
  });
});
