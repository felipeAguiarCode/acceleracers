import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { skin } from './body'
import { V, add, mat, patch, PI, tex, mix, smooth, spline, sweep, type Finish } from './geometry'

// From the bottom of the hatch glass to the upper edge of the lamp panel.
// The last column allows the deck to taper into the quarter-panel returns.
const LID = [
  [0, 1.81, 0.882, 0.018],
  [0.23, 1.898, 0.879, 0.017],
  [0.42, 1.967, 0.874, 0.016],
  [0.53, 1.996, 0.869, 0.015],
  [0.61, 2.012, 0.861, 0.014],
  [0.68, 2.023, 0.845, 0.012],
  [0.78, 2.032, 0.814, 0.008],
  [0.9, 2.037, 0.772, 0.003],
  [1, 2.038, 0.737, 0],
]
const halfRail = (v: number) => 0.69 + 0.01 * smooth(0, 1, v)
const lid = (u: number, v: number) => {
  const z = u * halfRail(v)
  const y = spline(LID, v, 2) - spline(LID, v, 3) * u * u
  const x = spline(LID, v, 1) - 0.022 * smooth(0, 0.74, v) * u * u
  return V(x, y, z)
}
const quarter = (s: number, t: number, v: number) => {
  const edge = lid(1, v)
  const y = mix(0.864, 0.737, v ** 1.57)
  const z = skin(1.81, y, 1).z
  const a = (t * PI) / 2
  const k = Math.sin(a)
  const drop = 0.05 * (z - edge.z) * smooth(1, 0.91, v)
  return V(
    1.81 + (edge.x - 1.81) * Math.cos(a) - drop * 1.23 * smooth(0, 0.74, v) * k * (1 - k),
    mix(edge.y, y, k * k) - drop * k * (1 - k),
    s * mix(edge.z, z, k),
  )
}

function buildLid(body: T.Group, f: Finish) {
  patch(body, 'Hatch apron', f.paint, 76, 40, (u, v) => lid(2 * u - 1, v))
  for (const s of [-1, 1]) {
    patch(body, 'Rear shoulder return', f.paint, 34, 40, (t, v) => quarter(s, t, v), s < 0)
    sweep(body, 'Lamp panel seam', f.seal, 0.0018, (t) => quarter(s, t, 1), 36)
  }
  sweep(body, 'Lamp panel seam', f.seal, 0.0018, (u) => lid(2 * u - 1, 1), 76)
  sweep(body, 'Hatch seal', f.seal, 0.003, (u) => lid(2 * u - 1, 0), 60)
}

// A compact fluted lens follows the roll of the rear surface. Each nested
// layer has its own rounded ends, so a thin black gasket remains visible.
function stopLamp(body: T.Group, f: Finish) {
  const lens = mat(0xbe0410, 0.21, 0.238)
  lens.name = 'High-mounted stop lamp'
  lens.emissive.setHex(0xff0904)
  lens.map = lens.emissiveMap = tex(512, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, '#5a5a5a')
    g.addColorStop(0.35, '#f8f8f8')
    g.addColorStop(0.7, '#eeeeee')
    g.addColorStop(1, '#575757')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 128)
    for (let i = 0; i < 512; i += 8) {
      c.fillStyle = 'rgba(0,0,0,.38)'
      c.fillRect(i, 0, 2, 128)
      c.fillStyle = 'rgba(255,255,255,.42)'
      c.fillRect(i + 2, 0, 1, 128)
    }
    for (let i = 0; i < 128; i += 8) {
      c.fillStyle = 'rgba(30,30,30,.3)'
      c.fillRect(0, i, 512, 2)
    }
    for (let i = 0; i < 4; i++) {
      c.fillStyle = 'rgba(0,0,0,.43)'
      c.fillRect(i * 128, 0, 6, 128)
    }
  })
  const layer = (name: string, m: T.Material, r: number, h: number, d: number, bulge: number) => {
    patch(
      body,
      name,
      m,
      40,
      18,
      (u, v) => {
        const t = 2 * v - 1
        const w = 2 * u - 1
        const z = w * (r - 0.013 + 0.013 * Math.sqrt(1 - Math.pow(t, 4)))
        const y = 0.823 + h * t
        let lo = 0.6,
          hi = 0.87
        for (let i = 0; i < 18; i++) {
          const k = (lo + hi) / 2
          if (lid(z / halfRail(k), k).y > y) lo = k
          else hi = k
        }
        const p = lid(z / halfRail(lo), lo)
        p.x += d + bulge * (1 - w ** 8) * (1 - t ** 6)
        return p
      },
      true,
    )
  }
  layer('Stop lamp seal', f.seal, 0.087, 0.021, 0.0004, 0.0027)
  layer('Stop lamp rebate', f.dark, 0.084, 0.018, 0.0018, 0.0017)
  layer('Stop lamp lens', lens, 0.08, 0.0145, 0.00285, 0.0018)
  const lock = lid(0, 0.89)
  for (const [r, depth, m] of [
    [0.019, 0.002, f.seal],
    [0.0155, 0.0035, f.dark],
    [0.009, 0.005, f.chrome],
  ] as const) {
    add(
      body,
      'Boot lock',
      new T.CylinderGeometry(r, r, 0.006, 24).rotateZ(-PI / 2),
      m,
      lock.x + depth,
      lock.y,
    )
  }
  add(body, 'Lock slot', new T.BoxGeometry(0.003, 0.012, 0.0025), f.seal, lock.x + 0.008, lock.y)
  lens.emissiveIntensity = 0.026
  return (brake: boolean) => {
    lens.emissiveIntensity = brake ? 3.8 : 0.026
  }
}

// Rounded leading edge, broad cambered top and upturned trailing edge.
const FOIL = [
  [0, 0, 0],
  [0.012, 0.001, 0.0065],
  [0.045, 0.003, 0.0115],
  [0.12, 0.005, 0.016],
  [0.33, 0.009, 0.019],
  [0.59, 0.015, 0.02],
  [0.79, 0.022, 0.019],
  [0.91, 0.026, 0.016],
  [0.975, 0.029, 0.012],
  [0.995, 0.029, 0.007],
  [1, 0.029, 0],
]
function blade(t: number, w: number, side: number) {
  const k = Math.abs(w)
  const foot = smooth(0.781, 0.958, k)
  const tip = smooth(0.975, 1, k)
  const leading = 1.866 - 0.015 * k * k - 0.231 * foot + 0.015 * tip
  const trailing = 2.074 - 0.024 * k * k - 0.013 * tip
  const x = mix(leading, trailing, t)
  const chordY = 0.924 - 0.011 * k * k - 0.029 * foot * (1 - t) ** 1.47
  const y = chordY + spline(FOIL, t) + side * spline(FOIL, t, 2) * Math.sqrt(1 - tip)
  return V(x, y, 0.698 * w)
}

function buildSpoiler(body: T.Group, f: Finish) {
  for (const side of [-1, 1]) {
    patch(
      body,
      'GT-X rear spoiler',
      f.paint,
      108,
      36,
      (u, v) => {
        const t = (1 - Math.cos(PI * v)) / 2
        return blade(t, Math.sin((u - 0.5) * PI), side)
      },
      side < 0,
    )
  }
  for (const s of [-1, 1]) {
    const post = (
      name: string,
      x: number,
      y: number,
      z: number,
      l: number,
      h: number,
      w: number,
      r: number,
      slope: number,
    ) => {
      const mesh = add(body, name, new RoundedBoxGeometry(l, h, w, 3, r), f.paint, x, y, z * s)
      mesh.rotation.z = slope
    }
    post('Inner aerofoil stay', 1.94, 0.891, 0.329, 0.119, 0.057, 0.021, 0.007, 0.039)
    post('Inner stay foot', 1.936, 0.874, 0.329, 0.126, 0.012, 0.032, 0.005, -0.045)
    post('Outer aerofoil stay', 1.826, 0.875, 0.649, 0.286, 0.055, 0.066, 0.022, 0.084)
    post('Outer stay foot', 1.862, 0.862, 0.649, 0.203, 0.018, 0.075, 0.008, -0.035)
  }
}

export function createDeck(body: T.Group, f: Finish) {
  buildLid(body, f)
  buildSpoiler(body, f)
  return stopLamp(body, f)
}
