/**
 * Interface types only. A game owns its manifest values, its asset URLs and
 * its engine adapter (Phaser, Web Audio, canvas synth); this package never
 * loads or decodes anything.
 */

export interface AudioAsset {
  /** Stable manifest id the game's play calls use. */
  readonly id: string;
  /** Adapter-defined source URL or path. Either this or `generator` is required. */
  readonly src?: string;
  /** Adapter-defined synth/generator id instead of a file. */
  readonly generator?: string;
  readonly loop?: boolean;
  /** Linear gain multiplier, 0..1. */
  readonly volume?: number;
}

export interface AudioManifest {
  readonly version: number;
  /** Optional prefix the adapter applies to `src` values. */
  readonly basePath?: string;
  readonly assets: readonly AudioAsset[];
}

export interface PlayOptions {
  readonly loop?: boolean;
  readonly volume?: number;
  /** Playback rate multiplier, 1 = unchanged. */
  readonly rate?: number;
}

/** Implemented by each engine adapter, not by this package. */
export interface AudioLoader<Handle> {
  load(asset: AudioAsset, manifest: AudioManifest): Promise<Handle>;
  unload(handle: Handle): void;
}

/** The surface a game's audio facade exposes; adapters own the behavior. */
export interface SoundEngine<Handle> {
  play(id: string, options?: PlayOptions): Handle | null;
  stop(handle: Handle): void;
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
  dispose(): void;
}

/** Identity helper that preserves the manifest's literal types. */
export function defineManifest<const M extends AudioManifest>(manifest: M): M {
  return Object.freeze(manifest);
}
