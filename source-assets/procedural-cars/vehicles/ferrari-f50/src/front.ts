import * as T from 'three'
import {
  V,
  PI,
  bell,
  clamp,
  smooth,
  mix,
  add,
  mat,
  patch,
  sweep,
  oval,
  tex,
  haloTexture,
  type Finish,
} from './geometry'
import { crown, edge, span, envelope } from './profile'
import { rim } from './bumper'
import { badge } from './badges'

const FIRST = -2.304,
  JOIN = -1.73,
  END = -0.776
const DUCT = 0.574
const align = (a: number, b: number, t: number) => mix(a, b, 0.5 - 0.5 * Math.cos(t * PI))
function radius(x: number) {
  if (x >= JOIN) return envelope(x)
  let a = 0,
    b = 1
  for (let i = 0; i < 28; i++) {
    const t = (a + b) * 0.5
    if (rim(t).x < x) a = t
    else b = t
  }
  return rim((a + b) / 2).z
}
export function frontSurface(x: number, t: number) {
  const w = radius(x),
    z = w * t
  const shoulder = span(x)
  const k = clamp((Math.abs(z) - shoulder) / Math.max(0.00001, w - shoulder))
  const y = Math.abs(z) < shoulder ? crown(x, z) : edge(x)
  const bow = Math.sqrt(Math.max(0, 1 - k * k))
  const blend = smooth(-2.179, -1.928, x)
  const rise = (x - FIRST - 0.107 * (z / 0.7) ** 2) / 0.109
  const nose = Math.sqrt(
    rise < 0.65 ? Math.max(0, rise) : 1 - 0.35 * (1 - clamp((rise - 0.65) / 0.7)) ** 2,
  )
  const roll = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 10)))
  const dip =
    0.49 * bell(x, -2.085, 0.157) * smooth(0.42, 0.931, Math.abs(t)) * (1 - smooth(-1.929, JOIN, x))
  return V(x, 0.398 + (y - 0.398) * mix(nose * roll, bow, blend) * (1 - dip), z)
}
const startLamp = -2.163,
  endLamp = -1.756
const lampShape = (x: number, v: number) => {
  const t = clamp((x - startLamp) / (endLamp - startLamp))
  const breadth = 0.165 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))
  return mix(0.702, 0.829, t) + breadth * (2 * v - 1)
}
const startVent = -2.049,
  endVent = -1.164
const ventShape = (x: number, v: number) => {
  const t = clamp((x - startVent) / (endVent - startVent))
  const a = 0.285 + 0.217 * t ** 1.33
  const b = 0.162 * Math.pow(4 * t * (1 - t), 0.38) * (1 - 0.43 * t)
  return a + (2 * v - 1) * b
}
export function createNose(body: T.Group, f: Finish) {
  const bezel = mat(0x0a0c12, 0.28, 0.385),
    shroud = f.paint.clone()
  bezel.name = 'Headlamp gasket'
  shroud.color = f.paint.color
  shroud.name = 'Painted lamp baskets'
  shroud.roughness = 0.42
  shroud.clearcoat = 0.18
  const glass = f.glass.clone()
  glass.name = 'Faired headlamp lens'
  glass.color.setHex(0x788c9a)
  glass.metalness = 0.05
  glass.roughness = 0.082
  glass.opacity = 0.294
  glass.side = T.DoubleSide
  const projector = mat(0x54678a, 0.32, 0.173),
    beam = mat(0xb5c0ce, 0.64, 0.218),
    etched = mat(0xabb7bf, 0.36, 0.22)
  beam.name = 'Driving lamp'
  projector.name = 'Projector'
  etched.name = 'Fluted lens'
  const grille = mat(0x9ca3af, 0.34, 0.46)
  grille.name = 'Extractor grille'
  const lens = mat(0xeee9da, 0.148, 0.229)
  lens.name = 'Front position lamps'
  const amber = mat(0xf87503, 0.28, 0.255)
  amber.name = 'Indicators'
  const glows: T.Sprite[] = []
  const grilleTex = tex(128, 128, (c) => {
    c.fillStyle = '#020407'
    c.fillRect(0, 0, 128, 128)
    c.strokeStyle = '#4f545b'
    c.lineWidth = 2.6
    for (let i = -16; i < 160; i += 16) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i, 128)
      c.moveTo(0, i)
      c.lineTo(128, i)
      c.stroke()
    }
  })
  grilleTex.wrapS = grilleTex.wrapT = T.RepeatWrapping
  grilleTex.repeat.set(3, 5)
  grille.map = grilleTex
  for (const s of [-1, 1]) {
    const left = s > 0
    const point = (x: number, t: number) => frontSurface(x, t * s)
    // Match every shared vertex across the bonnet, wings and lamp baskets.
    // A cosine spacing tightens the rows at the ends of each opening.
    const rows = [FIRST]
    const section = (to: number, n: number) => {
      const from = rows[rows.length - 1]
      for (let j = 1; j <= n; j++) rows.push(align(from, to, j / n))
    }
    section(startLamp, 34)
    section(startVent, 21)
    section(endLamp, 45)
    section(JOIN, 6)
    const shoulderStart = rows.length - 1
    section(endVent, 58)
    section(END, 40)
    function strip(
      lo: (x: number) => number,
      hi: (x: number) => number,
      nz: number,
      first = 0,
      last = rows.length - 1,
    ) {
      patch(
        body,
        'Front clamshell',
        f.paint,
        last - first,
        nz,
        (u, v) => {
          const x = rows[first + Math.round(u * (last - first))]
          const k = hi(x) === 1 ? 1 - (1 - v) ** 1.61 : v
          return point(x, mix(lo(x), hi(x), k))
        },
        left,
      )
    }
    const boundary = () => DUCT
    strip(
      () => 0,
      (x) => ventShape(x, 0),
      24,
    )
    strip((x) => ventShape(x, 1), boundary, 14)
    strip(boundary, (x) => lampShape(x, 0), 18, 0, shoulderStart)
    strip(
      (x) => lampShape(x, 1),
      () => 1,
      24,
      0,
      shoulderStart,
    )
    strip(boundary, (x) => span(x) / envelope(x), 20, shoulderStart)
    // A long flared vent on each side of the spine is cut into the actual bonnet.
    const slot = (u: number, v: number, d: number) => {
      const x = align(startVent, endVent, u)
      const p = point(x, ventShape(x, v))
      const rise = Math.sin(PI * u) ** 0.61
      p.y -= d * (0.027 + 0.136 * rise)
      p.z -= s * d * (0.008 + (v - 0.5) * 0.054) * rise
      p.x += d * (0.032 - 0.09 * u)
      return p
    }
    for (const v of [0, 1]) {
      patch(
        body,
        'Extractor wall',
        shroud,
        94,
        16,
        (u, h) => {
          const p = slot(u, v, h)
          p.z += s * (1 - 2 * v) * 0.009 * Math.sin(h * PI) * Math.sin(PI * u)
          return p
        },
        left,
      )
      sweep(body, 'Vent crown', f.paint, 0.0052, (u) => slot(u, v, 0), 94)
      sweep(body, 'Extractor seal', bezel, 0.005, (u) => slot(u, v, 0.9), 90)
    }
    patch(body, 'Duct screen', grille, 94, 23, (u, v) => slot(u, v, 0.91), left)
    for (let i = 0; i < 4; i++)
      sweep(body, 'Vent cross member', bezel, 0.0035, (t) => slot(0.187 + i * 0.195, t, 0.89))
    // Scalloped lamp bowls and clear curved covers, with two independent optics per side.
    const cap = (u: number, v: number) => {
      const x = align(startLamp, endLamp, u)
      return point(x, lampShape(x, v))
    }
    const well = (u: number, v: number, d: number) => {
      const p = cap(u, v)
      p.x += 0.009 * d * (1 - 2 * u)
      p.y = mix(p.y, 0.38, d)
      p.z += s * (0.727 - s * p.z) * d * 0.13
      return p
    }
    for (const v of [0, 1]) {
      patch(body, 'Painted reflector recess', shroud, 68, 12, (u, h) => well(u, v, h))
      sweep(body, 'Light seal', bezel, 0.0038, (u) => cap(u, v), 78)
    }
    patch(body, 'Lamp tray', shroud, 58, 19, (u, v) => well(u, v, 1))
    const cover = patch(
      body,
      'Headlamp cover',
      glass,
      72,
      36,
      (u, v) => {
        const p = cap(u, v)
        p.y += 0.04 * Math.sin(PI * u) ** 1.88 * Math.sin(PI * v) ** 1.35
        return p
      },
      left,
    )
    cover.renderOrder = 5
    for (const small of [false, true]) {
      const pod = new T.Group()
      pod.name = small ? 'Projector module' : 'Reflector module'
      const r = small ? 0.041 : 0.055
      const pos = small ? V(-1.855, 0.545, s * 0.768) : V(-1.898, 0.542, s * 0.652)
      pod.position.copy(pos)
      pod.rotation.order = 'YXZ'
      pod.rotation.y = s * 0.123
      pod.rotation.z = -0.171
      body.add(pod)
      const barrel = add(
        pod,
        'Lamp tube',
        new T.CylinderGeometry(r + 0.009, r + 0.004, 0.159, 36),
        shroud,
        0.069,
      )
      barrel.rotation.z = -PI / 2
      for (const [d, m, thick] of [
        [r + 0.003, bezel, 0.005],
        [r - 0.004, f.chrome, 0.0036],
      ] as const) {
        const ring = add(pod, 'Headlamp ring', new T.TorusGeometry(d, thick, 9, 44), m, -0.013)
        ring.rotation.y = PI / 2
      }
      oval(
        pod,
        'Glass optic',
        small ? projector : beam,
        V(-0.015, 0, 0),
        small ? 0.023 : 0.014,
        r - 0.004,
        r - 0.004,
      )
      if (!small) {
        for (let i = -7; i <= 7; i++) {
          const z = i * 0.00655,
            a = Math.sqrt((r - 0.006) ** 2 - z * z)
          sweep(
            pod,
            'Fresnel lines',
            etched,
            0.00064,
            (t) => {
              const y = a * (2 * t - 1)
              return V(
                -0.015 - 0.014 * Math.sqrt(Math.max(0, 1 - (y * y + z * z) / (r - 0.004) ** 2)),
                y,
                z,
              )
            },
            14,
          )
        }
        const halo = new T.Sprite(
          new T.SpriteMaterial({
            map: haloTexture(),
            color: 0xffe4b3,
            opacity: 0.404,
            blending: T.AdditiveBlending,
            depthWrite: false,
          }),
        )
        halo.name = 'Lamp flare'
        halo.scale.setScalar(0.349)
        halo.position.set(-0.061, 0.011, 0)
        halo.renderOrder = 6
        pod.add(halo)
        glows.push(halo)
      }
    }
    // Front signal follows the same surface as the rounded leading edge.
    const amberLens = (u: number, v: number, h: number) => {
      const t = mix(0.44, 0.606, u)
      const p = rim(t),
        q = Math.pow(Math.max(0, 1 - (2 * u - 1) ** 4), 0.43)
      const x = p.x + 0.023 + 0.03 * (v - 0.5) * q + 0.003 * u
      return point(x, p.z / radius(x)).add(V(-h, h, 0))
    }
    patch(body, 'Corner lamp', lens, 48, 8, (u, v) => amberLens(u, v, 0.0044), !left)
    patch(body, 'Corner turn', amber, 12, 6, (u, v) =>
      amberLens(0.69 + u * 0.25, 0.137 + 0.726 * v, 0.0052),
    )
    for (const v of [0, 1])
      sweep(body, 'Turn lens outline', bezel, 0.0024, (u) => amberLens(u, v, 0.004))
    for (let k = 1; k < 26; k++)
      sweep(body, 'Ribbed lens', etched, 0.0007, (t) => amberLens(k / 26, t, 0.006), 7)
    const repeater = point(-1.787, 0.969)
    oval(body, 'Indicator ring', bezel, repeater, 0.019, 0.014, 0.013)
    oval(
      body,
      'Amber stud',
      amber,
      repeater.clone().add(V(-0.003, 0.004, 0.009 * s)),
      0.014,
      0.01,
      0.007,
    )
    function joint(t: number) {
      const p = rim(t)
      const x = p.x + 0.074 - 0.024 * smooth(0.203, 0.6, t)
      return point(x, p.z / radius(x))
    }
    const a = joint(0.63)
    sweep(body, 'Nose shut line', f.seal, 0.00255, (u) => joint(0.63 * u), 82)
    sweep(
      body,
      'Corner joint',
      f.seal,
      0.00245,
      (u) => {
        const x = a.x + 0.019 * u
        return point(x, mix((s * a.z) / radius(a.x), 1, u))
      },
      48,
    )
  }
  patch(body, 'Ferrari badge', badge(), 16, 24, (u, v) => {
    const x = mix(-2.212, -2.135, v)
    return frontSurface(x, ((u - 0.5) * 0.049) / radius(x)).add(V(-0.001, 0.002, 0))
  })
  return (on: boolean) => {
    for (const m of [beam, projector, lens]) {
      m.emissive.setHex(on ? 0xffedd2 : 0)
      m.emissiveIntensity = on ? (m === beam ? 1.71 : m === lens ? 0.433 : 0.192) : 1
    }
    glows.forEach((sprite) => (sprite.visible = on))
  }
}
