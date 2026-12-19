import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  mix,
  smooth,
  add,
  mat,
  spline,
  oval,
  tex,
  patch,
  sweep,
  PI,
  haloTexture,
  type Finish,
} from './geometry'
import { AXLE, backEdge, backRidge, skin } from './body'
const JOIN = 1.6,
  BREAK = 0.476,
  BOTTOM = 0.152,
  APRON = 0.553,
  TOP = 0.741,
  EXHAUST = 0.492
// Cross section through the smoothly radiused AP1 bumper and its shallow horizontal break.
const profile = [
  [0.152, 1.878],
  [0.176, 1.929],
  [0.19, 1.956],
  [0.219, 1.985],
  [0.25, 2.032],
  [0.271, 2.049],
  [0.285, 2.053],
  [0.322, 2.064],
  [0.374, 2.069],
  [0.395, 2.073],
  [0.409, 2.082],
  [0.425, 2.085],
  [0.488, 2.088],
  [0.504, 2.087],
  [0.518, 2.08],
  [0.533, 2.052],
  [0.55, 2.021],
  [0.577, 2.014],
  [0.626, 2.021],
  [0.658, 2.031],
  [0.705, 2.032],
  [0.741, 2.027],
]
const under = (a: number) => 0.269 - 0.115 * smooth(0.532, 0.663, a)
function wrap(a: number, y: number, s: number, d = 0) {
  const edge = 0.552,
    t = Math.max(0, (a - edge) / (1 - edge)),
    r = Math.min(1, a / edge)
  const band = smooth(0.641, 0.773, a) * (1 - smooth(0.779, 1, a))
  const blend = 0.145 * t + 0.855 * t * t
  const station =
    y - 0.083 * smooth(0.648, 1, a) ** 1.5 * smooth(0.286, APRON, y) * smooth(TOP, APRON, y)
  const w = Math.abs(skin(JOIN, station, s).z)
  const xCurve = spline(profile, y) - (0.034 + 0.008 * band) * r * r
  const slope = (Math.abs(skin(JOIN - 0.001, station, s).z) - w) * 1000
  const shrink = (mix(xCurve, JOIN, blend) - JOIN) * slope * t ** 3
  const z = a < edge ? a : edge + (w - edge) * (1 - (1 - t) ** 2) - shrink
  const v = (y - 0.391) / 0.103,
    half = 0.2 + 0.007 * v
  const recess = smooth(0.975, 0.807, ((a / half) ** 16 + v ** 16) ** 0.0625)
  const plateBase = mix(xCurve, 1.99 + 0.023 * (y - 0.391), recess)
  const valance = 0.038 * smooth(under(a) + 0.003, under(a) - 0.017, y)
  const pipe = smooth(0.084, 0.055, Math.abs(EXHAUST - z)) * smooth(0.261, BOTTOM, y)
  const height = station + 0.098 * pipe
  const angle = PI * 0.5 * smooth(0, 0.87, t)
  const setback = 0.009 * smooth(0.472, 0.538, y) * (1 - smooth(0.552, 0.587, y)) * band
  return V(
    mix(plateBase - valance - 0.041 * pipe - setback, JOIN, blend) + d * Math.cos(angle),
    height,
    s * (z + d * Math.sin(angle)),
  )
}

function roof(s: number, a: number, t: number) {
  const hi = 0.671
  const start =
    a <= BREAK
      ? backEdge((s * a) / BREAK)
      : a <= hi
        ? backRidge(s, (a - BREAK) / (hi - BREAK))
        : skin(JOIN, mix(0.876, TOP, ((a - hi) / (1 - hi)) ** 2), s)
  const end = wrap(a, TOP, s)
  const offer = 1 - (1 - t) ** 1.88
  const decline = t * (0.093 + 0.907 * t ** 2.46)
  const exit = wrap(a, TOP - 0.0005, s)
  const yDelta = (end.y - start.y) * 3.227
  const xSlope = (end.x - exit.x) / (end.y - exit.y)
  const zSlope = (end.z - exit.z) / (end.y - exit.y)
  const endWeight = yDelta * (t * t * t - t * t)
  const dx = (end.x - start.x) * 1.88
  const leadWeight = dx * t * (1 - t) ** 2 * smooth(0.559, 0.817, a)
  const lipSlope = mix(-0.076, -0.073, smooth(BREAK, hi, a))
  const height = (lipSlope * dx - (end.y - start.y) * 0.093) * t * (1 - t) ** 2
  return V(
    mix(start.x, end.x, offer) + xSlope * endWeight,
    mix(start.y, end.y, decline) + height,
    mix(start.z, end.z, t * t * (3 - 2 * t)) + zSlope * endWeight - 0.059 * s * leadWeight,
  )
}
// Invert the deck patch for mounting a wing without floating or protruding feet.
export function tailY(x: number, z: number) {
  let lo = 0,
    hi = 1,
    p = V(0, 0, 0)
  const target = Math.abs(z)
  for (let i = 0; i < 21; i++) {
    const t = (lo + hi) / 2,
      u = target / mix(0.554, BREAK, t * t * (3 - 2 * t))
    p = roof(1, BREAK * Math.min(1, u), t)
    if (p.x < x) lo = t
    else hi = t
  }
  return p.y
}
const inner = (t: number) => 0.38 + 0.096 * t ** 1.78
const rail = (a: number, s: number, t: number) => wrap(a, mix(APRON, TOP, t), s)
function metal(body: T.Group, lid: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    const top = (a: number, t: number) => roof(s, a, t)
    const end = (q: number, t: number) => rail(inner(t) * q, s, t)
    patch(lid, 'Rear lid', f.paint, 78, 55, (u, v) => top(BREAK * u, v), s < 0)
    patch(body, 'Rear deck', f.paint, 84, 55, (u, v) => top(mix(BREAK, 1, u), v), s < 0)
    patch(body, 'Rear deck', f.paint, 82, 2, (u, v) =>
      top(mix(BREAK, 1, u), 0).add(V(0.011 * (v - 0.5), -0.004, -0.003 * s)),
    )
    sweep(body, 'Lid seal', f.seal, 0.0024, (t) => top(BREAK, t), 52)
    sweep(body, 'Bumper seal', f.seal, 0.0022, (t) => wrap(t, APRON, s, 0.001), 103)
    const startX = AXLE + Math.sqrt(0.345 ** 2 - (0.47 - 0.316) ** 2)
    sweep(
      body,
      'Bumper return seam',
      f.seal,
      0.00165,
      (t) => skin(mix(JOIN, startX, t), 0.47, s, 0.0007),
      28,
    )
    patch(lid, 'Tail panel', f.paint, 73, 23, end, s > 0)
    patch(body, 'Tail wings', f.paint, 100, 26, (u, t) => rail(mix(inner(t), 1, u), s, t), s > 0)
    sweep(body, 'Lamp seal', f.seal, 0.0027, (t) => end(1, t), 24)

    // The stock black center valance tapers out just beyond both exhausts.
    for (const [a, b, n] of [
      [0, 0.148, 20],
      [0.148, 0.218, 22],
      [0.218, 0.42, 27],
      [0.42, 0.68, 61],
      [0.68, 1, 64],
    ]) {
      const edge = (u: number, v: number) => {
        const q = mix(a, b, u)
        return wrap(q, mix(under(q), APRON, v), s)
      }
      patch(body, 'Rear apron', f.paint, n, 72, edge, s > 0)
      patch(
        body,
        'Lower valance',
        f.dark,
        n,
        18,
        (u, v) => {
          const q = mix(a, b, u)
          return wrap(q, mix(BOTTOM, under(q), v), s)
        },
        s > 0,
      )
    }
    patch(body, 'Rear tray', f.dark, 132, 4, (u, v) =>
      wrap(u, BOTTOM, s).lerp(V(JOIN, 0.238, s * 0.724 * u), v),
    )
    patch(lid, 'Boot lining', f.dark, 54, 42, (u, v) =>
      top(BREAK * u, v).add(V(-0.017 * v, -0.019 * (1 - v), 0)),
    )
    patch(lid, 'Folded edge', f.paint, 51, 3, (u, v) =>
      top(BREAK, u).add(V(-0.017 * v * u, -0.019 * (1 - u) * v, 0)),
    )
    patch(lid, 'Lid return', f.dark, 48, 17, (u, v) => end(u, v).add(V(-0.017, 0, 0)))
    patch(lid, 'Lower edge', f.paint, 48, 4, (u, v) => end(u, 0).add(V(-0.017 * v, 0.0008 * v, 0)))
    patch(lid, 'Closing plate', f.paint, 24, 5, (u, v) => end(1, u).add(V(-0.017 * v, 0, 0)))
    patch(body, 'Latch sill', f.dark, 70, 5, (u, v) =>
      end(u, 0).lerp(V(1.937, 0.556, 0.382 * s * u), v),
    )
    patch(body, 'Latch panel', f.dark, 10, 5, (u, v) => V(1.937, mix(0.557, 0.228, v), 0.526 * s * u))
    patch(body, 'Closing sill', f.dark, 58, 7, (u, v) =>
      V(mix(1.937, 1.89, v), mix(0.555, 0.684, v), 0.465 * s * u),
    )
    patch(body, 'Aperture wing', f.dark, 42, 6, (u, v) =>
      end(1, u).lerp(V(1.899, mix(0.551, 0.74, u), mix(0.377, 0.494, u) * s), v),
    )
    const channel = (u: number, v: number) => {
      const dx = 0.04 * u * u
      return top(BREAK, u).add(V(-dx * v, -(0.078 - dx) * v, -s * 0.014 * Math.sin(PI * v * 0.5)))
    }
    patch(body, 'Drain channel', f.paint, 51, 9, channel)
    sweep(
      body,
      'Luggage weatherstrip',
      f.seal,
      0.0068,
      (t) => channel(t, 0.395).add(V(0, 0, -s * 0.002)),
      62,
    )
    patch(body, 'Rear gutter', f.dark, 51, 6, (u, v) =>
      channel(u, 1).lerp(V(mix(JOIN, 1.902, u), 0.668, s * mix(0.518, 0.494, u)), v),
    )
    for (const u of [0.155, 0.467, 0.747]) {
      const head = channel(u, 0.796).add(V(0, 0, -s * 0.001))
      oval(body, 'Fastener', f.dark, head, 0.0064, 0.007, 0.004, 12)
    }
    // Lift-off buffers and a pair of push clips along the inside rear panel.
    for (const z of [0.102, 0.32]) {
      oval(body, 'Sill clip', f.seal, V(1.959, 0.556, 0.001 + s * z), 0.009, 0.0039, 0.009, 16)
    }
    add(
      body,
      'Stop pad',
      new RoundedBoxGeometry(0.024, 0.008, 0.047, 4, 0.003),
      f.seal,
      1.966,
      0.557,
      0.246 * s,
    )
    sweep(body, 'Rear apron seal', f.seal, 0.0036, (t) => V(1.945, 0.557, 0.371 * t * s), 20)
    patch(body, 'Trunk lining', f.dark, 42, 4, (u, v) =>
      V(mix(JOIN, 1.902, u), mix(0.668, 0.223, v), s * mix(0.518, 0.494, u)),
    )
  }
  patch(body, 'Luggage floor', f.dark, 2, 2, (u, v) =>
    V(mix(JOIN, 1.938, u), 0.232, 1.046 * (v - 0.5)),
  )
}
function fluted(name: string, colors: string[], mode: 'grid' | 'dots' | 'bands' = 'grid') {
  const m = mat(0xffffff, 0.136, 0.221)
  m.name = name
  m.map = tex(640, 240, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 240)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    c.fillStyle = g
    c.fillRect(0, 0, 640, 240)
    if (mode === 'dots') {
      for (let j = 0; j < 42; j++) {
        c.fillStyle = '#ffaaa042'
        for (let i = 0; i < 110; i++) c.fillRect(i * 6 + (j % 2) * 3, j * 6, 2, 2)
      }
    } else {
      for (let j = 0; j < 240; j += 5) {
        c.fillStyle = '#17060439'
        c.fillRect(0, j, 640, 1)
        c.fillStyle = '#fff3e337'
        c.fillRect(0, j + 1, 640, 1)
      }
      const step = mode === 'bands' ? 39 : 7
      for (let i = 0; i < 640; i += step) {
        c.fillStyle = '#22080246'
        c.fillRect(i, 0, 2, 240)
        c.fillStyle = '#ffecdc4a'
        c.fillRect(i + 2, 0, 1, 240)
      }
    }
    const shade = c.createLinearGradient(0, 0, 640, 0)
    shade.addColorStop(0, '#0d000051')
    shade.addColorStop(0.09, '#12000007')
    shade.addColorStop(0.89, '#16000008')
    shade.addColorStop(1, '#12000059')
    c.fillStyle = shade
    c.fillRect(0, 0, 640, 240)
  })
  return m
}
// Project lenses to the sculpted quarter. An exponent close to two gives round
// inserts, larger values give the squarer wraparound edges of the outer shells.
function lens(
  g: T.Group,
  title: string,
  m: T.Material,
  place: (a: number, y: number, d: number) => T.Vector3,
  a: number,
  y: number,
  w: number,
  h: number,
  d: number,
  power: number,
  bevel: number,
  tilt = 0,
) {
  const coords = (x: number, q: number, k: number) => {
    const b = Math.max(0, 1 - Math.abs(x) ** power) ** (1 / power)
    return place(a + w * x, y + h * q * b + tilt * x, d + bevel * (1 - q * q) * (1 - x * x) + k)
  }
  patch(g, title, m, 66, 19, (u, v) => coords(Math.sin((u - 0.5) * PI), v * 2 - 1, 0))
  for (const s of [-1, 1]) {
    patch(g, title, m, 66, 2, (u, v) => coords(Math.sin((u - 0.5) * PI), s, -0.0032 * v))
  }
}
function rearOptics(body: T.Group, lid: T.Group, f: Finish) {
  const red = fluted('AP1 • incandescent brake lenses', [
    '#47060e',
    '#940716',
    '#d3111f',
    '#bb0012',
    '#62010a',
  ])
  const clear = fluted(
    'AP1 • clear reverse and indicator',
    ['#3e3c39', '#a4a197', '#dfdfd5', '#acaead', '#515455'],
    'bands',
  )
  const cat = fluted('AP1 • side marker', ['#670511', '#be0c1a', '#b60314', '#650712'], 'dots')
  const center = fluted('AP1 • stop lamp', ['#3c030b', '#a60a16', '#b90c14', '#560009'], 'bands')
  const black = mat(0x141419, 0.32, 0.159),
    rim = mat(0x817771, 0.67, 0.207),
    silver = mat(0x9c999b, 0.56, 0.263)
  const surround = mat(0x6e0812, 0.33, 0.154)
  const glows: T.Sprite[] = [],
    halo = haloTexture()
  const innerBright = tex(320, 320, (c) => {
    const g = c.createRadialGradient(158, 151, 7, 162, 153, 202)
    g.addColorStop(0, '#fff6d2')
    g.addColorStop(0.23, '#ff906c')
    g.addColorStop(0.53, '#ce230d')
    g.addColorStop(0.82, '#a30303')
    g.addColorStop(1, '#660005')
    c.fillStyle = g
    c.fillRect(0, 0, 320, 320)
    c.strokeStyle = '#40030757'
    c.lineWidth = 2
    for (let r = 24; r < 157; r += 7) {
      c.beginPath()
      c.arc(160, 160, r, 0, 2 * PI)
      c.stroke()
    }
  })
  red.emissiveMap = innerBright
  red.emissive.setHex(0xff2312)
  center.emissive.setHex(0xff0706)
  center.emissiveMap = center.map
  cat.emissive.setHex(0xff0705)
  const laminate = new T.MeshPhysicalMaterial({
    color: 0x7e858c,
    metalness: 0.22,
    roughness: 0.144,
    transparent: true,
    depthWrite: false,
    opacity: 0.095,
    side: T.DoubleSide,
    clearcoat: 0.6,
  })
  laminate.name = 'AP1 • smoked covers'
  for (const s of [-1, 1]) {
    const at = (a: number, y: number, d: number) => {
      const side = smooth(0.54, 0.82, a)
      const rounded = smooth(0.767, 0.658, a) * smooth(0.461, 0.54, a)
      return wrap(a, y + 0.022 * side, s, d * (0.492 + 0.099 * rounded))
    }
    // Lens outline sweeps forward beneath the corner of the trunk lid.
    const shade = (u: number, v: number, d: number, w = 0) => {
      const x = 2 * u - 1,
        z = Math.max(0, 1 - Math.abs(x) ** 10) ** 0.121
      const t = 0.5 + (v - 0.5) * z * (1 - w)
      const q = mix(inner(t) + 0.002, 0.788 + t * 0.042, 0.5 + 0.5 * x * (1 - 0.35 * w))
      const high = TOP - 0.001 + 0.003 * u
      const low = APRON + 0.002 - 0.016 * u
      return at(q, mix(low, high, t), d)
    }
    for (const [name, m, d, w] of [
      ['Tail lamp gasket', f.seal, 0.003, 0],
      ['Chrome surround', rim, 0.0045, 0.024],
      ['Lamp housing', black, 0.006, 0.042],
      ['Smoked lens', laminate, 0.026, 0.051],
    ] as const) {
      patch(body, name, m, 72, 24, (u, v) => shade(0.5 - 0.5 * Math.cos(u * PI), v, d, w), s > 0)
    }
    for (const i of [0, 1]) {
      patch(body, 'Lens retainer', black, 74, 3, (u, v) =>
        shade(0.5 - 0.5 * Math.cos(u * PI), i, v * 0.024, 0.042),
      )
    }
    // White inboard reflector and red outboard bulb behind the clear plastic.
    for (const isStop of [false, true]) {
      const a = isStop ? 0.653 : 0.516,
        wide = isStop ? 0.061 : 0.058,
        h = isStop ? 0.069 : 0.062
      const y = 0.645 + (isStop ? 0.001 : 0)
      lens(
        body,
        'Lamp shell',
        isStop ? surround : f.seal,
        at,
        a,
        y,
        wide + 0.006,
        h + 0.005,
        0.008,
        2,
        0.003,
      )
      lens(
        body,
        'Lamp trim',
        isStop ? surround : rim,
        at,
        a,
        y,
        wide + 0.002,
        h + 0.002,
        0.011,
        2,
        0.003,
      )
      lens(body, 'AP1 bowl', isStop ? red : clear, at, a, y, wide, h, 0.0145, 2, 0.008)
      const ring = (t: number) =>
        at(a + wide * Math.sin(PI * 2 * t), y + h * Math.cos(PI * 2 * t), 0.015)
      sweep(body, 'Chrome ring', isStop ? surround : silver, 0.0015, ring, 48)
    }
    const stopGlow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xff140d,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    stopGlow.position.copy(at(0.653, 0.647, 0.081))
    stopGlow.scale.set(0.314, 0.31, 0.17)
    body.add(stopGlow)
    glows.push(stopGlow)
    const reflector = (u: number, v: number, d: number) => {
      const x = u * 2 - 1,
        z = Math.max(0, 1 - x ** 6) ** 0.24
      const t = 0.5 + (v - 0.5) * z
      return at(0.724 + 0.042 * t + u * 0.056, mix(0.574, 0.714, t), d)
    }
    patch(body, 'Rear corner marker', cat, 22, 22, (u, v) =>
      reflector(0.5 - 0.5 * Math.cos(u * PI), v, 0.011),
    )
    for (const q of [0.3, 0.57, 0.805]) {
      sweep(body, 'Lens seam', rim, 0.00057, (t) => shade(mix(0.012, 0.988, t), q, 0.0262, 0.068), 64)
    }
  }
  const third = (z: number, y: number, d: number) => {
    let t = 0.87
    const s = z < 0 ? -1 : 1
    let a = Math.abs(z)
    for (let i = 0; i < 5; i++) {
      const p = roof(s, a, t)
      t -= ((p.y - y) * 0.0001) / (roof(s, a, t + 0.0001).y - p.y)
      a -= Math.abs(p.z) - Math.abs(z)
    }
    return roof(s, a, t).add(V(d, 0.2 * d, 0))
  }
  lens(lid, 'Third brake seal', f.seal, third, 0, 0.786, 0.322, 0.022, 0.002, 2.05, 0.002)
  lens(lid, 'Third brake backing', surround, third, 0, 0.786, 0.319, 0.0205, 0.004, 2.05, 0.001)
  lens(lid, 'Third brake lens', center, third, 0, 0.788, 0.162, 0.011, 0.006, 3.8, 0.002)
  return (braking: boolean, running: boolean) => {
    red.emissiveIntensity = braking ? 4.54 : running ? 1.12 : 0
    center.emissiveIntensity = braking ? 5.1 : 0
    cat.emissiveIntensity = running ? 0.318 : 0
    for (const g of glows) {
      g.visible = braking || running
      g.material.opacity = braking ? 0.684 : 0.32
    }
  }
}
function registration(body: T.Group, f: Finish) {
  const plate = mat(0xffffff, 0.116, 0.364)
  plate.name = 'California • AP1 S2K'
  plate.map = tex(1200, 600, (c) => {
    c.fillStyle = '#f2f0dc'
    c.fillRect(0, 0, 1200, 600)
    c.lineWidth = 6
    c.strokeStyle = '#d7d2c7'
    c.beginPath()
    c.roundRect(15, 15, 1170, 570, 37)
    c.stroke()
    c.textAlign = 'center'
    c.fillStyle = '#be2b29'
    c.font = 'italic bold 112px serif'
    c.fillText('California', 600, 112, 570)
    c.fillStyle = '#113d6d'
    c.font = 'bold 61px Arial'
    c.fillText('NOV', 139, 106)
    c.fillStyle = '#ebbe28'
    c.fillRect(987, 46, 144, 85)
    c.fillStyle = '#182e40'
    c.fillText('02', 1058, 110)
    c.fillStyle = '#16356a'
    c.font = 'bold 420px Arial'
    for (const [i, char] of [...'AP1S2K'].entries())
      c.fillText(char, 148 + i * 164 + Number(i >= 3) * 84, 478, 142)
    c.font = 'bold 36px Arial'
    c.fillText('HONDA S2000', 600, 558)
  })
  plate.emissiveMap = plate.map
  plate.emissive.setHex(0xffe7b9)
  const holder = new T.Group()
  holder.position.set(2.002, 0.391, 0)
  holder.rotation.z = -0.023
  body.add(holder)
  add(holder, 'Plate frame', new RoundedBoxGeometry(0.012, 0.157, 0.314, 3, 0.005), f.seal)
  patch(holder, 'US plate', plate, 5, 3, (u, v) => V(0.0065, 0.1524 * (v - 0.5), 0.3048 * (0.5 - u)))
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      oval(
        holder,
        'Plate screw',
        f.chrome,
        V(0.008, 0.062 * k, 0.089 * s),
        0.0025,
        0.0043,
        0.0043,
        12,
      )
    }
    const g = new T.Group()
    body.add(g)
    g.position.set(2.018, 0.478, 0.098 * s)
    g.rotation.x = -s * 1.57
    add(g, 'Plate lamp seal', new RoundedBoxGeometry(0.026, 0.051, 0.013, 3, 0.006), f.dark)
    add(
      g,
      'Plate lamp',
      new RoundedBoxGeometry(0.025, 0.045, 0.008, 2, 0.003),
      f.chrome,
      0,
      0,
      -0.005 * s,
    )
  }
  sweep(
    body,
    'Tow cover',
    mat(0x383538, 0.209, 0.481),
    0.00075,
    (t) => {
      return wrap(
        0.348 + 0.034 * Math.cos(PI * 2 * t),
        0.364 + 0.034 * Math.sin(PI * 2 * t),
        1,
        0.0008,
      )
    },
    40,
  )
  return plate
}
function trim(lid: T.Group, f: Finish) {
  const barrel = wrap(0.219, 0.66, -1, 0.0015)
  oval(lid, 'Boot lock surround', f.chrome, barrel, 0.0035, 0.013, 0.013, 24)
  oval(lid, 'Boot lock', f.dark, barrel.clone().add(V(0.0025, 0, 0)), 0.003, 0.009, 0.009, 24)
  add(
    lid,
    'Key slot',
    new T.BoxGeometry(0.002, 0.012, 0.0018),
    f.seal,
    barrel.x + 0.005,
    barrel.y,
    barrel.z,
  )
  const badge = new T.Group()
  badge.position.copy(wrap(0, 0.668, 1, 0.005))
  lid.add(badge)
  const satin = mat(0xc7c8ce, 0.597, 0.205)
  const square = (t: number) => {
    const curve = (x: number) => Math.sign(x) * Math.abs(x) ** 0.417
    const z = curve(Math.cos(t * PI * 2)),
      y = curve(Math.sin(t * PI * 2))
    return V(0, 0.031 * y, (0.036 + 0.003 * y) * z)
  }
  sweep(badge, 'Honda H chrome rim', satin, 0.0025, square, 84)
  add(
    badge,
    'H backing',
    new RoundedBoxGeometry(0.003, 0.058, 0.068, 5, 0.005),
    mat(0x1b1718, 0.478, 0.321),
    -0.0017,
  )
  for (const s of [-1, 1]) {
    const path = (t: number, d: number) =>
      V(0.002, 0.029 * (2 * t - 1), s * (0.015 + 0.01 * t + d * (0.007 - 0.003 * t)))
    patch(badge, 'Honda H', satin, 9, 6, (u, v) => path(u, 2 * v - 1))
    for (const d of [-1, 1]) sweep(badge, 'Chrome rib', satin, 0.0012, (t) => path(t, d), 11)
  }
  add(
    badge,
    'Chrome bridge',
    new RoundedBoxGeometry(0.0035, 0.009, 0.036, 3, 0.0015),
    satin,
    0.001,
    0,
  )
}
function fittings(body: T.Group, f: Finish) {
  const steel = mat(0xb6afa9, 0.837, 0.142)
  const hot = mat(0x655e56, 0.724, 0.386)
  const soot = mat(0x040404, 0.113, 0.86)
  for (const s of [-1, 1]) {
    const tube = (u: number, x: number, d: number) => {
      const a = 2 * PI * u,
        r = 0.043 + d
      return V(x, 0.201 + r * Math.sin(a), s * (EXHAUST + r * Math.cos(a)))
    }
    patch(body, 'AP1 • exhaust finisher', steel, 56, 7, (u, v) =>
      tube(u, mix(1.762, 2.011, v), 0.003 * v),
    )
    patch(body, 'Double rolled edge', steel, 56, 8, (u, v) =>
      tube(u, 2.011 + 0.002 * Math.sin(PI * v), 0.003 - 0.005 * v),
    )
    patch(body, 'Outlet lining', soot, 56, 3, (u, v) => tube(u, mix(2.011, 1.813, v), -0.002))
    patch(body, 'Muffler baffle', soot, 56, 2, (u, v) =>
      tube(u, 1.813, -0.002).lerp(V(1.786, 0.201, s * EXHAUST), v),
    )
    add(
      body,
      'Silencer',
      new RoundedBoxGeometry(0.337, 0.117, 0.223, 6, 0.057),
      hot,
      1.75,
      0.219,
      s * 0.484,
    )
  }
  const anchor = roof(-1, 0.637, 0.204).add(V(0, 0.004, 0))
  oval(body, 'Radio mast seal', f.seal, anchor, 0.021, 0.013, 0.017, 20)
  const pole = (t: number) => anchor.clone().add(V(0.124 * t, 0.291 * t, 0.004 * t))
  sweep(body, 'Antenna tip', f.dark, 0.0032, pole, 15)
  sweep(body, 'Antenna base', f.dark, 0.007, (t) => pole(0.137 * t), 12)
  oval(body, 'Cap', f.dark, pole(1), 0.0039, 0.0051, 0.0039, 12)
}
export function createTail(body: T.Group, f: Finish, deckPanel: T.Group) {
  metal(body, deckPanel, f)
  const lights = rearOptics(body, deckPanel, f)
  const plate = registration(body, f)
  fittings(body, f)
  trim(deckPanel, f)
  function tailLights(brake: boolean, running: boolean) {
    lights(brake, running)
    plate.emissiveIntensity = running ? 0.469 : 0
  }
  tailLights(false, false)
  return { tailLights }
}
