import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { plateMaterial } from './tail'
import { V, PI, mix, spline, smooth, add, mat, patch, sweep, oval, tex, type Finish } from './geometry'

// Height, leading edge, and width at the seam with the wing.
const SECTION = [
  [0.143, -2.151, 0.731],
  [0.158, -2.15, 0.734],
  [0.185, -2.125, 0.74],
  [0.209, -2.118, 0.746],
  [0.234, -2.123, 0.752],
  [0.275, -2.14, 0.762],
  [0.318, -2.163, 0.776],
  [0.355, -2.18, 0.786],
  [0.39, -2.186, 0.792],
  [0.396, -2.184, 0.79],
  [0.403, -2.188, 0.793],
  [0.427, -2.19, 0.794],
  [0.451, -2.186, 0.793],
  [0.459, -2.18, 0.79],
  [0.467, -2.178, 0.792],
  [0.479, -2.166, 0.784],
  [0.489, -2.151, 0.776],
]
// Arc station, remaining projection forward of the wing, lateral fraction.
const PLAN = [
  [-0.26, 0.974, -0.327],
  [0, 1, 0],
  [0.26, 0.974, 0.327],
  [0.473, 0.919, 0.595],
  [0.608, 0.852, 0.755],
  [0.704, 0.77, 0.868],
  [0.765, 0.685, 0.931],
  [0.817, 0.559, 0.973],
  [0.891, 0.34, 0.992],
  [1, 0, 1],
]
function surface(s: number, u: number, y: number) {
  const trim = (1 - Math.min(1, Math.abs(y - 0.427) / 0.03) ** 5) * smooth(0.75, 0.998, u)
  return V(
    -1.88 + (spline(SECTION, y) + 1.88) * spline(PLAN, u),
    y,
    s * (spline(SECTION, y, 2) * spline(PLAN, u, 2) + trim * 0.009),
  )
}
function seam(s: number, u: number) {
  if (u <= 0.788) {
    const k = u / 0.788
    return V(-1.965 + 0.035 * k * k, 0.589 + 0.009 * k * k, s * 0.7 * k)
  }
  const a = ((u - 0.788) / 0.212) * PI * 0.5
  return V(-1.88 - 0.05 * Math.cos(a), 0.598 - 0.016 * Math.sin(a), s * (0.7 + 0.062 * Math.sin(a)))
}
function brow(s: number, u: number, v: number) {
  const a = surface(s, u, 0.489),
    b = seam(s, u)
  const p = a.clone().lerp(b, v)
  p.x = mix(a.x, b.x, v * (0.701 + 0.299 * v))
  p.y += 0.006 * Math.sin(PI * v) * (1 - u * u)
  return p
}

function buildShell(body: T.Group, f: Finish, s: number) {
  const strip = (y0: number, y1: number, n: number) =>
    patch(body, 'Bumper cover', f.paint, 88, n, (u, v) => surface(s, u, mix(y0, y1, v)), s < 0)
  strip(0.158, 0.213, 7)
  strip(0.318, 0.489, 48)
  patch(body, 'Nose panel', f.paint, 88, 12, (u, v) => brow(s, u, v), s < 0)
  sweep(body, 'Bonnet shut line', f.seal, 0.00265, (t) => seam(s, t), 86)
  sweep(body, 'Fender seam', f.dark, 0.0019, (t) => surface(s, 1, mix(0.158, 0.489, t)), 54)
  sweep(body, 'Fender seam', f.dark, 0.0019, (t) => brow(s, 1, t), 18)
  for (const y of [0.396, 0.459])
    sweep(body, 'Impact band groove', f.paint, 0.0021, (t) => surface(s, t, y), 74)
  // Black lower molding follows the painted skirt, tapering into the wheel-side return.
  const lip = (u: number, v: number) => {
    const p = surface(s, u, 0.158)
    const k = 1 - smooth(0.8, 1, u)
    p.y -= 0.015 * v * k
    p.x -= 0.003 * k * Math.sin(v * PI)
    p.z += s * 0.002 * Math.sin(v * PI) * k * smooth(0.56, 0.77, u)
    return p
  }
  patch(body, 'Air dam edging', f.dark, 88, 3, lip, s > 0)
  patch(body, 'Spoiler return', f.dark, 88, 1, (u, v) =>
    lip(u, 1).lerp(V(-1.88, 0.158, s * 0.734 * u), v),
  )
  sweep(body, 'Valance crease', f.paint, 0.0021, (u) => surface(s, 0.399 + 0.601 * u, 0.196), 44)
}

function coolingMesh() {
  const mesh = mat(0xffffff, 0.32, 0.46)
  mesh.name = 'Oil cooler mesh'
  mesh.map = tex(128, 128, (c) => {
    c.fillStyle = '#030409'
    c.fillRect(0, 0, 128, 128)
    c.lineWidth = 1.5
    for (let i = -4; i < 9; i++) {
      c.strokeStyle = '#34373d'
      c.beginPath()
      c.moveTo(32 * i, 0)
      c.lineTo(32 * i + 128, 128)
      c.moveTo(32 * i, 0)
      c.lineTo(32 * i - 128, 128)
      c.stroke()
    }
  })
  mesh.map.wrapS = mesh.map.wrapT = T.RepeatWrapping
  mesh.map.repeat.set(7, 1.38)
  return mesh
}

function optics(amber: boolean, fog: boolean) {
  const lens = mat(0xffffff, 0.29, 0.22)
  lens.name = amber ? 'Amber corner lens' : fog ? 'Fog lamp glass' : 'Parking lamp glass'
  lens.map = tex(512, 128, (c) => {
    const glow = c.createRadialGradient(255, 62, 4, 255, 62, 281)
    const colors = amber
      ? ['#ffad36', '#f4830d', '#b94700', '#782003']
      : fog
        ? ['#fffde8', '#efefec', '#bdbdbf', '#52575f']
        : ['#d8d6d0', '#b9bec1', '#9ca6ad', '#545862']
    colors.forEach((col, i) => glow.addColorStop(i / 3, col))
    c.fillStyle = glow
    c.fillRect(0, 0, 512, 128)
    for (let x = 1; x < 512; x += fog ? 12 : 7) {
      c.fillStyle = '#1410146b'
      c.fillRect(x, 0, 2, 128)
      c.fillStyle = '#ffffff71'
      c.fillRect(x + 2, 0, 1.6, 128)
    }
    for (let y = 3; y < 128; y += amber ? 8 : 34) {
      c.fillStyle = '#20181573'
      c.fillRect(0, y, 512, 3)
      c.fillStyle = '#fffbef6b'
      c.fillRect(0, y + 3, 512, 2)
    }
  })
  lens.emissiveMap = lens.map
  lens.emissive.setHex(amber ? 0xff8521 : 0xffedce)
  return lens
}

// The two openings in each half have painted returns and real depth.
function buildDucts(body: T.Group, f: Finish, s: number, mesh: T.Material, fog: T.Material) {
  const y = (v: number) => mix(0.213, 0.318, v)
  const round = (v: number, r: number) => {
    const d = Math.max(0, r - 0.105 * Math.min(v, 1 - v))
    return r - Math.sqrt(Math.max(0, r * r - d * d))
  }
  const core = (v: number) => 0.411 - 0.022 * v - round(v, 0.022)
  const inside = (v: number) => 0.493 - 0.017 * v + round(v, 0.012)
  const outside = (v: number) => 0.749 + 0.006 * v - round(v, 0.041)
  const land = (start: (v: number) => number, end: (v: number) => number) => {
    patch(
      body,
      'Painted duct divider',
      f.paint,
      24,
      24,
      (u, v) => surface(s, mix(start(v), end(v), u), y(v)),
      s < 0,
    )
  }
  land(core, inside)
  land(outside, () => 1)
  for (const central of [true, false]) {
    const front = (u: number, v: number) =>
      surface(s, central ? core(v) * u : mix(inside(v), outside(v), u), y(v))
    const throat = (u: number, v: number, d: number) => {
      const p = front(u, v)
      const back = V(
        central ? -2.005 : -1.974,
        mix(0.222, 0.312, v),
        s * (central ? 0.396 * u : mix(0.443, 0.637, u)),
      )
      return p.lerp(back, d)
    }
    for (const i of [0, 1]) {
      patch(body, 'Duct sill', f.dark, 38, 2, (u, d) => throat(u, i, d))
      if (!central || i === 1) patch(body, 'Duct wall', f.dark, 24, 2, (v, d) => throat(i, v, d))
    }
    patch(body, 'Intake screen', central ? mesh : f.seal, 2, 2, (u, v) => throat(u, v, 1))
    if (central) {
      // The oil cooler sits behind a body-colour grid with deep vanes.
      patch(body, 'Horizontal slat', f.paint, 30, 3, (u, v) => throat(u, 0.46 + 0.091 * v, 0.56))
      for (const edge of [0.46, 0.551]) {
        patch(body, 'Horizontal rib', f.dark, 30, 3, (u, v) => throat(u, edge, 0.56 + 0.235 * v))
      }
      for (const t of [0.207, 0.548, 0.885]) {
        patch(body, 'Grille rib', f.paint, 2, 15, (u, v) => throat(t + 0.022 * u, v, 0.597))
        for (const edge of [t, t + 0.022]) {
          patch(body, 'Grille return', f.dark, 2, 15, (u, v) => throat(edge, v, 0.597 + 0.22 * u))
        }
      }
    } else {
      const center = V(-2.037, 0.264, s * 0.556)
      const light = new T.Group()
      light.position.copy(center)
      light.rotation.y = s * 0.161
      body.add(light)
      add(light, 'Fog lamp body', new RoundedBoxGeometry(0.046, 0.084, 0.157, 2, 0.009), f.dark)
      add(light, 'Fog light lens', new T.PlaneGeometry(0.138, 0.068).rotateY(-PI / 2), fog, -0.024)
      for (const k of [-1, 1]) {
        add(
          light,
          'Reflector flange',
          new T.BoxGeometry(0.006, 0.003, 0.133),
          f.chrome,
          -0.024,
          0.034 * k,
        )
      }
    }
  }
}

function buildLamp(body: T.Group, f: Finish, s: number, lens: T.Material, turn: boolean) {
  const at = (u: number, v: number, inner: number) => {
    const inset = inner * 0.005
    const a = Math.abs(v - 0.5)
    const corner = 0.009 * Math.max(0, (a - 0.302) / 0.198) ** 3
    const r = (u - 0.5) * ((turn ? 0.207 : 0.247) - 2 * (corner + inset))
    const t = turn ? 0.645 + r : 0.606 + r
    const p = turn
      ? surface(s, t, 0.427 + (v - 0.5) * (0.055 - 2 * inset))
      : brow(s, t, 0.411 + (v - 0.5) * (0.462 - (2 * inset) / 0.16))
    p.x -= 0.003 + inner * 0.002
    p.y += turn ? 0 : 0.003 + inner * 0.002
    p.z += smooth(0.56, 0.79, t) * s * (0.002 + 0.003 * inner)
    return p
  }
  patch(body, 'Lamp gasket', f.seal, 24, 10, (u, v) => at(u, v, 0), s < 0)
  patch(body, 'Fluted lens', lens, 24, 10, (u, v) => at(u, v, 1), s < 0)
  for (const i of [0, 1]) {
    patch(body, 'Lamp edge', f.dark, 24, 1, (u, v) => at(u, i, v))
    patch(body, 'Lamp edge', f.dark, 10, 1, (u, v) => at(i, u, v))
  }
  if (turn)
    for (const t of [0.047, 0.953]) {
      const p = at(t, 0.5, 1.5)
      oval(body, 'Lens screw', f.dark, p, 0.002, 0.004, 0.004, 10)
    }
}

function createBadge(body: T.Group) {
  // Draw the angular period wordmark directly on the sloping nose.
  const ink = mat(0xe3e5ea, 0.72, 0.28)
  ink.name = 'Mazda wordmark'
  ink.map = tex(1024, 160, (c) => {
    c.lineWidth = 26
    c.strokeStyle = '#fff'
    c.lineJoin = 'round'
    c.lineCap = 'square'
    c.transform(1, 0, -0.17, 1, 28, 0)
    const glyphs = [
      'M16 131V49H214V131M115 55V131',
      'M268 49H402V131H264V91H394',
      'M456 49H589L455 131H589',
      'M775 17V131H641V49H772',
      'M837 49H971V131H833V91H965',
    ]
    glyphs.forEach((path) => c.stroke(new Path2D(path)))
  })
  ink.alphaTest = 0.34
  patch(body, 'Mazda', ink, 30, 6, (u, v) =>
    brow(1, 0.271 + 0.181 * u, 0.235 + 0.193 * v).add(V(-0.002, 0.002, 0)),
  )
}

function createPlate(body: T.Group, f: Finish) {
  const g = new T.Group()
  g.name = 'Front registration'
  g.position.set(-2.202, 0.365, 0)
  g.rotation.z = 0.103
  body.add(g)
  add(g, 'Plate holder', new RoundedBoxGeometry(0.019, 0.174, 0.341, 2, 0.005), f.dark)
  add(g, 'Japanese plate', new T.PlaneGeometry(0.33, 0.165).rotateY(-PI / 2), plateMaterial(), -0.0102)
  for (const s of [-1, 1]) {
    add(g, 'Plate mount', new T.BoxGeometry(0.044, 0.044, 0.025), f.dark, 0.019, 0.041, s * 0.108)
    add(
      g,
      'Plate bolt',
      new T.CylinderGeometry(0.005, 0.005, 0.004, 10).rotateZ(PI / 2),
      f.chrome,
      -0.012,
      0.057,
      s * 0.105,
    )
  }
}

export function createBumper(body: T.Group, f: Finish) {
  const mesh = coolingMesh()
  const turn = optics(true, false),
    position = optics(false, false),
    fog = optics(false, true)
  for (const s of [-1, 1]) {
    buildShell(body, f, s)
    buildDucts(body, f, s, mesh, fog)
    buildLamp(body, f, s, turn, true)
    buildLamp(body, f, s, position, false)
  }
  createBadge(body)
  createPlate(body, f)
  return (on: boolean) => {
    turn.emissiveIntensity = on ? 0.31 : 0.013
    position.emissiveIntensity = on ? 0.56 : 0.022
    fog.emissiveIntensity = on ? 0.917 : 0.024
  }
}
