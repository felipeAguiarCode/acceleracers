import * as THREE from 'three';

// Four painted masks share one filtered lookup: open horizon, city skyline, lit windows and long light panels.
// Values describe the shapes of reflections. Their colour and brightness come from the scene lighting.
function reflectionStrip(): THREE.DataTexture {
  const width = 128, height = 64;
  const data = new Uint8Array(width * height * 4);
  const roofs = [7, 17, 17, 10, 27, 11, 5, 14, 14, 29, 25, 8, 19, 19, 9, 5];
  for (let x = 0; x < width; x++) {
    const roof = 31 + roofs[x >> 3];
    const ridge = Math.round(32 + 2.8 * Math.sin(x * Math.PI / 32) + 1.4 * Math.sin(x * Math.PI / 8));
    for (let y = 0; y < height; y++) {
      const i = (y * width + x) * 4;
      const sky = Math.round(195 - Math.max(0, y - 40) * 6);
      data[i] = y >= ridge ? (y < ridge + 3 ? 238 : sky) : y >= ridge - 3 ? 49 : 8;
      data[i + 1] = y >= roof ? sky : y === roof - 1 ? 140 : y < 29 ? 8 : 27 + (x >> 3) % 4 * 7;
      const facade = y < roof - 2 && y > 27 && y % 5 < 2 && (x + 3 * (y >> 2)) % 12 < 7;
      const fascia = y >= 25 && y <= 27 && (x + 9) % 47 < 24;
      data[i + 2] = fascia ? 245 : facade ? 148 : 0;
      const panel = (x + (y >> 2)) % 64;
      const overhead = y > 43 && y < 57 && panel > 8 && panel < 22;
      const strip = y > 31 && y < 35 && panel > 26 && panel < 54;
      const rim = y === roof && x % 32 < 25;
      data[i + 3] = overhead ? 205 : strip || rim ? 255 : 0;
    }
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.name = 'Vehicle reflection masks';
  texture.wrapS = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** One strip for the fleet. The offset is camera-relative so nearby cars pass the lights at their own speed. */
export class VehicleReflections {
  readonly travel = { value: new THREE.Vector3() };
  readonly light = { value: new THREE.Vector4(0, 0, 0, 1) };
  private strip?: THREE.DataTexture;

  get texture() { return this.strip ??= reflectionStrip(); }

  studio(): void {
    this.travel.value.set(0, 0, 0);
    this.light.value.set(0, .72, 0, .95);
  }

  road(distance: number, right: THREE.Vector3, car: THREE.Vector3, camera: THREE.Vector3,
    urban: boolean, lamps: number, tunnel: number): void {
    const x = right.z, z = -right.x;
    const atCamera = distance + (camera.x - car.x) * x + (camera.z - car.z) * z;
    const period = 210;
    this.travel.value.set(x / period, z / period, (atCamera / period) % 1);
    this.light.value.set(urban ? 1 : 0, 1 - tunnel, Math.max(tunnel, urban ? lamps : 0), tunnel);
  }

  dispose(): void { this.strip?.dispose(); }
}
