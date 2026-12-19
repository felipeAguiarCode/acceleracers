import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { plateMaterial } from './tail'
import { add, clamp, mat, mix, oval, patch, PI, smooth, sweep, tex, V, type Finish } from './geometry'

const TOP = 0.564
const BOTTOM = 0.292
const RAIL = 0.427
const apron = (y: number) => clamp((0.43 - y) / 0.225)
const opening = (y: number) => mix(0.443, 0.479, clamp((y - BOTTOM) / (TOP - BOTTOM)))
const faceX = (z: number, y: number) => -1.966 + 0.044 * (z / 0.476) ** 2 + 0.086 * apron(y)
const face = (u: number, y: number, depth = 0) => {
  const z = u * opening(y)
  return V(faceX(z, y) + depth, y, z)
}

function createIntake(body: T.Group, f: Finish) {
  const louver = mat(0x313439, 0.57, 0.33)
  const surround = mat(0x44474b, 0.61, 0.36)
  const mesh = mat(0xffffff, 0.25, 0.53)
  mesh.map = tex(128, 128, (c) => {
    c.fillStyle = '#030508'
    c.fillRect(0, 0, 128, 128)
    for (let i = -2; i <= 6; i++) {
      c.strokeStyle = '#36383b'
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(32 * i, 0)
      c.lineTo(32 * i + 64, 128)
      c.moveTo(32 * i, 0)
      c.lineTo(32 * i - 64, 128)
      c.stroke()
    }
  })
  mesh.map.wrapS = mesh.map.wrapT = T.RepeatWrapping
  mesh.map.repeat.set(13, 7)
  mesh.name = 'Radiator mesh'
  patch(body, 'Intake shadow', mesh, 40, 5, (u, v) => face(u * 2 - 1, mix(BOTTOM, TOP, v), 0.097))
  for (const s of [-1, 1]) {
    patch(body, 'Intake tunnel', f.dark, 8, 3, (u, v) => face(s, mix(BOTTOM, TOP, u), 0.099 * v))
    patch(body, 'Recessed headlight panel joint', f.dark, 8, 2, (u, v) => {
      const y = mix(0.425, TOP, u)
      return face(s, y).lerp(V(-1.91, y, s * 0.489), v)
    })
    patch(body, 'Grille return', f.dark, 36, 3, (u, v) =>
      face(2 * u - 1, s === 1 ? TOP : BOTTOM, 0.099 * v),
    )
    patch(body, 'Grille stiles', surround, 8, 3, (u, v) => {
      const y = mix(BOTTOM, TOP, u)
      return face(s * (1 - 0.028 * v), y, 0.001 + 0.026 * v)
    })
    sweep(body, 'Outer rim', f.dark, 0.003, (t) => face(s, mix(BOTTOM, TOP, t)), 18)
    patch(body, 'Upper and lower rails', surround, 36, 4, (u, v) =>
      face(2 * u - 1, (s === 1 ? TOP : BOTTOM) - s * v * 0.012, 0.001 + 0.026 * v),
    )
    sweep(body, 'Rail highlight', louver, 0.003, (t) =>
      face(2 * t - 1, s === 1 ? TOP - 0.012 : BOTTOM + 0.012, 0.026),
    )
  }
  for (const z of [-0.36, -0.179, 0, 0.179, 0.36]) {
    add(
      body,
      'Grille upright',
      new T.BoxGeometry(0.024, 0.258, 0.007),
      f.dark,
      faceX(z, 0.455) + 0.068,
      0.426,
      z,
    )
  }
  for (const y of [0.315, 0.347, 0.379, 0.412, 0.447, 0.472, 0.497, 0.522, 0.547]) {
    patch(body, 'Radiator slat', louver, 32, 2, (u, v) =>
      face(2 * u - 1, y + 0.007 * v, 0.033 + 0.025 * v),
    )
    patch(body, 'Slat edge', f.dark, 32, 1, (u, v) => face(2 * u - 1, y - 0.005 * v, 0.033))
  }
}

// A rolled steel section follows the nose, then folds around each wing.
function createBumper(body: T.Group, f: Finish) {
  const half = [
    [-1.993, 0],
    [-1.991, 0.125],
    [-1.983, 0.25],
    [-1.97, 0.388],
    [-1.953, 0.512],
    [-1.932, 0.63],
    [-1.915, 0.704],
    [-1.897, 0.741],
    [-1.87, 0.761],
    [-1.82, 0.772],
    [-1.72, 0.786],
    [-1.624, 0.796],
    [-1.602, 0.796],
  ]
  const line = new T.CatmullRomCurve3([
    ...half
      .slice(1)
      .reverse()
      .map(([x, z]) => V(x, RAIL, -z)),
    ...half.map(([x, z]) => V(x, RAIL, z)),
  ])
  const at = (t: number, depth: number, h: number) => {
    const tangent = line.getTangentAt(t)
    return line.getPointAt(t).add(V(depth * tangent.z, h, -depth * tangent.x))
  }
  function section(
    name: string,
    m: T.Material,
    t0: number,
    t1: number,
    outline: number[][],
    count: number,
  ) {
    const profile = new T.CatmullRomCurve3(
      outline.map(([x, y]) => V(x, y, 0)),
      true,
    )
    const ring = (u: number, v: number) => {
      const q = profile.getPoint(v)
      return at(mix(t0, t1, u), q.x, q.y)
    }
    const n = outline.length * 2
    patch(body, name, m, count, n, ring)
    for (const k of [0, 1]) {
      const center = ring(k, 0.25).lerp(ring(k, 0.75), 0.5)
      patch(body, name + ' cap', m, 1, n, (u, v) => ring(k, v).lerp(center, u))
    }
  }
  section(
    'Front bumper',
    f.chrome,
    0,
    1,
    [
      [0.057, 0],
      [0.056, 0.019],
      [0.047, 0.023],
      [0.019, 0.024],
      [0.006, 0.022],
      [0.001, 0.017],
      [0, 0],
      [0.001, -0.017],
      [0.006, -0.022],
      [0.019, -0.024],
      [0.047, -0.023],
      [0.056, -0.019],
    ],
    112,
  )
  for (const s of [-1, 1]) {
    const profile = [
      [0.006, 0.001],
      [0.004, 0.014],
      [-0.005, 0.016],
      [-0.011, 0.012],
      [-0.014, 0],
      [-0.011, -0.012],
      [-0.005, -0.016],
      [0.004, -0.014],
    ]
    section('Bumper rub strip', f.dark, 0.5 + s * 0.225, 0.5 + s * 0.497, profile, 45)
    const end = at(0.5 + s * 0.493, 0.019, 0)
    oval(body, 'Rubber end stop', f.dark, end, 0.014, 0.021, 0.031, 20)
    const bolt = at(0.5 + s * 0.213, -0.001, 0)
    oval(body, 'Chrome coach bolt', f.chrome, bolt, 0.006, 0.008, 0.008, 16)
  }
}

function createLens() {
  const lamp = mat(0xffffff, 0.11, 0.23)
  lamp.map = tex(512, 128, (c) => {
    const g = c.createRadialGradient(245, 64, 0, 245, 64, 290)
    g.addColorStop(0, '#ffe681')
    g.addColorStop(0.18, '#ffa913')
    g.addColorStop(0.38, '#ff7602')
    g.addColorStop(0.66, '#ff9917')
    g.addColorStop(1, '#ce4204')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 128)
    for (let i = 1; i < 512; i += 8) {
      c.fillStyle = 'rgba(75,18,2,.43)'
      c.fillRect(i, 0, 2, 128)
      c.fillStyle = 'rgba(255,246,181,.52)'
      c.fillRect(i + 3, 0, 2, 128)
    }
    for (let j = 0; j < 128; j += 9) {
      c.fillStyle = 'rgba(92,39,0,.28)'
      c.fillRect(0, j, 512, 2)
    }
    for (const [r, w] of [
      [3, 4],
      [8, 2],
      [12, 1],
    ]) {
      c.lineWidth = w
      c.strokeStyle = '#8d3402'
      c.strokeRect(r, r, 512 - 2 * r, 128 - 2 * r)
    }
  })
  lamp.emissive.setHex(0x6d2502)
  lamp.emissiveMap = lamp.map
  lamp.name = 'Amber fluted lens'
  return lamp
}

function createValance(body: T.Group, f: Finish) {
  const lens = createLens()
  // End of the lamp apron coincides with the leading edge of the steel wing.
  const cheek = (y: number, s: number, t: number) => {
    const d = apron(y)
    const z = opening(y)
    const x = faceX(z, y)
    const arc = t * PI * 0.5
    const corner = -1.877 + (0.15 * (0.43 - y)) / 0.205
    const width = 0.75 - 0.01 * d
    return V(mix(x, corner, 1 - Math.cos(arc)), y, s * mix(z, width, Math.sin(arc)))
  }
  const skirt = (s: number, u: number, y: number) => {
    const p = cheek(y, s, 1)
    return V(mix(p.x, -1.559, u), y, s * mix(Math.abs(p.z), 0.779, u * (1.6 - 0.6 * u)))
  }
  for (const s of [-1, 1]) {
    patch(body, 'Front apron', f.paint, 32, 14, (u, v) => cheek(mix(0.205, 0.432, v), s, u), s < 0)
    patch(body, 'Apron wings', f.paint, 10, 9, (u, v) => skirt(s, u, mix(0.205, 0.432, v)), s < 0)
    function turnPoint(u: number, v: number, layer: number) {
      const y = 0.3525 + (v - 0.5) * (0.071 + 0.009 * layer)
      const across = 0.51 + (u - 0.5) * (0.773 + 0.047 * layer + 0.037 * v)
      const t = (2 * Math.asin(across)) / PI
      const p = cheek(y, s, t)
      const bulge = 0.002 * (1 - (2 * u - 1) ** 2) + 0.002 * (1 - (2 * v - 1) ** 2)
      const depth = 0.018 - 0.006 * layer + bulge
      p.x -= depth
      p.z += s * depth * t * 0.34
      return p
    }
    for (const [i, m] of [lens, f.chrome, f.seal].entries()) {
      if (i === 0) patch(body, 'Front turn indicator', m, 28, 7, (u, v) => turnPoint(u, v, 0), s < 0)
      for (const side of [0, 1]) {
        patch(body, 'Turn signal bead', m, 28, 2, (u, v) => turnPoint(u, side, i + v))
        patch(body, 'Turn signal shoulder', m, 5, 2, (u, v) => turnPoint(side, u, i + v))
      }
    }
    for (const t of [0.061, 0.939]) {
      const p = turnPoint(t, 0.5, -0.22)
      oval(body, 'Lens screw', f.chrome, p, 0.002, 0.0035, 0.0035, 10)
    }
  }
  patch(body, 'Valance', f.paint, 44, 6, (u, v) => face(u * 2 - 1, mix(0.205, BOTTOM, v)))
  const edge = (s: number, t: number) => {
    if (t < 0.51) return face((s * t) / 0.51, 0.205)
    if (t < 0.81) return cheek(0.205, s, (t - 0.51) / 0.3)
    return skirt(s, (t - 0.81) / 0.19, 0.205)
  }
  function lip(s: number, u: number, v: number) {
    const p = edge(s, u)
    const side = smooth(0.52, 0.85, u)
    const a = v * v
    p.x -= (0.009 * v + 0.038 * a) * (1 - side)
    p.y -= 0.038 * v
    p.z += s * side * (0.004 * v + 0.013 * a)
    return p
  }
  for (const s of [-1, 1]) {
    patch(body, 'Front spoiler', f.paint, 100, 6, (u, v) => lip(s, u, v), s > 0)
    // Fold the outboard end back into the lower wing just ahead of the tire.
    patch(
      body,
      'Apron return',
      f.paint,
      6,
      19,
      (u, v) => {
        const y = mix(0.167, 0.432, v)
        const p = y < 0.205 ? lip(s, 1, (0.205 - y) / 0.038) : skirt(s, 1, y)
        p.x += 0.023 * (1 - (1 - u) ** 3)
        p.z = mix(p.z, s * 0.643, u * u)
        return p
      },
      s < 0,
    )
    patch(body, 'Apron floor', f.dark, 2, 2, (u, v) =>
      V(-1.56 + u * 0.024, 0.158 + u * 0.01, s * 0.796 * v),
    )
    patch(body, 'Chin rubber', f.dark, 100, 4, (u, v) => {
      const p = lip(s, u, 1)
      p.x -= (1 - smooth(0.52, 0.85, u)) * 0.007 * v
      p.y -= v * 0.011
      return p
    })
    patch(body, 'Chin underside', f.dark, 100, 2, (u, v) => {
      const p = lip(s, u, 1)
      p.x -= (1 - smooth(0.52, 0.85, u)) * 0.007
      p.y -= 0.011
      return p.lerp(V(-1.56, 0.158, s * 0.788 * u), v)
    })
  }
}

function createFrontPlate(body: T.Group, f: Finish) {
  const y = 0.317
  add(body, 'Plate surround', new RoundedBoxGeometry(0.013, 0.173, 0.338, 2, 0.006), f.chrome, -1.955, y)
  add(
    body,
    'Front Japanese plate',
    new T.PlaneGeometry(0.33, 0.165).rotateY(-PI / 2),
    plateMaterial(),
    -1.962,
    y,
  )
  for (const s of [-1, 1]) {
    add(body, 'Plate bracket', new T.BoxGeometry(0.027, 0.073, 0.024), f.dark, -1.942, 0.382, s * 0.105)
    add(
      body,
      'Plate bolt',
      new T.CylinderGeometry(0.0055, 0.0055, 0.005, 6).rotateZ(PI / 2),
      f.chrome,
      -1.964,
      y + 0.057,
      s * 0.105,
    )
  }
}

export function createGrille(body: T.Group, f: Finish) {
  createIntake(body, f)
  createValance(body, f)
  createBumper(body, f)
  createFrontPlate(body, f)
}
