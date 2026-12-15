/**
 * Crash effects in the spirit of Burnout's guard rail hits (original, procedural; no downloaded art): body and
 * glass debris tumbling and bouncing down the road, a star-shaped white-hot flash at the contact point and a short
 * burst of orange light that lights the rail, the road and the car. A rail scrape keeps a flickering light at the
 * contact point. The spark shower and the dust come from the drift effects' pools (effects.ts).
 *
 * The light and both draw calls exist from the start at zero (nothing recompiles on the first crash).
 */
import * as THREE from 'three';

export interface ImpactEffects {
  /**
   * A hit at `position`: `velocity` is the car's (m/s), `away` the unit direction from the obstacle back toward the
   * road, `severity` 0.35..1.4 and `paint` the car's colour (for the body fragments); `otherPaint`, the colour of
   * the car that was hit (R338: chips of both paints).
   */
  hit(position: THREE.Vector3, velocity: THREE.Vector3, away: THREE.Vector3, severity: number, paint: THREE.Color, otherPaint?: THREE.Color, glancing?: boolean): void;
  /** R338: loose fragments only (no flash, no light): a wreck landing or scraping, `count` pieces in `paint`. */
  debris(position: THREE.Vector3, velocity: THREE.Vector3, away: THREE.Vector3, count: number, paint: THREE.Color): void;
  /** Rail contact this frame (its point), or null. */
  scrape(point: THREE.Vector3 | null): void;
  update(dt: number): void;
  setQuality(quality: 'high' | 'low'): void;
  reset(): void;
  stats(): { debris: number; light: number };
  dispose(): void;
}

/** Debris count per hit at severity 1, life (s), gravity (m/s²), and the light's peak and decay. */
export const IMPACT = {
  debris: { high: 26, low: 12 },
  maxDebris: { high: 180, low: 72 },
  debrisLife: [1.4, 2.6] as const,
  gravity: 15,
  lightPeak: 38,
  lightDecay: 13,
  flashTime: 0.14,
  scrapeLight: [5, 11] as const,
} as const;

interface Shard {
  alive: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  rx: number; ry: number; rz: number; sx: number; sy: number; sz: number;
  size: number; age: number; life: number; ground: number; glass: boolean; color: THREE.Color;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** A white-hot star (eight spikes) on a soft glow, drawn once. */
function createStarTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const centre = size / 2;
  const glow = context.createRadialGradient(centre, centre, 0, centre, centre, centre);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.18, 'rgba(255,240,200,.9)');
  glow.addColorStop(0.45, 'rgba(255,150,60,.35)');
  glow.addColorStop(1, 'rgba(255,90,20,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, size, size);
  context.translate(centre, centre);
  context.fillStyle = 'rgba(255,250,235,.95)';
  for (let spike = 0; spike < 8; spike++) {
    const length = spike % 2 ? centre * 0.62 : centre * 0.98;
    context.rotate(Math.PI / 4);
    context.beginPath();
    context.moveTo(0, -length);
    context.lineTo(centre * 0.07, 0);
    context.lineTo(0, length);
    context.lineTo(-centre * 0.07, 0);
    context.closePath();
    context.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createImpactEffects(scene: THREE.Scene): ImpactEffects {
  let quality: 'high' | 'low' = 'high';
  // Debris: small irregular shards (a tetrahedron squashed per piece), flat colours (paint, black trim, glass).
  const shardGeometry = new THREE.TetrahedronGeometry(1);
  const shardMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const debrisMesh = new THREE.InstancedMesh(shardGeometry, shardMaterial, IMPACT.maxDebris.high);
  debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  debrisMesh.frustumCulled = false;
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < IMPACT.maxDebris.high; i++) { debrisMesh.setMatrixAt(i, hidden); debrisMesh.setColorAt(i, new THREE.Color(0xffffff)); }
  debrisMesh.count = 1;
  scene.add(debrisMesh);
  const shards: Shard[] = Array.from({ length: IMPACT.maxDebris.high }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, sz: 0,
    size: 0.1, age: 0, life: 1, ground: 0, glass: false, color: new THREE.Color(),
  }));
  let cursor = 0;

  // Flash: an additive star sprite, drawn over everything for a few frames.
  const starTexture = createStarTexture();
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: starTexture, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  flash.renderOrder = 20;
  flash.scale.setScalar(0.001);
  scene.add(flash);
  let flashAge: number = IMPACT.flashTime;
  let flashSize = 4;

  // Light: the hit's burst, or the scrape's flicker.
  const light = new THREE.PointLight(0xffa860, 0, 12, 1.55);
  scene.add(light);
  let burst = 0;
  let scraping = false;
  let flicker = 0;

  const matrix = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const glint = new THREE.Color();
  const GLASS = new THREE.Color('#d8f4ff');
  const TRIM = new THREE.Color('#15161c');

  function spawnShard(at: THREE.Vector3, velocity: THREE.Vector3, away: THREE.Vector3, severity: number, paint: THREE.Color): void {
    const max = IMPACT.maxDebris[quality];
    const shard = shards[cursor % max];
    cursor = (cursor + 1) % max;
    const roll = Math.random();
    shard.alive = true;
    shard.glass = roll < 0.35;
    shard.color.copy(shard.glass ? GLASS : roll < 0.8 ? paint : TRIM);
    shard.x = at.x + rand(-0.4, 0.4);
    shard.y = at.y + rand(-0.2, 0.4);
    shard.z = at.z + rand(-0.4, 0.4);
    // Thrown forward with the car, out toward the road and up, a few back over the rail.
    const out = rand(-1.5, 7) * (0.6 + 0.4 * severity);
    const carry = rand(0.45, 0.95);
    shard.vx = velocity.x * carry + away.x * out + rand(-2, 2);
    shard.vy = rand(2, 7.5) * (0.6 + 0.4 * severity);
    shard.vz = velocity.z * carry + away.z * out + rand(-2, 2);
    shard.rx = Math.random() * 6.28; shard.ry = Math.random() * 6.28; shard.rz = Math.random() * 6.28;
    shard.sx = rand(-14, 14); shard.sy = rand(-14, 14); shard.sz = rand(-14, 14);
    shard.size = shard.glass ? rand(0.035, 0.09) : rand(0.05, 0.16);
    shard.age = 0;
    shard.life = rand(IMPACT.debrisLife[0], IMPACT.debrisLife[1]);
    shard.ground = at.y - 0.52;
  }

  return {
    hit(at, velocity, away, severity, paint, otherPaint, glancing) {
      const level = Math.min(1.4, Math.max(0.35, severity));
      const count = Math.round(IMPACT.debris[quality] * level * (glancing ? level > 0.85 ? 0.35 : 0 : 1));
      for (let i = 0; i < count; i++) spawnShard(at, velocity, away, level, otherPaint && i % 2 ? otherPaint : paint);
      flash.position.copy(at).addScaledVector(away, 0.12);
      flash.material.rotation = Math.random() * Math.PI;
      flashAge = 0;
      flashSize = glancing ? 0.72 + 0.86 * level : 1.15 + 1.45 * level;
      burst = Math.max(burst, IMPACT.lightPeak * level * (glancing ? 0.62 : 1));
      light.position.copy(at).addScaledVector(away, 0.6);
      light.position.y += 0.4;
    },
    debris(at, velocity, away, count, paint) {
      const total = Math.round(count * (quality === 'high' ? 1 : 0.5));
      for (let i = 0; i < total; i++) spawnShard(at, velocity, away, 0.6, paint);
    },
    scrape(point) {
      scraping = !!point;
      if (point && burst < 1) { light.position.copy(point); light.position.y += 0.35; }
    },
    update(rawDt) {
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      // Light: burst decays fast; a scrape flickers like a grinder.
      burst *= Math.exp(-IMPACT.lightDecay * dt);
      if (burst < 0.05) burst = 0;
      flicker += dt * 38;
      const grind = scraping ? IMPACT.scrapeLight[0] + (IMPACT.scrapeLight[1] - IMPACT.scrapeLight[0]) * (0.5 + 0.5 * Math.sin(flicker) * Math.sin(flicker * 2.3 + 1)) : 0;
      light.intensity = Math.max(burst, grind);
      light.color.setHSL(0.08, 1, burst > grind ? 0.62 + Math.min(0.3, burst / IMPACT.lightPeak * 0.3) : 0.58);
      // Flash: pops big in a frame or two, then shrinks and fades.
      if (flashAge < IMPACT.flashTime) {
        flashAge += dt;
        const t = Math.min(1, flashAge / IMPACT.flashTime);
        flash.material.opacity = t < 0.15 ? 1 : 1 - (t - 0.15) / 0.85;
        flash.scale.setScalar(flashSize * (t < 0.15 ? 0.5 + t / 0.15 * 0.6 : 1.1 - (t - 0.15) * 0.5));
        flash.material.rotation += dt * 1.5;
      } else if (flash.material.opacity !== 0) {
        flash.material.opacity = 0;
        flash.scale.setScalar(0.001);
      }
      // Debris: gravity, bounces that lose energy, tumbling; glass glints toward the camera now and then.
      let last = 0;
      const max = IMPACT.maxDebris[quality];
      for (let i = 0; i < max; i++) {
        const shard = shards[i];
        if (!shard.alive) { debrisMesh.setMatrixAt(i, hidden); continue; }
        shard.age += dt;
        if (shard.age >= shard.life) { shard.alive = false; debrisMesh.setMatrixAt(i, hidden); continue; }
        shard.vy -= IMPACT.gravity * dt;
        shard.x += shard.vx * dt; shard.y += shard.vy * dt; shard.z += shard.vz * dt;
        if (shard.y < shard.ground) {
          shard.y = shard.ground;
          shard.vy = Math.abs(shard.vy) > 1.2 ? -shard.vy * 0.38 : 0;
          shard.vx *= 0.62; shard.vz *= 0.62;
          shard.sx *= 0.7; shard.sy *= 0.7; shard.sz *= 0.7;
        }
        shard.rx += shard.sx * dt; shard.ry += shard.sy * dt; shard.rz += shard.sz * dt;
        const fade = Math.min(1, (shard.life - shard.age) / 0.35);
        position.set(shard.x, shard.y, shard.z);
        quaternion.setFromEuler(euler.set(shard.rx, shard.ry, shard.rz));
        scale.set(shard.size * 1.6, shard.size * 0.35, shard.size).multiplyScalar(fade);
        debrisMesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
        if (shard.glass) {
          const sparkle = Math.sin(shard.age * 37 + i * 1.7);
          debrisMesh.setColorAt(i, glint.copy(shard.color).multiplyScalar(sparkle > 0.7 ? 2.4 : 0.85));
        } else debrisMesh.setColorAt(i, shard.color);
        last = i + 1;
      }
      // Draw only up to the last live shard (one instance minimum keeps the program warm).
      debrisMesh.count = Math.max(1, last);
      debrisMesh.instanceMatrix.needsUpdate = true;
      if (debrisMesh.instanceColor) debrisMesh.instanceColor.needsUpdate = true;
    },
    setQuality(next) {
      quality = next;
      cursor = 0;
      for (const shard of shards) shard.alive = false;
    },
    reset() {
      for (const shard of shards) shard.alive = false;
      burst = 0;
      scraping = false;
      flashAge = IMPACT.flashTime;
      flash.material.opacity = 0;
      light.intensity = 0;
    },
    stats() {
      return { debris: shards.reduce((count, shard) => count + (shard.alive ? 1 : 0), 0), light: Math.round(light.intensity) };
    },
    dispose() {
      shardGeometry.dispose();
      shardMaterial.dispose();
      debrisMesh.dispose();
      debrisMesh.removeFromParent();
      starTexture.dispose();
      flash.material.dispose();
      flash.removeFromParent();
      light.removeFromParent();
    },
  };
}
