/**
 * Rapier (Apache-2.0) loader. The compat build embeds its WASM as base64, so it works offline and bundles with
 * esbuild without extra configuration. Initialisation is memoised: the race can start once it resolves.
 */
import RAPIER from '@dimforge/rapier3d-compat';

export type Rapier = typeof RAPIER;

let ready: Promise<Rapier> | null = null;

export function initPhysics(): Promise<Rapier> {
  ready ??= RAPIER.init().then(() => RAPIER);
  return ready;
}
