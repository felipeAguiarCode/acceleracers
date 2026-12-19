import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  mat,
  mix,
  spline,
  patch,
  PI,
  tex,
  sweep,
  oval,
  haloTexture,
  smooth,
  trace,
  type Finish,
} from './geometry'

import { width } from './profile'

const RETURN = [
  [0.13, 1.977],
  [0.15, 2.013],
  [0.19, 2.058],
  [0.205, 2.071],
  [0.252, 2.097],
  [0.294, 2.127],
  [0.339, 2.157],
  [0.38, 2.172],
  [0.445, 2.181],
  [0.474, 2.18],
  [0.49, 2.176],
  [0.501, 2.17],
  [0.511, 2.156],
  [0.516, 2.144],
  [0.523, 2.15],
  [0.538, 2.151],
  [0.545, 2.151],
  [0.72, 2.144],
  [0.788, 2.14],
  [0.809, 2.138],
  [0.824, 2.134],
]
const sideRadius = (y: number) => width(1.715, y) - 0.102
const shell = (t: number, y: number) => {
  const width = sideRadius(y),
    x = spline(RETURN, y) - 0.00027 * smooth(0.35, 0.404, y) * smooth(0.509, 0.468, y)
  if (t <= 0.64) return V(x - 0.014 * (t / 0.64) ** 2, y, (width * t) / 0.64)
  if (t < 0.76) {
    const a = ((t - 0.64) / 0.12) * PI * 0.5
    return V(x - 0.104 + 0.09 * Math.cos(a), y, width + 0.088 * Math.sin(a))
  }
  const k = (t - 0.76) / 0.24
  return V(mix(x - 0.104, 1.715, k), y, width + 0.088 + 0.014 * k ** 1.5)
}
export const rim = (t: number) => shell(t, 0.824)

function shade(name: string, color: number, metal: number, roughness: number) {
  const m = mat(color, metal, roughness)
  m.name = name
  return m
}

function block(
  parent: T.Group,
  name: string,
  m: T.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  r = 0.002,
) {
  return add(parent, name, new RoundedBoxGeometry(d, h, w, 2, r), m, x, y, z)
}

function bodywork(root: T.Group, { paint, seal, dark }: Finish) {
  function profile(t: number, y: number, s: number) {
    const p = shell(t, y)
    p.z *= s
    const z = Math.abs(p.z)
    const slot = smooth(0.53, 0.546, y) * smooth(0.798, 0.783, y) * smooth(0.895, 0.873, z)
    const recess = smooth(0.298, 0.33, y) * smooth(0.489, 0.465, y) * smooth(0.36, 0.306, z)
    const pipe = smooth(0.48, 0.537, z) * smooth(0.804, 0.75, z)
    p.x -= 0.054 * slot + 0.072 * recess + 0.153 * pipe * smooth(0.284, 0.212, y)
    p.x -= 0.004 * (1 - smooth(0.0, 0.007, Math.abs(y - 0.516)))
    return p
  }
  const normal = (t: number, y: number, s: number) => {
    const dt = 0.00085,
      dy = 0.00055
    const a = profile(Math.min(1, t + dt), y, s).sub(profile(Math.max(0, t - dt), y, s))
    if (t === 0) a.x = 0
    if (t === 1) a.z = 0
    const b = profile(t, Math.min(0.824, y + dy), s).sub(profile(t, Math.max(0.13, y - dy), s))
    return b.cross(a).multiplyScalar(s).normalize()
  }
  const runs: [number, number, number][] = [
    [0, 0.64, 110],
    [0.64, 0.76, 24],
    [0.76, 1, 24],
  ]
  for (const s of [-1, 1]) {
    const bands: [number, number, number, T.Material][] = [
      [0.13, 0.205, 9, dark],
      [0.205, 0.288, 11, paint],
      [0.288, 0.493, 38, paint],
      [0.493, 0.511, 6, paint],
      [0.511, 0.522, 4, seal],
      [0.522, 0.53, 3, paint],
      [0.53, 0.546, 4, paint],
      [0.546, 0.783, 12, paint],
      [0.783, 0.798, 5, paint],
      [0.798, 0.824, 10, paint],
    ]
    for (const [a, b, nu] of runs) {
      for (const [low, high, nv, m] of bands) {
        const panel = patch(
          root,
          'Rear bumper return',
          m,
          nu,
          nv,
          (u, v) => profile(mix(a, b, u), mix(low, high, v), s),
          s > 0,
        )
        // Estimate normals in continuous panel coordinates across patch boundaries.
        const n = panel.geometry.getAttribute('normal')
        for (let j = 0; j <= nv; j++)
          for (let i = 0; i <= nu; i++) {
            if (i && j && i !== nu && j !== nv) continue
            const v = normal(mix(a, b, i / nu), mix(low, high, j / nv), s)
            n.setXYZ(j * (nu + 1) + i, v.x, v.y, v.z)
          }
      }
    }
    const floor = new T.Shape()
    floor.moveTo(1.715, 0)
    for (let i = 0; i <= 160; i++) {
      const p = profile(i / 160, 0.13, s)
      floor.lineTo(p.x, p.z)
    }
    floor.closePath()
    add(root, 'Underside closure', new T.ShapeGeometry(floor).rotateX(PI * 0.5), dark, 0, 0.13)
    sweep(root, 'Skirt seam', seal, 0.003, (t) => profile(t, 0.205, s), 92)
    sweep(
      root,
      'Black body crease',
      seal,
      0.0048,
      (t) => {
        const p = profile(t, 0.516, s)
        return p.add(V(0.003 * (1 - smooth(0.64, 0.76, t)), 0, s * 0.001 * smooth(0.64, 0.76, t)))
      },
      95,
    )
  }
}

function plate(root: T.Group, f: Finish) {
  const plaque = shade('MI 85492', 0xffffff, 0.13, 0.41)
  plaque.map = tex(1152, 244, (c) => {
    c.fillStyle = '#090a0b'
    c.fillRect(0, 0, 1152, 244)
    c.lineWidth = 4
    c.strokeStyle = '#555658'
    c.beginPath()
    c.roundRect(8, 8, 1136, 228, 16)
    c.stroke()
    c.font = '900 202px Arial, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#ff7e26'
    c.fillText('MI', 183, 136, 230)
    c.fillStyle = '#fbfbec'
    for (let i = 0; i < 5; i++) c.fillText('85492'[i], 440 + i * 141, 136, 127)
    c.save()
    c.translate(336, 135)
    c.strokeStyle = '#edeee6'
    c.lineWidth = 3
    c.beginPath()
    c.arc(0, 0, 24, 0, 2 * PI)
    c.stroke()
    c.font = 'bold 28px serif'
    c.fillText('RI', 0, 2)
    c.restore()
    for (const x of [38, 1114])
      for (const y of [35, 209]) {
        c.beginPath()
        c.arc(x, y, 7, 0, 2 * PI)
        c.fillStyle = '#818487'
        c.fill()
      }
  })
  block(root, 'Plate bracket', f.seal, 0.56, 0.134, 0.035, 2.118, 0.396, 0, 0.006)
  block(root, 'Rolled plate edge', f.chrome, 0.534, 0.117, 0.008, 2.135, 0.396, 0, 0.003)
  add(root, 'Milano', new T.PlaneGeometry(0.528, 0.112).rotateY(PI * 0.5), plaque, 2.1395, 0.396)
  for (const s of [-1, 1]) {
    block(root, 'Plate lamp bezel', f.dark, 0.023, 0.075, 0.026, 2.115, 0.397, s * 0.29)
    block(root, 'Plate lamp', f.chrome, 0.009, 0.045, 0.011, 2.129, 0.397, s * 0.287)
  }
}

// The Cavallino is a small, bevelled casting standing proud of the louvers.
function badge(root: T.Group) {
  const prancing = new T.Shape()
  prancing.moveTo(36, 19)
  prancing.lineTo(33, 7)
  prancing.lineTo(43, 14)
  prancing.lineTo(47, 5)
  prancing.lineTo(49, 15)
  prancing.quadraticCurveTo(64, 17, 71, 13)
  prancing.lineTo(64, 20)
  prancing.lineTo(80, 22)
  prancing.lineTo(70, 25)
  prancing.quadraticCurveTo(72, 30, 82, 34)
  prancing.lineTo(75, 35)
  prancing.lineTo(85, 46)
  prancing.lineTo(78, 44)
  prancing.quadraticCurveTo(79, 58, 88, 69)
  prancing.quadraticCurveTo(95, 79, 100, 97)
  prancing.quadraticCurveTo(116, 104, 120, 122)
  prancing.bezierCurveTo(137, 115, 111, 84, 125, 60)
  prancing.quadraticCurveTo(124, 75, 130, 79)
  prancing.quadraticCurveTo(133, 68, 138, 61)
  prancing.quadraticCurveTo(133, 75, 141, 92)
  prancing.lineTo(144, 85)
  prancing.quadraticCurveTo(152, 113, 122, 130)
  prancing.bezierCurveTo(130, 148, 108, 151, 112, 160)
  prancing.lineTo(124, 167)
  prancing.quadraticCurveTo(132, 170, 127, 178)
  prancing.lineTo(121, 184)
  prancing.lineTo(117, 194)
  prancing.lineTo(108, 192)
  prancing.lineTo(111, 185)
  prancing.lineTo(117, 182)
  prancing.lineTo(120, 174)
  prancing.lineTo(99, 166)
  prancing.quadraticCurveTo(98, 161, 101, 156)
  prancing.lineTo(91, 149)
  prancing.lineTo(82, 155)
  prancing.lineTo(89, 169)
  prancing.lineTo(78, 172)
  prancing.quadraticCurveTo(64, 169, 54, 174)
  prancing.lineTo(48, 183)
  prancing.lineTo(38, 182)
  prancing.lineTo(43, 173)
  prancing.lineTo(49, 173)
  prancing.lineTo(59, 165)
  prancing.lineTo(78, 163)
  prancing.lineTo(66, 151)
  prancing.lineTo(76, 138)
  prancing.quadraticCurveTo(74, 127, 79, 118)
  prancing.quadraticCurveTo(71, 106, 60, 100)
  prancing.lineTo(51, 94)
  prancing.lineTo(39, 114)
  prancing.quadraticCurveTo(36, 117, 31, 113)
  prancing.lineTo(19, 94)
  prancing.lineTo(12, 99)
  prancing.lineTo(5, 96)
  prancing.lineTo(11, 85)
  prancing.lineTo(24, 86)
  prancing.lineTo(36, 102)
  prancing.lineTo(43, 86)
  prancing.quadraticCurveTo(40, 82, 41, 78)
  prancing.lineTo(26, 81)
  prancing.lineTo(15, 66)
  prancing.lineTo(8, 70)
  prancing.lineTo(2, 67)
  prancing.lineTo(6, 58)
  prancing.lineTo(18, 57)
  prancing.lineTo(31, 70)
  prancing.lineTo(47, 64)
  prancing.quadraticCurveTo(53, 52, 49, 42)
  prancing.lineTo(36, 47)
  prancing.lineTo(29, 46)
  prancing.lineTo(19, 54)
  prancing.lineTo(11, 53)
  prancing.lineTo(7, 45)
  prancing.lineTo(16, 39)
  prancing.lineTo(22, 30)
  prancing.lineTo(31, 24)
  prancing.lineTo(27, 24)
  prancing.lineTo(31, 20)
  prancing.lineTo(25, 19)
  prancing.closePath()
  const relief = new T.ExtrudeGeometry(prancing, {
    depth: 4.5,
    steps: 1,
    bevelThickness: 0.85,
    bevelSize: 0.77,
    bevelSegments: 2,
    curveSegments: 4,
  })
  relief
    .translate(-74, -100, 0)
    .scale(0.00072, -0.00072, 0.00072)
    .rotateY(PI * 0.5)
  const casting = relief.getAttribute('position')
  for (let i = 0; i < casting.count; i++) {
    const bow = 0.0012 * Math.sin(147 * casting.getY(i) + 87 * casting.getZ(i))
    casting.setX(i, casting.getX(i) + bow)
  }
  relief.computeVertexNormals()
  const metal = shade('Cavallino rampante', 0xebebea, 0.56, 0.21)
  metal.emissive.setHex(0x4b4b4b)
  add(root, 'Chrome prancing horse', relief, metal, 2.151, 0.665)
  const detail = shade('Cavallino engraving', 0x3c4044, 0.68, 0.28)
  oval(root, 'Cavallino eye', detail, V(2.155, 0.715, 0.029), 0.001, 0.00064, 0.0015, 8)
  trace(
    root,
    'Engraved mane',
    detail,
    0.00055,
    [V(2.1545, 0.716, 0.014), V(2.1546, 0.712, 0.01), V(2.155, 0.695, 0.006)],
    5,
    false,
    10,
  )
}

function silencer(root: T.Group, f: Finish) {
  const steel = shade('Anodised steel', 0x8b8985, 0.87, 0.34)
  const bore = shade('Exhaust lining', 0x030305, 0.01, 0.99)
  bore.envMapIntensity = 0.008
  bore.metalness = 0.89
  const patina = shade('Welded collar', 0x6b5d4a, 0.85, 0.37)
  const box = new T.CylinderGeometry(0.084, 0.084, 1.024, 32).rotateX(PI * 0.5)
  add(root, 'Transverse silencer', box, steel, 1.808, 0.272)
  for (const s of [-1, 1]) {
    for (const a of [0.241, 0.435]) {
      add(
        root,
        'Silencer band',
        new T.CylinderGeometry(0.086, 0.086, 0.018, 24).rotateX(PI * 0.5),
        patina,
        1.808,
        0.272,
        s * a,
      )
    }
    const shield = block(
      root,
      'Twin exhaust cutout',
      f.seal,
      0.233,
      0.119,
      0.021,
      1.983,
      0.196,
      s * 0.644,
      0.01,
    )
    shield.rotation.z = -0.286
    for (const col of [-1, 1]) {
      const z = (0.644 + 0.049 * col) * s
      trace(
        root,
        'Exhaust collector',
        steel,
        0.031,
        [V(1.808, 0.272, s * 0.476), V(1.84, 0.236, s * 0.552), V(1.91, 0.206, z), V(2.013, 0.196, z)],
        14,
        false,
        12,
      )
      // Hollow stainless tip with a double wall and a rolled rim.
      const shape = [
        [1.935, 0.033],
        [1.963, 0.04],
        [1.987, 0.04],
        [2.008, 0.041],
        [2.163, 0.041],
        [2.17, 0.0415],
        [2.172, 0.0405],
        [2.173, 0.0385],
        [2.171, 0.0365],
        [2.164, 0.036],
        [2.142, 0.036],
        [2.031, 0.035],
      ]
      for (const [a, b, m] of [
        [0, 2, steel],
        [2, 3, patina],
        [3, 9, f.chrome],
        [9, 11, bore],
      ] as const) {
        const points = shape.slice(a, b + 1).map(([x, r]) => new T.Vector2(r, x))
        const shell = new T.LatheGeometry(points, 40).rotateZ(-PI * 0.5)
        const pos = shell.getAttribute('position')
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i)
          pos.setX(i, x + 0.118 * pos.getY(i) * smooth(2.04, 2.172, x))
        }
        shell.computeVertexNormals()
        add(root, 'Rolled exhaust tip', shell, m, 0, 0.197, z)
      }
      add(
        root,
        'Recessed exhaust bore',
        new T.CircleGeometry(0.037, 36).rotateY(PI * 0.5),
        bore,
        2.034,
        0.197,
        z,
      )
    }
  }
}

function rearLights(root: T.Group, f: Finish) {
  const black = shade('Grille shadow', 0x020307, 0.015, 0.91)
  const satin = shade('Black tail louvers', 0x0f1013, 0.34, 0.4)
  satin.envMapIntensity = 0.63
  const amber = shade('Amber indicators', 0xed6507, 0.22, 0.26)
  const stop = shade('Stop lamps', 0xc00a07, 0.23, 0.25)
  const running = shade('Tail lamps', 0xb4070c, 0.18, 0.27)
  const fog = shade('Rear fog lamps', 0x9b0510, 0.23, 0.3)
  const backup = shade('Reverse lamps', 0xbcb7ac, 0.33, 0.27)
  stop.emissive.setHex(0xff1306)
  running.emissive.setHex(0xfa0c04)
  amber.emissive.setHex(0x793302)
  amber.emissiveIntensity = 0.42
  const redHalo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1406,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
  const lights: T.Sprite[] = []
  const centreX = (y: number, z: number) => 2.148 - 0.011 * (z / 0.9) ** 2 - 0.041 * (y - 0.665)
  function bowed(
    name: string,
    m: T.Material,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    d: number,
    r: number,
  ) {
    const geo = new RoundedBoxGeometry(d, h, w, 1, r)
    const p = geo.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + centreX(y + p.getY(i), z + p.getZ(i)) - x)
    geo.computeVertexNormals()
    return add(root, name, geo, m, 0, y, z)
  }
  bowed('Tail recess', black, 1.788, 0.249, 0.043, 0.665, 0, 0.017, 0.006)
  for (let i = -18; i <= 18; i++) {
    const z = 0.0216 * i
    bowed('Radiator screen', satin, 0.004, 0.234, 0.032, 0.665, z, 0.008, 0.001)
  }
  const lensGrid = tex(96, 96, (c) => {
    c.fillStyle = '#ebebeb'
    c.fillRect(0, 0, 96, 96)
    for (let i = 0; i < 96; i += 16) {
      c.fillStyle = '#fefefe'
      c.fillRect(i, 0, 3, 96)
      c.fillStyle = '#cdcdcd'
      c.fillRect(i + 13, 0, 3, 96)
      c.fillStyle = '#ddd'
      c.fillRect(0, i + 13, 96, 2)
      c.fillStyle = '#fff'
      c.fillRect(0, i, 96, 2)
    }
  })
  lensGrid.wrapS = lensGrid.wrapT = T.RepeatWrapping
  lensGrid.repeat.set(5, 5)
  for (const m of [running, stop, amber, backup, fog]) m.map = lensGrid
  for (const s of [-1, 1]) {
    const z = s * 0.646
    bowed('Light gasket', f.seal, 0.489, 0.215, 0.029, 0.665, z, 0.019, 0.009)
    for (const [a, b, m] of [
      [0.417, 0.514, backup],
      [0.517, 0.629, running],
      [0.632, 0.751, stop],
      [0.754, 0.87, amber],
    ] as const) {
      const center = (s * (a + b)) / 2
      bowed('Prismatic lens', m, b - a, 0.185, 0.021, 0.665, center, 0.014, 0.006)
      for (const k of [-1, 1]) {
        bowed('Lens edge', m, b - a - 0.007, 0.007, 0.014, 0.665 + k * 0.082, center, 0.002, 0.0007)
      }
      if (m === stop || m === running) {
        const flare = new T.Sprite(redHalo)
        flare.name = 'Stop lamp glow'
        flare.position.set(2.156, 0.665, center)
        root.add(flare)
        lights.push(flare)
      }
    }
    for (const edge of [0.408, 0.882]) {
      bowed('Panel upright', satin, 0.013, 0.235, 0.012, 0.666, s * edge, 0.02, 0.002)
    }
    for (const [name, w, h, d, r, offset, finish] of [
      ['Fog lamp trim', 0.152, 0.054, 0.017, 0.0045, -0.0043, f.seal],
      ['Rear fog lamp', 0.132, 0.039, 0.006, 0.0025, 0.0032, fog],
    ] as const) {
      const lamp = block(root, name, finish, w, h, d, 0, 0.422, s * 0.492, r)
      const g = lamp.geometry
      const pos = g.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        const q = shell(
          (0.64 * (0.492 + s * pos.getZ(i))) / sideRadius(0.422 + pos.getY(i)),
          0.422 + pos.getY(i),
        )
        pos.setX(i, pos.getX(i) + q.x + offset)
      }
      g.computeVertexNormals()
    }
  }
  // A narrow rim and eight blades conceal the coloured lenses at grazing angles.
  for (let i = 0; i <= 9; i++) {
    const y = 0.543 + i * 0.027
    const border = i === 0 || i === 9
    const h = border ? 0.015 : 0.0093
    // Constant section extrusion along the gently convex face of the car.
    const section = [
      [-0.024, -0.5],
      [-0.003, -0.5],
      [0, -0.38],
      [0.001, -0.22],
      [0.001, 0.15],
      [0, 0.38],
      [-0.002, 0.5],
      [-0.024, 0.5],
      [-0.024, -0.5],
    ]
    patch(
      root,
      'Horizontal grille blade',
      satin,
      24,
      8,
      (u, v) => {
        const z = mix(-0.893, 0.893, u)
        const [dx, dy] = section[Math.round(v * 8)]
        return V(centreX(y, z) + dx, y + h * dy, z)
      },
      true,
    )
    for (const s of [1, -1]) {
      const z = 0.893 * s
      const shape = new T.Shape(section.map(([dx, dy]) => new T.Vector2(dx, h * dy)))
      add(root, 'Grille blade end', new T.ShapeGeometry(shape), satin, centreX(y, z), y, z)
    }
  }
  badge(root)
  return (brake: boolean, on: boolean) => {
    running.emissiveIntensity = brake ? 1.18 : on ? 0.69 : 0.025
    stop.emissiveIntensity = brake ? 3.72 : on ? 0.28 : 0.015
    redHalo.opacity = brake ? 0.81 : on ? 0.28 : 0
    for (const glow of lights) {
      glow.visible = brake || on
      glow.scale.set(brake ? 0.525 : 0.355, brake ? 0.419 : 0.296, 1)
    }
  }
}

export function createTail(body: T.Group, f: Finish) {
  const root = new T.Group()
  root.name = 'Testarossa • rear fascia'
  body.add(root)
  bodywork(root, f)
  silencer(root, f)
  plate(root, f)
  const setLights = rearLights(root, f)
  setLights(false, true)
  return setLights
}
