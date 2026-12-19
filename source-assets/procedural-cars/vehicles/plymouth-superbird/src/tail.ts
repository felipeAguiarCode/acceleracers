import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { REAR, skin } from './body'
import {
  V,
  PI,
  add,
  trace,
  sweep,
  patch,
  mat,
  tex,
  spline,
  smooth,
  mix,
  clamp,
  oval,
  haloTexture,
  type Finish,
} from './geometry'

const SECTION = [
  [0.401, 2.707],
  [0.412, 2.759],
  [0.431, 2.788],
  [0.467, 2.819],
  [0.553, 2.848],
  [0.577, 2.855],
  [0.586, 2.851],
  [0.596, 2.811],
  [0.601, 2.797],
  [0.611, 2.797],
  [0.618, 2.821],
  [0.629, 2.825],
  [0.636, 2.818],
  [0.648, 2.803],
  [0.663, 2.793],
  [0.682, 2.792],
  [0.703, 2.789],
  [0.717, 2.777],
  [0.73, 2.768],
  [0.791, 2.768],
  [0.803, 2.774],
  [0.819, 2.806],
  [0.826, 2.814],
  [0.839, 2.815],
  [0.888, 2.799],
  [0.904, 2.791],
  [0.911, 2.778],
  [0.913, 2.762],
]
const TOP = 0.913,
  BOTTOM = 0.401,
  SHOULDER = 0.675
const crown = (z: number) => 0.018 * (1 - (z / 0.82) ** 2)
const deck = (x: number, z: number) => 0.94 - (0.027 * (x - 1.98)) / 0.69 + crown(z)
function cubic(t: number, a: number, b: number, c: number, d: number) {
  return (1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * c + t ** 3 * d
}
// Return the surface of the tail. The transverse coordinate is the distance
// from the vehicle centre through the flat middle, then wraps around the corner.
function tailPoint(d: number, h: number, s: number, lift = 0) {
  const half = skin(REAR, h)
  const t = clamp((d - 0.799) / 0.201)
  const lip = smooth(0.816, 0.88, d) * smooth(0.638, 0.67, h) * smooth(0.836, 0.801, h)
  const bumper = smooth(0.619, 0.61, h)
  const end = spline(SECTION, h) + lip * 0.007
  const v = clamp((d - 0.808) / 0.192)
  const width = half + 0.01 * bumper * smooth(0.415, 0.454, h)
  const z = d <= 0.808 ? d : cubic(v, 0.808, 0.897, width - 0.004, half)
  let x =
    d <= 0.799
      ? end - 0.009 * (d / 0.799) ** 2
      : cubic(t, end - 0.009, end - 0.011, REAR + 0.94 * (end - REAR), REAR)
  // Rolled edge around the plate and round reverse-lamp stampings.
  x -=
    0.017 *
    smooth(0.41, 0.46, d) *
    smooth(0.945, 0.896, d) *
    smooth(0.639, 0.651, h) *
    smooth(0.817, 0.795, h)
  const pocket = Math.max(d - (0.156 + 0.035 * clamp((h - 0.423) / 0.124)), h - 0.552)
  const socket = Math.hypot(d - 0.323, h - 0.478)
  x -= bumper * (0.054 * smooth(0.014, -0.006, pocket) + 0.027 * smooth(0.073, 0.046, socket))
  const y = h + smooth(0.826, TOP, h) * crown(z)
  const a = PI * 0.5 * t ** 4
  return V(x + lift * Math.cos(a), y, s * (z + lift * Math.sin(a)))
}
function graphic(name: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const m = mat(0xffffff, 0.124, 0.331)
  m.name = name
  m.map = tex(w, h, draw)
  m.alphaTest = 0.35
  return m
}
function plate(g: T.Group, f: Finish) {
  const tag = graphic('HEMI • 1970', 1024, 512, (c) => {
    c.fillStyle = '#080910'
    c.fillRect(0, 0, 1024, 512)
    c.lineWidth = 7
    c.strokeStyle = '#ededda'
    c.beginPath()
    c.roundRect(13, 13, 998, 486, 30)
    c.stroke()
    c.textAlign = 'center'
    c.font = 'bold 87px sans-serif'
    c.fillStyle = '#ec982d'
    c.fillText('19     MICHIGAN     70', 512, 93, 909)
    c.fillStyle = '#f9f6df'
    c.font = '900 335px Arial,sans-serif'
    c.fillText('HEMI', 512, 381, 913)
    c.font = 'bold 60px sans-serif'
    c.fillText('MOTOR CITY', 512, 464)
  })
  add(g, 'Plate bezel', new RoundedBoxGeometry(0.012, 0.16, 0.313, 2, 0.004), f.chrome, 2.804, 0.477, 0)
  patch(g, 'HEMI tag', tag, 4, 4, (u, v) => V(2.811, 0.477 + 0.1524 * (v - 0.5), 0.3048 * (0.5 - u)))
  for (const s of [-1, 1]) {
    for (const y of [0.418, 0.535])
      oval(g, 'Tag screw', f.chrome, V(2.814, y, s * 0.092), 0.003, 0.005, 0.005, 12)
    const ctr = V(2.813, 0.478, s * 0.323)
    const lens = mat(0xc4cac5, 0.392, 0.245)
    lens.name = 'Reverse lamps'
    oval(g, 'Lamp cup', f.seal, ctr, 0.025, 0.053, 0.053, 28)
    oval(g, 'White lens', lens, ctr.clone().add(V(0.019, 0, 0)), 0.01, 0.0385, 0.0385, 26)
    for (const [rad, r, dx] of [
      [0.055, 0.005, 0.012],
      [0.045, 0.0027, 0.016],
      [0.036, 0.0015, 0.022],
      [0.015, 0.001, 0.028],
    ]) {
      add(
        g,
        'Bezel',
        new T.TorusGeometry(rad, r, 8, 37),
        f.chrome,
        ctr.x + dx,
        ctr.y,
        ctr.z,
      ).rotation.y = PI / 2
    }
    for (const sign of [-1, 1])
      oval(
        g,
        'Lamp mounting',
        f.dark,
        V(2.832, 0.478 + sign * 0.043, s * 0.323),
        0.002,
        0.002,
        0.002,
        10,
      )
    for (const [z, h] of [
      [0.292, 0.548],
      [0.827, 0.546],
      [0.786, 0.435],
    ]) {
      oval(g, 'Bumper bolt', f.chrome, tailPoint(z, h, s, 0.001), 0.006, 0.011, 0.011, 14)
    }
  }
}
function panels(g: T.Group, f: Finish) {
  const bumper = mat(0xc2c7ce, 0.802, 0.19)
  bumper.name = 'Chrome bumper'
  bumper.emissive.setHex(0x272726)
  const rows = SECTION.flatMap(([h], i) => {
    const b = SECTION[i + 1]?.[0]
    if (!b) return [h]
    const n = Math.max(2, Math.ceil((b - h) / (h < 0.6 ? 0.0035 : 0.006)))
    return Array.from({ length: n }, (_, i) => mix(h, b, i / n))
  })
  for (const s of [-1, 1]) {
    for (const [name, m, lo, hi] of [
      ['Bumper', bumper, BOTTOM, 0.601],
      ['Bumper welt', f.seal, 0.601, 0.611],
      ['Trunk fascia', f.paint, 0.611, TOP],
    ] as const) {
      const heights = rows.filter((y) => y >= lo - 1e-7 && y <= hi + 1e-7)
      patch(
        g,
        name,
        m,
        151,
        heights.length - 1,
        (u, v) => tailPoint(u, heights[Math.round(v * (heights.length - 1))], s),
        s > 0,
      )
    }
    patch(
      g,
      'Upper return',
      f.paint,
      97,
      10,
      (u, v) => {
        const p = tailPoint(u, TOP, s)
        const z = mix(s * 0.82 * u, p.z, v)
        return V(mix(REAR, p.x, v), TOP + crown(z), z)
      },
      s < 0,
    )
    patch(g, 'Rear valance', f.seal, 68, 6, (u, v) =>
      tailPoint(u, BOTTOM, s).lerp(V(REAR - 0.62, 0.33, 0.702 * s * u), v),
    )
    sweep(
      g,
      'Trunk seam',
      f.dark,
      0.0024,
      (t) => V(mix(REAR, tailPoint(SHOULDER, TOP, s).x, t), TOP + crown(SHOULDER), s * SHOULDER),
      25,
    )
    sweep(g, 'Outer reveal', f.seal, 0.0024, (t) => tailPoint(SHOULDER, mix(TOP, 0.785, t), s, 0.001))
    sweep(g, 'Lower reveal', f.seal, 0.0022, (t) => tailPoint(0.791, mix(0.666, 0.611, t), s, 0.001))
    // A flange on the reverse of the butt joint keeps the well closed on oblique views.
    patch(g, 'Tail hem', f.paint, 3, 92, (u, v) => {
      const h = mix(BOTTOM, TOP - 0.00029, 1 - (1 - v) ** 1.65)
      return V(REAR + 0.014 * (u - 0.5), h, s * (skin(REAR, h) - 0.002))
    })
  }
  plate(g, f)
}
function badges(g: T.Group, f: Finish) {
  const letter = graphic('P L Y M O U T H', 1408, 80, (c) => {
    c.textAlign = 'center'
    c.font = '900 63px Georgia,serif'
    for (let i = 0; i < 8; i++) {
      const x = 88 + i * 176
      c.lineWidth = 7
      c.strokeStyle = '#222329'
      c.strokeText('PLYMOUTH'[i], x + 1, 64)
      c.fillStyle = '#e0dedd'
      c.fillText('PLYMOUTH'[i], x, 61)
    }
  })
  patch(g, 'Plymouth script', letter, 45, 4, (u, v) => {
    const z = 0.832 * (0.5 - u)
    return tailPoint(Math.abs(z), 0.653 + v * 0.034, z < 0 ? -1 : 1, 0.002)
  })
  const script = graphic('Road Runner script', 512, 68, (c) => {
    c.textAlign = 'center'
    c.font = 'italic bold 62px Georgia,serif'
    c.lineWidth = 7
    c.strokeStyle = '#0b0a0a'
    c.strokeText('road runner', 256, 52, 485)
    c.fillStyle = '#e9e6d9'
    c.fillText('road runner', 256, 51, 485)
  })
  patch(g, 'Trunk badge', script, 24, 4, (u, v) =>
    tailPoint(0.484 + 0.174 * u, 0.855 + 0.022 * v, -1, 0.003),
  )
  const lock = tailPoint(0, 0.768, 1, 0.002)
  oval(g, 'Trunk lock', f.chrome, lock, 0.016, 0.018, 0.018, 24)
  oval(g, 'Lock recess', f.dark, lock.add(V(0.009, 0, 0)), 0.009, 0.0115, 0.0115, 22)
  add(g, 'Key slot', new T.BoxGeometry(0.003, 0.013, 0.0018), f.chrome, lock.x + 0.009, lock.y, 0)
}

function lampOptics() {
  const material = mat(0xffffff, 0.24, 0.218)
  material.name = 'Twin slot tail lamps'
  const ribbed = (c: CanvasRenderingContext2D, emissive: boolean) => {
    c.fillStyle = emissive ? '#240200' : '#700406'
    c.fillRect(0, 0, 1024, 128)
    for (const x of [457, 749]) {
      const b = c.createRadialGradient(x, 64, 0, x, 64, 154)
      b.addColorStop(0, emissive ? '#ff9c62' : '#ff5243')
      b.addColorStop(0.49, emissive ? '#ff2a10' : '#d80c19')
      b.addColorStop(0.77, emissive ? '#880506' : '#a30810')
      b.addColorStop(1, '#81061000')
      c.fillStyle = b
      c.fillRect(x - 160, 0, 320, 128)
    }
    c.lineWidth = 2
    for (let i = 0; i < 1024; i += 9) {
      c.fillStyle = '#00000057'
      c.fillRect(i, 0, 2, 128)
      c.fillStyle = '#ffdcac33'
      c.fillRect(i + 2, 0, 2, 128)
    }
    for (let i = 0; i < 128; i += 10) {
      c.fillStyle = '#00000031'
      c.fillRect(0, i, 1024, 1.7)
      c.fillStyle = '#ffdfa432'
      c.fillRect(0, i + 2, 1024, 1.8)
    }
    for (const x of [232, 590, 894]) {
      c.fillStyle = '#170000d2'
      c.fillRect(x, 0, 6, 128)
      c.fillStyle = '#ffeddf36'
      c.fillRect(x + 7, 0, 3, 128)
    }
    const shade = c.createLinearGradient(0, 0, 0, 128)
    shade.addColorStop(0, '#00000085')
    shade.addColorStop(0.28, '#00000000')
    shade.addColorStop(0.81, '#00000000')
    shade.addColorStop(1, '#00000093')
    c.fillStyle = shade
    c.fillRect(0, 0, 1024, 128)
  }
  material.map = tex(1024, 128, (c) => ribbed(c, false))
  material.emissiveMap = tex(1024, 128, (c) => ribbed(c, true))
  material.emissive.setHex(0xff3315)
  return material
}
function lampBezels(g: T.Group, f: Finish) {
  const ruby = lampOptics()
  const seal = mat(0x220a0a, 0.18, 0.58)
  seal.name = 'Rear light gasket'
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1408,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  for (const s of [-1, 1]) {
    // Rounded, inward pointed overhang above the recess. The horizontal bar
    // spans the same pressing as both lenses.
    const backing = (u: number, v: number, d = 0) => {
      const t = v * 2 - 1
      const start = 0.432 + 0.078 * Math.abs(t) ** 1.625
      const end = 0.898 - 0.013 * t - 0.021 * t ** 8
      const z = mix(start, end, u)
      return V(
        2.8 - 0.009 * z * z - 0.012 * u ** 7 - 0.016 * smooth(-0.64, 0.21, t) + d,
        0.723 + 0.069 * t,
        s * z,
      )
    }
    patch(g, 'Light frames', f.paint, 48, 26, (u, v) => backing(u, v))
    for (const i of [0, 1])
      for (const fn of [(t: number) => backing(t, i), (t: number) => backing(i, t)]) {
        patch(g, 'Lamp pressing', f.paint, 38, 6, (u, v) => fn(u).add(V(-v * 0.062, 0, -s * 0.007 * v)))
        sweep(g, 'Taillight gasket', seal, 0.00155, fn, 52)
        sweep(g, 'Lip', f.paint, 0.0036, (t) => fn(t).add(V(0.0011, 0, 0)), 52)
      }
    for (const tier of [-1, 1]) {
      const slot = (u: number, v: number, r = 0) => {
        const q = tier > 0 ? v : 1 - v
        const start = 0.478 + 0.029 * q + 0.014 * q ** 8 + 0.004 * (1 - q) ** 7
        const end = 0.876 - 0.006 * tier - 0.005 * q - 0.007 * q ** 7 - 0.004 * (1 - q) ** 7
        const z = mix(start, end, u)
        const y = 0.723 + tier * (0.009 + 0.043 * q - 0.006 * (1 - u) ** 34 + 0.0004 * Math.sin(u * PI))
        return V(
          2.804 -
            0.009 * z * z -
            0.01 * u ** 7 -
            0.016 * smooth(-0.64, 0.21, (y - 0.723) / 0.069) +
            0.0015 * Math.sin(v * PI) +
            r,
          y,
          s * z,
        )
      }
      patch(g, 'Ribbed lens', ruby, 61, 13, (u, v) => slot(u, v), s > 0)
      for (const i of [0, 1]) {
        for (const fn of [
          (t: number, r: number) => slot(t, i, r),
          (t: number, r: number) => slot(i, t, r),
        ]) {
          sweep(g, 'Recess shade', seal, 0.0026, (t) => fn(t, 0.0003), 32)
          sweep(g, 'Lens lip', f.paint, 0.0036, (t) => fn(t, 0.0045), 44)
        }
      }
    }
    sweep(g, 'Body-colour lamp divider', f.paint, 0.007, (t) => backing(0.091 + 0.875 * t, 0.5, 0.009))
    for (const z of [0.646, 0.771]) {
      const flare = new T.Sprite(halo)
      flare.position.set(2.838, 0.723, s * z)
      flare.scale.set(0.261, 0.198, 1)
      g.add(flare)
    }
  }
  return (brake: boolean, on: boolean) => {
    ruby.emissiveIntensity = brake ? 4.2 : on ? 1.35 : 0.012
    halo.opacity = brake ? 0.63 : on ? 0.177 : 0
  }
}
function exhaust(g: T.Group, f: Finish) {
  const skin = mat(0x414346, 0.782, 0.413)
  skin.name = 'Silencer shell'
  const metal = mat(0xc1c2bc, 0.861, 0.251)
  metal.name = 'Stainless exhaust tips'
  const black = mat(0x070605, 0.003, 0.941)
  black.name = 'Exhaust bore'
  const tank = mat(0x24292e, 0.63, 0.44)
  tank.name = 'Fuel tank'
  add(g, 'Tank', new RoundedBoxGeometry(0.741, 0.136, 0.597, 3, 0.037), tank, 2.234, 0.317)
  for (const s of [1, -1]) {
    add(
      g,
      'Tank strap',
      new RoundedBoxGeometry(0.736, 0.149, 0.024, 2, 0.007),
      skin,
      2.234,
      0.318,
      0.216 * s,
    )
    add(
      g,
      'Rail',
      new RoundedBoxGeometry(0.782, 0.084, 0.081, 2, 0.01),
      f.dark,
      2.236,
      0.328,
      0.539 * s,
    ).rotation.z = 0.112
  }
  for (const s of [1, -1]) {
    const z = 0.393 * s
    trace(g, 'Exhaust pipe', skin, 0.031, [
      V(1.263, 0.252, 0.184 * s),
      V(1.528, 0.298, 0.197 * s),
      V(1.754, 0.275, 0.347 * s),
      V(1.906, 0.263, z),
    ])
    const pipe = (m: T.Material, r: number, start: number, end: number, y: number, open = false) => {
      const wall = add(
        g,
        'Exhaust',
        new T.CylinderGeometry(r, r, end - start, 32, 1, open),
        m,
        0.5 * (start + end),
        y,
        z,
      )
      wall.rotation.z = PI / 2
      return wall
    }
    const muffler = pipe(skin, 0.064, 1.892, 2.344, 0.265)
    muffler.scale.z = 1.48
    for (const x of [1.899, 2.313, 2.339]) pipe(metal, 0.066, x - 0.005, x + 0.005, 0.265).scale.z = 1.48
    trace(g, 'Resonator outlet', skin, 0.034, [
      V(2.324, 0.265, z),
      V(2.411, 0.269, z),
      V(2.554, 0.319, z),
      V(2.661, 0.321, z),
    ])
    pipe(metal, 0.044, 2.593, 2.817, 0.321, true)
    pipe(black, 0.041, 2.592, 2.817, 0.321, true)
    pipe(black, 0.041, 2.664, 2.692, 0.321)
    add(
      g,
      'Rolled outlet',
      new T.TorusGeometry(0.0425, 0.0019, 8, 47),
      f.chrome,
      2.817,
      0.321,
      z,
    ).rotation.y = PI / 2
    trace(g, 'Mount', skin, 0.005, [
      V(2.604, 0.408, z - 0.061),
      V(2.604, 0.32, z - 0.051),
      V(2.604, 0.27, z),
      V(2.604, 0.316, z + 0.05),
      V(2.604, 0.399, z + 0.057),
    ])
  }
}
export function createTail(body: T.Group, f: Finish) {
  panels(body, f)
  badges(body, f)
  exhaust(body, f)
  return lampBezels(body, f)
}

// Chord width tapers upwards. A five-station airfoil around each section
// rolls the leading edge, two broad faces, and the narrow trailing radius.
const PYLON = [
  [0, 1.993, 2.534, 0.039],
  [0.009, 1.993, 2.534, 0.039],
  [0.014, 2.005, 2.529, 0.034],
  [0.023, 2.022, 2.531, 0.028],
  [0.042, 2.041, 2.537, 0.026],
  [0.191, 2.2, 2.604, 0.025],
  [0.346, 2.369, 2.675, 0.024],
  [0.512, 2.548, 2.748, 0.021],
  [0.572, 2.609, 2.777, 0.02],
  [0.612, 2.655, 2.794, 0.019],
  [0.627, 2.673, 2.797, 0.019],
  [0.631, 2.679, 2.793, 0.017],
]
const chord = (u: number, h: number) => mix(spline(PYLON, h), spline(PYLON, h, 2), u)
const breadth = (u: number, h: number) => {
  const nose = Math.sqrt(1 - (1 - smooth(0, 0.088, u)) ** 2)
  const tail = Math.sqrt(1 - smooth(0.96, 1, u) ** 2)
  return (1 - 0.38 * u * u) * nose * tail * spline(PYLON, h, 3)
}
function post(u: number, h: number, s: number, face: number) {
  const x = chord(u, h)
  const z = 0.768 + face * breadth(u, h) - 0.019 * h
  const y = h + mix(deck(x, z), 0.929, smooth(0.02, 0.61, h))
  return V(x, y, s * z)
}
function wingDisc() {
  // Original 426 crest with a checkered band and stylised speed wing.
  return graphic('Superbird • 426 crest', 640, 640, (c) => {
    c.translate(320, 320)
    const ring = (r: number, color: string, w: number) => {
      c.strokeStyle = color
      c.lineWidth = w
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * PI)
      c.stroke()
    }
    ring(302, '#121621', 5)
    ring(294, '#fff5d8', 4)
    ring(254, '#13151a', 77)
    ring(218, '#fff5dc', 5)
    const arcText = (str: string, ang: number, r: number, up: number) => {
      c.font = '900 62px Arial,sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = '#fff9db'
      for (let i = 0; i < str.length; i++) {
        c.save()
        c.rotate((i / (str.length - 1) - 0.5) * ang * up)
        c.fillText(str[i], 0, -r * up, 53)
        c.restore()
      }
    }
    arcText('SUPERBIRD', 2.58, 254, 1)
    arcText('PLYMOUTH', 2.35, 254, -1)
    c.fillStyle = '#ef611a'
    for (const s of [1, -1]) {
      c.beginPath()
      c.arc(s * 254, 0, 12, 0, 2 * PI)
      c.fill()
    }
    c.beginPath()
    c.arc(0, 0, 214, 0, 2 * PI)
    c.clip()
    c.fillStyle = '#fcad18'
    c.fillRect(-214, -214, 428, 428)
    c.fillStyle = '#e63a14'
    c.fillRect(-214, -89, 428, 196)
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 12; i++) {
        c.fillStyle = (i + j) % 2 ? '#191822' : '#fffadd'
        c.fillRect(-216 + 36 * i, 109 + 36 * j, 36, 36)
      }
    }
    c.fillStyle = '#0e1835'
    c.fill(new Path2D('M-114 -104L160 -181L100 -119L-76 -84Z'))
    c.fill(new Path2D('M-66 -82L117 -112L78 -84L-31 -65Z'))
    c.lineWidth = 18
    c.strokeStyle = '#0d1120'
    c.fillStyle = '#fffef1'
    c.font = 'italic 900 194px sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.strokeText('426', -8, 14, 382)
    c.fillText('426', -8, 14, 382)
  })
}
function blade(u: number, v: number) {
  const t = 0.5 - 0.5 * Math.cos(2 * PI * u)
  const thick = 0.017 * (0.983 - 0.61 * t) * Math.sin(PI * 2 * u)
  const z = 0.757 * v
  return V(2.618 + 0.154 * t + 0.007 * v * v, 1.525 + 0.019 * t + thick + 0.004 * (1 - v * v), z)
}
export function createWing(wing: T.Group, f: Finish) {
  const crest = wingDisc()
  patch(wing, 'High aerofoil', f.paint, 74, 72, (u, v) => blade(u, 2 * v - 1))
  for (const s of [-1, 1]) {
    for (const face of [-1, 1]) {
      const geometry = (u: number, v: number) => {
        const t = 0.5 - 0.5 * Math.cos(PI * u)
        return post(t, 0.631 * v, s, face)
      }
      patch(wing, 'Swept wing upright', f.paint, 64, 89, geometry, s * face < 0)
      for (const t of [0, 1]) sweep(wing, 'Upright edge', f.paint, 0.0023, (v) => geometry(t, v), 81)
      sweep(wing, 'Wing pad', f.dark, 0.0013, (t) => geometry(t, 0.001), 55)
      sweep(wing, 'Foot return', f.paint, 0.0033, (t) => geometry(t, 0.015), 56)
    }
    patch(wing, 'Upright cap', f.paint, 38, 7, (u, v) => post(u, 0.631, s, 2 * v - 1))
    patch(wing, 'Foot', f.paint, 44, 9, (u, v) => post(u, 0, s, 2 * v - 1))
    patch(wing, 'Blade end', f.paint, 43, 5, (u, v) => blade(u * 0.5, s).lerp(blade(1 - u * 0.5, s), v))
    for (const [x, h] of [
      [2.664, 0.6],
      [2.745, 0.606],
    ]) {
      const u = (x - chord(0, h)) / (chord(1, h) - chord(0, h))
      const p = post(u, h, s, 1)
      oval(wing, 'Adjustment cup', f.dark, p, 0.0082, 0.0082, 0.0028, 18)
      add(
        wing,
        'Adjuster',
        new T.CylinderGeometry(0.006, 0.006, 0.004, 6),
        f.chrome,
        p.x,
        p.y,
        p.z + 0.003 * s,
      ).rotation.x = PI / 2
    }
    patch(
      wing,
      'Quarter race crest',
      crest,
      28,
      26,
      (u, v) => {
        const h = 0.047 + 0.235 * v
        const x = 2.439 + 0.231 * s * (u - 0.5)
        const t = (x - chord(0, h)) / (chord(1, h) - chord(0, h))
        return post(clamp(t), h, s, 1).add(V(0, 0, 0.002 * s))
      },
      s < 0,
    )
  }
}
