import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, mix, patch, trace, tex, V, haloTexture, PI, type Finish } from './geometry'

// The rear panel bows towards the centre when viewed from above.
const base = (z: number) => 1.932 - 0.045 * (z / 0.76) ** 4
type Face = (u: number, v: number) => T.Vector3

function roundedPanel(
  group: T.Group,
  name: string,
  m: T.Material,
  z: number,
  y: number,
  w: number,
  h: number,
  r: number,
  offset: number,
  bulge = 0,
  slope = 0,
): Face {
  const face: Face = (u, v) => {
    const dy = (v - 0.5) * h
    const d = Math.max(0, Math.abs(dy) - h * 0.5 + r)
    const limit = w * 0.5 - r + Math.sqrt(Math.max(0, r * r - d * d))
    const side = z + (1 - 2 * u) * limit
    return V(
      base(side) + offset + bulge * (1 - (2 * u - 1) ** 6) * (1 - (2 * v - 1) ** 4),
      y + dy - slope * (Math.abs(side) - Math.abs(z)),
      side,
    )
  }
  patch(group, name, m, w > 0.9 ? 44 : 16, 18, face)
  return face
}

function border(root: T.Group, face: Face, m: T.Material, r: number) {
  const points = []
  for (let i = 0; i < 20; i++) points.push(face(i / 20, 0))
  for (let i = 0; i < 20; i++) points.push(face(1, i / 20))
  for (let i = 0; i < 20; i++) points.push(face(1 - i / 20, 1))
  for (let i = 0; i < 20; i++) points.push(face(0, 1 - i / 20))
  trace(root, 'Rolled edge', m, r, points, 8, true, 118)
}

function lens(name: string, color: number, emission: number, columns: number) {
  const glass = mat(color, 0.2, 0.22)
  glass.name = name
  const map = tex(512, 128, (c) => {
    const glow = c.createRadialGradient(256, 64, 12, 256, 64, 303)
    glow.addColorStop(0, '#fff')
    glow.addColorStop(0.58, '#bababa')
    glow.addColorStop(1, '#6b6b6b')
    c.fillStyle = glow
    c.fillRect(0, 0, 512, 128)
    for (let i = 0; i < columns; i++) {
      const x = (i * 512) / columns
      c.fillStyle = 'rgba(255,255,255,.63)'
      c.fillRect(x, 0, 1.8, 128)
      c.fillStyle = 'rgba(0,0,0,.48)'
      c.fillRect(x + 2.15, 0, 1.8, 128)
    }
    for (let y = 1; y < 128; y += 9) {
      c.fillStyle = 'rgba(255,255,255,.45)'
      c.fillRect(0, y, 512, 1.4)
      c.fillStyle = 'rgba(0,0,0,.52)'
      c.fillRect(0, y + 1.7, 512, 1.4)
    }
  })
  glass.map = glass.emissiveMap = map
  glass.emissive.setHex(emission)
  glass.emissiveIntensity = 0.15
  return glass
}

function lightClusters(root: T.Group, f: Finish) {
  const graphite = mat(0x747477, 0.44, 0.365)
  graphite.name = 'Tail garnish'
  const panel = roundedPanel(root, 'Rear garnish', graphite, 0, 0.62, 1.423, 0.282, 0.056, 0.006, 0.0015)
  border(root, panel, f.seal, 0.0063)
  const red = lens('Stop lamps', 0xe52218, 0xff0801, 52)
  const amber = lens('Rear turn indicators', 0xff8312, 0xff7300, 34)
  const white = lens('Reverse lights', 0xe9eae0, 0xfff6d4, 22)
  const reflex = lens('Ruby reflector', 0x9a0e08, 0xef0b04, 42)
  const baseRed = mat(0x610302, 0.21, 0.22)
  const blush = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff2008,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  const glows: T.Sprite[] = []
  for (const s of [-1, 1]) {
    const z = 0.495 * s
    const plate = (
      name: string,
      m: T.Material,
      shift: number,
      y: number,
      w: number,
      h: number,
      r: number,
      depth: number,
      crown = 0,
    ) => roundedPanel(root, name, m, z + s * shift, y - shift * 0.018, w, h, r, depth, crown, 0.018)
    const seat = plate('Lamp pocket', f.seal, 0, 0.62, 0.384, 0.195, 0.044, 0.014)
    border(root, seat, graphite, 0.0097)
    const rim = plate('Lamp seal', f.dark, 0, 0.62, 0.368, 0.18, 0.036, 0.024)
    border(root, rim, f.chrome, 0.0064)
    border(root, plate('Lens base', baseRed, 0, 0.62, 0.352, 0.165, 0.03, 0.028), f.seal, 0.003)
    plate('Upper red lens', red, 0, 0.662, 0.344, 0.067, 0.019, 0.031, 0.006)
    plate('Reflex inset', reflex, 0, 0.656, 0.15, 0.038, 0.004, 0.038, 0.0013)
    plate('Reverse lens', white, -0.119, 0.578, 0.105, 0.067, 0.014, 0.031, 0.006)
    plate('Amber lens', amber, 0.054, 0.578, 0.235, 0.067, 0.014, 0.031, 0.006)
    const strip = plate('Lens divider', f.chrome, 0, 0.62, 0.354, 0.016, 0.006, 0.036, 0.003)
    border(root, strip, f.chrome, 0.0016)
    for (const dz of [-0.153, 0.153]) {
      const zz = z + s * dz
      add(
        root,
        'Retaining screw',
        new T.CylinderGeometry(0.0026, 0.0026, 0.003, 8).rotateZ(PI / 2),
        f.dark,
        base(zz) + 0.039,
        0.62 - dz * 0.018,
        zz,
      )
    }
    const halo = new T.Sprite(blush)
    halo.position.set(base(z) + 0.047, 0.664, z)
    root.add(halo)
    glows.push(halo)
  }
  return (brake: boolean, on: boolean) => {
    red.emissiveIntensity = brake ? 4.7 : on ? 1.42 : 0.035
    reflex.emissiveIntensity = brake ? 1.8 : on ? 0.51 : 0.06
    blush.opacity = brake ? 1.26 : on ? 0.53 : 0
    for (const glow of glows) {
      glow.visible = on || brake
      glow.scale.set(brake ? 0.62 : 0.435, brake ? 0.39 : 0.21, 1)
    }
  }
}

export function plateMaterial() {
  const enamel = mat(0xfffdf1, 0.18, 0.33)
  enamel.name = 'Shinagawa 55'
  enamel.map = tex(1024, 512, (c) => {
    c.fillStyle = '#f7f8f3'
    c.fillRect(0, 0, 1024, 512)
    c.lineWidth = 7
    c.strokeStyle = '#b1b9b2'
    c.beginPath()
    c.roundRect(11, 11, 1002, 490, 33)
    c.stroke()
    c.fillStyle = c.strokeStyle = '#134b38'
    c.lineWidth = 13
    c.lineJoin = 'round'
    // All plate glyphs are paths so offline browsers need no Japanese font.
    c.strokeRect(276, 52, 78, 44)
    c.strokeRect(246, 120, 58, 60)
    c.strokeRect(329, 120, 58, 60)
    c.stroke(new Path2D('M441 42v69Q441 156 417 185 M492 46V171 M548 39V185'))
    for (const x of [600, 710]) {
      c.save()
      c.translate(x, 0)
      c.stroke(new Path2D('M74 56H13L8 111C27 91 77 93 77 136S16 190 6 153'))
      c.restore()
    }
    c.lineCap = 'round'
    c.lineWidth = 17
    c.stroke(new Path2D('M76 310Q139 322 203 289 M118 254Q148 326 186 358Q94 331 87 385Q83 430 178 425'))
    for (const x of [338, 486]) {
      c.beginPath()
      c.arc(x, 330, 21, 0, PI * 2)
      c.fill()
    }
    c.lineWidth = 32
    c.stroke(
      new Path2D(
        'M626 259C641 215 734 219 731 277Q730 324 681 330C744 331 749 423 707 438Q654 461 621 414',
      ),
    )
    c.beginPath()
    c.roundRect(810, 231, 112, 211, 52)
    c.stroke()
  })
  return enamel
}

function numberPlate(root: T.Group, f: Finish) {
  const housing = roundedPanel(root, 'Plate recess', f.dark, 0, 0.611, 0.419, 0.236, 0.03, 0.012)
  border(root, housing, f.dark, 0.004)
  const enamel = plateMaterial()
  add(
    root,
    'Licence holder',
    new RoundedBoxGeometry(0.013, 0.173, 0.338, 2, 0.006),
    f.chrome,
    1.951,
    0.593,
    0,
  )
  add(
    root,
    'Period Japanese plate',
    new T.PlaneGeometry(0.33, 0.165).rotateY(PI / 2),
    enamel,
    1.958,
    0.593,
    0,
  )
  add(
    root,
    'Registration light hood',
    new RoundedBoxGeometry(0.046, 0.029, 0.279, 2, 0.008),
    f.dark,
    1.96,
    0.713,
    0,
  )
  const bulb = mat(0xffedd6, 0.15, 0.36)
  bulb.emissive.setHex(0x746748)
  for (const s of [-1, 1]) {
    const r = s > 0 ? 0.011 : 0.0055
    add(root, 'Plate light', new T.BoxGeometry(0.021, 0.004, 0.063), bulb, 1.968, 0.699, 0.077 * s)
    add(
      root,
      'Plate fixing',
      new T.CylinderGeometry(r, r, 0.006, 14).rotateZ(PI / 2),
      f.chrome,
      1.961,
      0.65,
      s * 0.105,
    )
  }
}

function rearBumper(root: T.Group, f: Finish) {
  // Sweep a rounded chrome section around each corner. Rubber pads follow this same path.
  for (const s of [-1, 1]) {
    const path = new T.CatmullRomCurve3([
      V(1.981, 0.436, 0),
      V(1.98, 0.436, s * 0.335),
      V(1.972, 0.436, s * 0.567),
      V(1.959, 0.436, s * 0.685),
      V(1.934, 0.436, s * 0.743),
      V(1.879, 0.436, s * 0.773),
      V(1.79, 0.436, s * 0.78),
      V(1.683, 0.436, s * 0.782),
    ])
    const hull = (t: number, v: number, rubber = false) => {
      const p = path.getPointAt(t)
      const tangent = path.getTangentAt(t)
      const normal = V(s * tangent.z, 0, -s * tangent.x)
      const theta = PI * 2 * v
      const round = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 0.43)
      const radius = rubber ? 0.008 : 0.031
      p.y += round(Math.sin(theta)) * (rubber ? 0.017 : 0.028)
      return p.addScaledVector(normal, (rubber ? 0.029 : 0) + radius * round(Math.cos(theta)))
    }
    patch(root, 'Chrome bumper', f.chrome, 86, 22, (u, v) => hull(u, v), s > 0)
    patch(root, 'Corner rubber', f.seal, 52, 16, (u, v) => hull(mix(0.43, 0.982, u), v, true), s > 0)
    const cap = (t: number, rubber: boolean) => {
      const p = hull(t, 0, rubber).lerp(hull(t, 0.5, rubber), 0.5)
      patch(root, 'End cap', rubber ? f.seal : f.chrome, 22, 1, (u, v) =>
        p.clone().lerp(hull(t, u, rubber), v),
      )
    }
    cap(1, false)
    cap(0.43, true)
    cap(0.982, true)
    add(
      root,
      'Bumper mount',
      new RoundedBoxGeometry(0.081, 0.043, 0.045, 2, 0.006),
      f.dark,
      1.934,
      0.437,
      s * 0.361,
    )
    add(
      root,
      'Bumper end',
      new RoundedBoxGeometry(0.038, 0.056, 0.061, 3, 0.018),
      f.chrome,
      1.684,
      0.436,
      s * 0.782,
    )
    add(
      root,
      'Bumper stud',
      new T.CylinderGeometry(0.006, 0.006, 0.004, 14),
      f.chrome,
      1.972,
      0.465,
      s * 0.489,
    )
  }
}

function exhaust(root: T.Group, f: Finish) {
  const steel = mat(0x47474c, 0.82, 0.34)
  const soot = mat(0x030304, 0.01, 0.95)
  const z = 0.508
  add(root, 'Rear silencer', new RoundedBoxGeometry(0.32, 0.135, 0.208, 4, 0.063), steel, 1.68, 0.213, z)
  const pipe = (m: T.Material, r: number, depth: number, end: number, open = true) => {
    add(
      root,
      'Tailpipe',
      new T.CylinderGeometry(r, r, depth, 36, 1, open).rotateZ(-PI / 2),
      m,
      end - depth * 0.5,
      0.193,
      z,
    )
  }
  pipe(f.chrome, 0.039, 0.275, 2.032)
  pipe(soot, 0.035, 0.187, 2.032)
  pipe(soot, 0.035, 0.005, 1.852, false)
  add(
    root,
    'Rolled exhaust lip',
    new T.TorusGeometry(0.037, 0.0022, 8, 36).rotateY(PI / 2),
    f.chrome,
    2.032,
    0.193,
    z,
  )
}

export function createTail(parent: T.Group, f: Finish) {
  const root = new T.Group()
  root.name = 'S30 rear trim'
  parent.add(root)
  const setLights = lightClusters(root, f)
  numberPlate(root, f)
  rearBumper(root, f)
  exhaust(root, f)
  setLights(false, true)
  return setLights
}
