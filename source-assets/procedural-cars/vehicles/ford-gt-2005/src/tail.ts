import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  clamp,
  haloTexture,
  mat,
  mix,
  oval,
  patch,
  PI,
  smooth,
  spline,
  sweep,
  tex,
  V,
  type Finish,
} from './geometry'
import { top, side, REAR, edgeY, edgeZ, sillY } from './shape'

const SEAM = edgeY(REAR)
const BASE = sillY(REAR)
const CORNER = 0.757
const RIM = 0.875
const rearX = [
  [BASE, 2.066],
  [0.21, 2.087],
  [0.269, 2.119],
  [0.337, 2.139],
  [0.43, 2.142],
  [0.493, 2.146],
  [0.506, 2.151],
  [0.56, 2.144],
  [0.7, 2.134],
  [0.738, 2.135],
  [0.754, 2.139],
  [SEAM, 2.145],
  [0.797, 2.154],
  [0.842, 2.176],
  [0.862, 2.182],
  [RIM, 2.18],
]

// Traverse the Kamm tail, beginning on the centre line and folding onto
// the outer rear quarters. Keep the clamshell and sill on common contours.
function edge(a: number, y: number, s: number, offset = 0) {
  const t = clamp((a - CORNER) / (1 - CORNER))
  const sideY = Math.min(y, SEAM)
  const w = side(REAR, sideY, 1).z
  const z = a <= CORNER ? a : CORNER + (w - CORNER) * (1 - (1 - t) ** 2.35 - 0.1 * t * (1 - t))
  const u = Math.min(a / CORNER, 1)
  const f = 0.091 * t + 0.909 * t * t
  const face = spline(rearX, y) - 0.026 * u * u
  const x = mix(face, REAR, f)
  const theta = (Math.min(1, t * 2.7) * PI) / 2
  const rise = smooth(SEAM, RIM, y)
  const corner = (1 - smooth(0.55, 1, a)) * (-0.004 * u * u) - 0.073 * smooth(0.708, 1, a)
  const returnY = mix(corner, SEAM - RIM, f)
  // A returned flange into the lower opening keeps the diffuser recessed.
  const lower = smooth(0.362, 0.326, y) * smooth(0.625, 0.569, z)
  const bottom = 0.153 * lower * (1 - smooth(0.626, 0.739, a))
  const lip = smooth(0.495, 0.51, y) * smooth(0.755, 0.744, y) * smooth(0.781, 0.757, z)
  const window = Math.hypot(Math.max(0, z - 0.682), Math.max(0, Math.abs(y - 0.626) - 0.029))
  const undercut = smooth(0.106, 0.085, window) * lip * 0.046
  return V(
    x - bottom - undercut + offset * Math.cos(theta),
    y + returnY * rise,
    (z + offset * Math.sin(theta)) * s,
  )
}

function shell(body: T.Group, hatch: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    const section = (parent: T.Group, y0: number, y1: number, rows: number, n: number) => {
      patch(
        parent,
        'GT • rear quarters',
        f.paint,
        n,
        rows,
        (u, v) => edge(u, mix(y0, y1, v), s),
        s > 0,
      )
    }
    section(body, BASE, 0.38, 26, 100)
    section(body, 0.38, 0.486, 6, 100)
    section(body, 0.486, SEAM, 50, 100)
    section(hatch, SEAM, RIM, 16, 100)
    const cap = (u: number, v: number) => {
      const a = u < 0.82 ? (u / 0.82) * CORNER : mix(CORNER, 1, (u - 0.82) / 0.18)
      const seam = top(REAR, s * edgeZ(REAR) * u)
      const p = edge(a, RIM, s)
      const pt = seam.clone().lerp(p, v)
      const pitch = smooth(0.51, 1, v)
      pt.y = mix(seam.y, p.y, 0.23 * v + 0.77 * pitch)
      pt.y -= 0.009 * Math.sin(v * PI) * (1 - smooth(0.7, 1, u))
      return pt
    }
    patch(hatch, 'GT • integrated ducktail', f.paint, 100, 25, cap, s < 0)
    sweep(hatch, 'Rear deck reveal', f.seal, 0.0021, (t) => edge(t, SEAM, s, 0.0004), 92)
    patch(hatch, 'Clamshell inner return', f.dark, 100, 4, (u, v) =>
      edge(u, SEAM, s).lerp(V(REAR, 0.79 - 0.013 * u, u * 0.868 * s), v),
    )
    patch(body, 'Rear crosspanel', f.dark, 100, 4, (u, v) =>
      edge(u, SEAM, s).lerp(V(REAR, 0.713, 0.837 * u * s), v),
    )
    patch(body, 'Rear aero pan', f.dark, 100, 4, (u, v) =>
      edge(u, BASE, s).lerp(V(REAR, 0.175, 0.837 * u * s), v),
    )
    // Fill subpixel differences between the two independently tessellated cuts.
    patch(body, 'Quarter backing', f.paint, 2, 56, (u, v) =>
      side(REAR, mix(BASE, SEAM, v), s).add(V((u - 0.5) * 0.012, 0, -0.0023 * s)),
    )
    patch(hatch, 'Clamshell backing', f.paint, 2, 68, (u, v) =>
      top(REAR, s * edgeZ(REAR) * (1 - (1 - v) ** 2)).add(V((u - 0.5) * 0.012, -0.0022, -0.0011 * s)),
    )
    patch(body, 'Internal tail skirt', f.dark, 20, 2, (u, v) =>
      side(REAR, mix(BASE, SEAM, u), s).lerp(V(REAR, 0.4, 0.744 * s), v),
    )
  }
}

// A repeated grid of machined square holes is baked into the material.
// The upper screen and diffuser use different aperture sizes.
function grilleMaterial() {
  const m = mat(0xffffff, 0.22, 0.46)
  m.name = 'GT • rear mesh'
  const t = tex(128, 128, (c) => {
    c.fillStyle = '#25292e'
    c.fillRect(0, 0, 128, 128)
    for (let x = 0; x < 128; x += 32)
      for (let y = 0; y < 128; y += 32) {
        c.beginPath()
        c.roundRect(x + 1, y + 1, 30, 30, 4)
        c.fillStyle = '#383d43'
        c.fill()
        c.beginPath()
        c.roundRect(x + 1, y + 3, 30, 29, 4)
        c.fillStyle = '#13151b'
        c.fill()
        c.beginPath()
        c.roundRect(x + 3, y + 4, 26, 25, 4)
        c.fillStyle = '#050507'
        c.fill()
      }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  m.map = t
  return m
}
function grille(body: T.Group, f: Finish) {
  const screen = grilleMaterial()
  const mask = mat(0x080a0d, 0.18, 0.54)
  mask.name = 'GT • grille gasket'
  // Rounded rectangle with very large outer corners curving around both lights.
  const frame = (z: number, y: number) =>
    2.124 - 0.026 * (z / 0.757) ** 2 + 0.002 * Math.cos((y - 0.62) * 15)
  function aperture(z: number, r: number) {
    const a = Math.max(0, Math.abs(z) - 0.664)
    return Math.sqrt(Math.max(0, r * r - a * a)) + 0.021
  }
  function panel(r: number, d: number, m: T.Material) {
    const p = patch(body, 'GT • light recess', m, 112, 12, (u, v) => {
      const z = (1 - 2 * u) * (0.664 + r)
      const y = 0.626 + aperture(z, r) * (2 * v - 1)
      return V(frame(z, y) + d, y, z)
    })
    if (m === screen) {
      const g = p.geometry,
        pos = g.getAttribute('position'),
        uv = g.getAttribute('uv')
      for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) * 25.5, pos.getY(i) * 25.5)
    }
  }
  panel(0.098, -0.006, mask)
  panel(0.094, 0, screen)
  for (const s of [-1, 1]) {
    const upper = (u: number) => {
      const z = (1 - 2 * u) * (0.664 + 0.098)
      const y = 0.626 + aperture(z, 0.098) * s
      return V(frame(z, y) - 0.001, y, z)
    }
    sweep(body, 'GT • bezel', f.dark, 0.004, upper, 149)
    patch(body, 'GT • grille inner wall', f.dark, 144, 3, (u, v) => {
      const p = upper(u)
      return V(p.x + 0.018 * v, p.y + s * 0.007 * v, p.z * (1 + v * 0.009))
    })
    patch(body, 'GT • grille end cap', mask, 2, 4, (u, v) => {
      const y = 0.604 + 0.044 * v
      return V(
        frame(0.762, y) - 0.001 + 0.018 * u,
        y + 0.007 * u * (v * 2 - 1),
        s * 0.762 * (1 + 0.009 * u),
      )
    })
    const place = (z: number, y: number) => V(2.144 - 0.051 * z * z, y, s * z)
    sweep(body, 'Airbox edge', mask, 0.004, (t) => place(0.754, mix(0.601, 0.651, t)), 10)
  }
  // Lower intake screen follows the slope of the undertray.
  const intake = patch(body, 'GT • under bumper mesh', screen, 52, 10, (u, v) => {
    const y = 0.17 + 0.188 * v
    const z = (1 - 2 * u) * mix(0.554, 0.602, v)
    return V(2.003 + 0.023 * v - 0.012 * z * z, y, z)
  })
  const pos = intake.geometry.attributes.position,
    uv = intake.geometry.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 18 * pos.getZ(i), 18 * pos.getY(i))
  for (const s of [-1, 1]) {
    patch(body, 'GT • vent end', f.dark, 7, 10, (u, v) => {
      const a = V(2.003 + 0.023 * v, 0.17 + 0.18 * v, mix(0.554, 0.602, v) * s)
      return a.lerp(edge(0.609, mix(0.189, 0.35, v), s), u)
    })
  }
}
function rearBar(body: T.Group, f: Finish) {
  const bar = new RoundedBoxGeometry(0.155, 0.139, 1.511, 5, 0.024)
  const pos = bar.getAttribute('position')
  for (let j = 0; j < pos.count; j++) {
    const x = pos.getX(j),
      y = pos.getY(j),
      z = pos.getZ(j)
    const w = Math.abs(z) / 0.755
    const shapeZ = z * (1 + (0.012 * y) / 0.0695)
    const end = Math.pow(w, 7) * 0.014
    pos.setXYZ(
      j,
      2.19 + x - 0.029 * w * w - end,
      y * (1 - 0.142 * w * w) + 0.419 + 0.005 * w * w,
      shapeZ,
    )
  }
  bar.computeVertexNormals()
  add(body, 'GT • bumper blade', bar, f.paint)
  for (const s of [-1, 1]) {
    const barSupport = new RoundedBoxGeometry(0.14, 0.094, 0.125, 2, 0.012)
    add(body, 'GT • bumper support', barSupport, f.dark, 2.104, 0.421, s * 0.411)
  }
}

function plate(body: T.Group, f: Finish) {
  const plate = mat(0xffffff, 0.147, 0.35)
  plate.name = 'Michigan • GT 05'
  const frame = mat(0x111317, 0.56, 0.32)
  const artwork = tex(1024, 512, (c) => {
    c.fillStyle = '#063073'
    c.fillRect(0, 0, 1024, 512)
    c.strokeStyle = '#e9f2ff'
    c.lineWidth = 7
    c.beginPath()
    c.roundRect(12, 12, 1000, 488, 23)
    c.stroke()
    c.fillStyle = '#f3fbff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 73px Arial'
    c.fillText('MICHIGAN', 512, 73)
    c.font = 'bold 39px Arial'
    c.fillText('G R E A T   L A K E S', 512, 462)
    c.font = 'bold 292px Arial'
    c.fillText('GT', 253, 287, 355)
    c.fillText('05', 761, 287, 344)
    c.beginPath()
    c.ellipse(512, 273, 77, 34, 0, 0, 2 * PI)
    c.lineWidth = 6
    c.stroke()
    c.font = 'italic bold 53px Georgia,serif'
    c.fillText('Ford', 512, 275, 106)
    c.font = 'bold 26px Arial'
    c.fillStyle = '#efb526'
    c.fillRect(845, 38, 125, 61)
    c.fillStyle = '#18181a'
    c.fillText('MAY 05', 907, 70, 109)
  })
  plate.map = artwork
  plate.emissiveMap = artwork
  plate.emissive.setHex(0xfff8eb)
  const box = (m: T.Material, x: number, w: number, h: number, d: number) => {
    add(body, 'US licence plate carrier', new RoundedBoxGeometry(d, h, w, 3, 0.008), m, x, 0.624, 0)
  }
  box(frame, 2.125, 0.362, 0.196, 0.031)
  box(f.chrome, 2.143, 0.316, 0.161, 0.005)
  const label = patch(body, 'Michigan 2005', plate, 1, 1, (u, v) =>
    V(2.146, 0.624 + (v - 0.5) * 0.152, (0.5 - u) * 0.305),
  )
  label.renderOrder = 1
  for (const s of [-1, 1]) {
    for (const c of [-1, 1]) {
      oval(
        body,
        'Plate fixing',
        f.chrome,
        V(2.147, 0.624 + 0.06 * c, 0.089 * s),
        0.003,
        0.0045,
        0.0045,
        10,
      )
    }
    add(
      body,
      'Number plate lamp',
      new RoundedBoxGeometry(0.022, 0.04, 0.021, 2, 0.005),
      f.dark,
      2.147,
      0.624,
      s * 0.166,
    )
  }
  return (lit: boolean) => {
    plate.emissiveIntensity = lit ? 0.39 : 0
  }
}

function lamps(body: T.Group, hatch: T.Group, f: Finish) {
  const silver = mat(0xfaf9f4, 0.29, 0.17)
  silver.name = 'GT • clear centre lens'
  silver.emissive.setHex(0xa1a4b1)
  silver.emissiveIntensity = 0.325
  silver.map = tex(512, 512, (c) => {
    const g = c.createRadialGradient(252, 233, 7, 256, 256, 244)
    g.addColorStop(0, '#e6e6df')
    g.addColorStop(0.17, '#727f86')
    g.addColorStop(0.37, '#d8dde0')
    g.addColorStop(0.82, '#a7b3b6')
    g.addColorStop(0.92, '#656571')
    g.addColorStop(1, '#323744')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
    c.lineWidth = 3
    for (let a = 0; a < PI * 2; a += PI / 52) {
      c.beginPath()
      c.moveTo(256 + Math.cos(a) * 38, 256 + Math.sin(a) * 38)
      c.lineTo(256 + Math.cos(a) * 253, 256 + Math.sin(a) * 253)
      c.strokeStyle = '#ffffff63'
      c.stroke()
    }
    for (let r = 25; r < 224; r += 12) {
      c.beginPath()
      c.arc(256, 256, r, 0, 2 * PI)
      c.strokeStyle = '#23242d66'
      c.stroke()
    }
  })
  const ruby = mat(0xffffff, 0.18, 0.21)
  ruby.name = 'GT • ruby taillight rings'
  ruby.map = tex(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512)
    for (const [n, color] of [
      [0, '#7e0b11'],
      [0.085, '#ca1b22'],
      [0.22, '#97060d'],
      [0.49, '#630308'],
      [0.74, '#da0913'],
      [0.91, '#f12423'],
      [1, '#85030c'],
    ] as const)
      g.addColorStop(n, color)
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
    for (let x = 0; x < 512; x += 13) {
      c.fillStyle = '#ffd0ad30'
      c.fillRect(x, 0, 3, 512)
      c.fillStyle = '#57061338'
      c.fillRect(x + 6, 0, 3, 512)
    }
    for (let y = 0; y < 512; y += 13) {
      c.fillStyle = '#fff6d732'
      c.fillRect(0, y, 512, 2)
      c.fillStyle = '#5003093e'
      c.fillRect(0, y + 7, 512, 3)
    }
    for (let r = 149; r < 253; r += 9) {
      c.beginPath()
      c.arc(256, 256, r, 0, PI * 2)
      c.lineWidth = 2
      c.strokeStyle = '#96050462'
      c.stroke()
    }
  })
  const red = mat(0x780107, 0.155, 0.29)
  red.name = 'GT • marker red'
  const high = mat(0x8a0612, 0.16, 0.24)
  high.name = 'GT • high stop lamp'
  const bulb = mat(0xc01415, 0.18, 0.19)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff0c03,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  const reflect = mat(0x2b2224, 0.78, 0.23)
  for (const s of [-1, 1]) {
    const z = s * 0.647
    const ring = (r: number, w: number, x: number, m: T.Material, label: string) => {
      const g = add(body, label, new T.TorusGeometry(r, w, 7, 66), m, x, 0.625, z)
      g.rotation.y = PI / 2
    }
    ring(0.105, 0.008, 2.114, f.dark, 'Tail lamp shroud')
    ring(0.101, 0.003, 2.121, reflect, 'Polished outer ring')
    ring(0.097, 0.003, 2.127, red, 'Outer lamp bead')
    ring(0.058, 0.003, 2.131, red, 'Inner lamp bead')
    ring(0.054, 0.003, 2.131, reflect, 'Reverse light frame')
    ring(0.0498, 0.002, 2.13, f.chrome, 'Reverse light ring')
    function lens(name: string, m: T.Material, r0: number, r1: number, x: number, d: number) {
      const geo = patch(body, name, m, 68, 7, (u, v) => {
        const r = mix(r0, r1, v)
        return V(
          x + d * Math.cos((v * PI) / 2),
          0.625 + r * Math.sin(2 * PI * u),
          z + r * Math.cos(2 * PI * u),
        )
      }).geometry
      const pos = geo.getAttribute('position'),
        uv = geo.getAttribute('uv')
      for (let j = 0; j < pos.count; j++)
        uv.setXY(j, 0.5 - (pos.getZ(j) - z) / (r1 * 2), 0.5 + (pos.getY(j) - 0.625) / (r1 * 2))
    }
    lens('Stop and indicator assembly', ruby, 0.058, 0.099, 2.123, 0.008)
    lens('Reversing lamp', silver, 0, 0.05, 2.127, 0.007)
    for (let j = 0; j < 30; j++) {
      const a = (2 * PI * j) / 30
      oval(
        body,
        'Faceted LED reflector',
        bulb,
        V(2.13, 0.625 + 0.078 * Math.sin(a), z + 0.078 * Math.cos(a)),
        0.0012,
        0.004,
        0.004,
        8,
      )
    }
    const sprite = new T.Sprite(halo)
    sprite.scale.set(0.492, 0.465, 1)
    sprite.position.set(2.172, 0.625, z)
    body.add(sprite)
    for (const [m, a, b] of [
      [f.seal, 0.015, 0.08],
      [red, 0.012, 0.074],
    ] as const) {
      patch(body, 'Rear quarter marker', m, 18, 6, (u, v) => {
        const y = 0.463 + (v - 0.5) * 2 * a
        const t = 0.882 + (0.5 - u) * b * (1 - 0.11 * (2 * v - 1) ** 6)
        return edge(t, y, s, m === red ? 0.0038 : 0.002)
      })
    }
  }
  for (const [m, x, w, h] of [
    [f.dark, 2.157, 0.279, 0.023],
    [high, 2.161, 0.27, 0.017],
  ] as const)
    add(
      hatch,
      'Deck mounted brake light',
      new RoundedBoxGeometry(0.016, h, w, 3, 0.006),
      m,
      x,
      0.803,
      0,
    )
  return (brake: boolean, lit: boolean) => {
    ruby.emissive.setHex(0xff0400)
    ruby.emissiveIntensity = brake ? 2.4 : lit ? 0.588 : 0
    red.emissive.setHex(0xff0502)
    red.emissiveIntensity = lit ? 0.14 : 0
    bulb.emissive.setHex(0xff2a15)
    bulb.emissiveIntensity = brake ? 4 : lit ? 1.5 : 0
    high.emissive.setHex(0xff0801)
    high.emissiveIntensity = brake ? 2.5 : 0
    halo.opacity = brake ? 0.787 : lit ? 0.346 : 0
  }
}

function diffuser(body: T.Group, f: Finish) {
  const steel = mat(0xa29e98, 0.78, 0.28)
  steel.name = 'GT • twin stainless exhausts'
  const interior = mat(0x15171a, 0.41, 0.58)
  const alloy = mat(0x202226, 0.37, 0.43)
  for (const s of [-1, 1]) {
    const z = 0.082 * s
    const tube = (x: number, x2: number, r0: number, r1: number, m: T.Material) => {
      patch(body, 'GT • exhaust tip', m, 56, 3, (u, v) => {
        const radius = mix(r0, r1, v)
        const y = 0.257 + radius * Math.sin(u * 2 * PI)
        return V(mix(x, x2, v) + 0.087 * (y - 0.257), y, z + radius * Math.cos(u * 2 * PI))
      })
    }
    tube(1.984, 2.132, 0.045, 0.059, steel)
    tube(2.131, 2.249, 0.059, 0.061, steel)
    tube(2.248, 2.254, 0.061, 0.059, f.chrome)
    tube(2.254, 2.254, 0.059, 0.055, steel)
    tube(2.254, 2.249, 0.055, 0.054, f.chrome)
    tube(2.248, 2.19, 0.054, 0.051, alloy)
    tube(2.19, 2.088, 0.051, 0.05, interior)
    tube(2.088, 2.088, 0.05, 0, f.seal)
  }
  const floor = (u: number, v: number) =>
    V(mix(1.799, 2.245, v), 0.123 + 0.052 * v * v, 0.584 * (u * 2 - 1) * (1 - 0.071 * v))
  patch(body, 'GT • diffuser', alloy, 5, 19, floor)
  patch(body, 'Underbody shield', f.dark, 5, 15, (u, v) => floor(u, v).add(V(0, -0.014, 0)))
  patch(body, 'Carbon diffuser edging', f.dark, 7, 1, (u, v) =>
    floor(u, 1).add(V(0.002 * v, -0.014 * v, 0)),
  )
  for (const s of [-1, 1]) {
    patch(body, 'Return fairing', alloy, 14, 10, (u, v) => {
      const start = V(2.004 + 0.034 * v, 0.141 + 0.186 * v, s * (0.557 + 0.046 * v))
      const end = V(2.242 - 0.096 * v, 0.164 + 0.167 * v, s * (0.538 + 0.058 * v))
      return start.lerp(end, u)
    })
    for (const z of [0.199, 0.376, 0.543]) {
      const chord = (t: number, v: number) =>
        V(
          mix(1.778, 2.23 + 0.018 * v, t),
          mix(0.094 + 0.01 * t, 0.187 - 0.01 * t, v),
          s * (z + 0.022 * (t - 1)),
        )
      const g = (t: number, v: number, c: number) => chord(t, v).add(V(0, 0, c * 0.007))
      for (const c of [-1, 1]) {
        patch(body, 'Diffuser fin', f.dark, 4, 2, (u, v) => g(u, v, c))
        patch(body, 'Diffuser fin edge', alloy, 4, 2, (u, v) => g(u, (1 + c) * 0.5, v * 2 - 1))
      }
      patch(body, 'Diffuser trailing edge', f.dark, 2, 2, (u, v) => g(1, u, 2 * v - 1))
    }
  }
}
export function createTail(body: T.Group, hatch: T.Group, f: Finish) {
  shell(body, hatch, f)
  grille(body, f)
  rearBar(body, f)
  diffuser(body, f)
  const rearLamps = lamps(body, hatch, f)
  const plateLight = plate(body, f)
  function tailLights(brake: boolean, lit: boolean) {
    rearLamps(brake, lit)
    plateLight(lit)
  }
  tailLights(false, false)
  return { tailLights }
}
