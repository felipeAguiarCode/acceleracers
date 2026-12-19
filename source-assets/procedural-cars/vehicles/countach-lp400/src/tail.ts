import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  mix,
  patch,
  spline,
  trace,
  tex,
  V,
  haloTexture,
  PI,
  type Finish,
  type XYZ,
} from './geometry'

import { skin } from './body'
import { deckSide } from './deck'

// Cross sections in the YZ plane, in metres from the transverse centreline.
type Section = [number, number][]
const REAR_EDGE: Section = [
  [0, 0.756],
  [0.453, 0.756],
  [0.49, 0.792],
  [0.849, 0.746],
  [0.876, 0.722],
  [0.876, 0.586],
  [0.868, 0.545],
  [0.747, 0.502],
  [0.501, 0.463],
  [0.461, 0.505],
  [0, 0.505],
]

function profile(points: Section, side = 1) {
  return new T.Shape(points.map(([z, y]) => new T.Vector2(-side * z, y)))
}

function rearShell(root: T.Group, f: Finish) {
  // Sample the same vertices as the trunk lid, shoulder, quarter panel and belly.
  // This keeps the panels joined even where the body line rolls into the lamps.
  for (const s of [-1, 1]) {
    const arc = (i: number, u: number) =>
      V(
        1.958,
        mix(REAR_EDGE[i][1], REAR_EDGE[i + 1][1], u),
        s * mix(REAR_EDGE[i][0], REAR_EDGE[i + 1][0], u),
      )
    const seam = (i: number, n: number, at: (u: number) => T.Vector3) => {
      patch(
        root,
        'Rear quarters',
        f.paint,
        n,
        9,
        (u, v) => {
          const p = at(u),
            end = arc(i, u)
          const curvature = v ** 2 + v * (1 - v) * 0.45
          p.y = mix(p.y, end.y, curvature)
          p.z = mix(p.z, end.z, curvature)
          p.x = 1.906 + 0.052 * (1 - (1 - v) ** 2)
          return p
        },
        s < 0,
      )
    }
    seam(0, 26, (u) => V(1.906, 0.764 + 0.003 * (1 - u * u), s * 0.455 * u))
    seam(1, 8, (u) => V(1.906, 0.764 + 0.036 * u, s * (0.455 + 0.035 * u)))
    seam(2, 32, (u) => deckSide(1, u, s))
    const flank = (t: number) => skin(1.906, 0.754 - 0.217 * t, s)
    seam(3, 4, (u) => flank((4 * u) / 31))
    seam(4, 20, (u) => flank((4 + 20 * u) / 31))
    seam(5, 7, (u) => flank((24 + 7 * u) / 31))
    const base = (t: number) =>
      V(
        1.906,
        spline(
          [
            [0, 0.537],
            [0.38, 0.493],
            [1, 0.454],
          ],
          t,
        ),
        s *
          spline(
            [
              [0, 0.874],
              [0.38, 0.75],
              [1, 0.5],
            ],
            t,
          ),
      )
    seam(6, 5, (u) => base((5 * u) / 12))
    seam(7, 7, (u) => base((5 + 7 * u) / 12))
    seam(8, 4, (u) => V(1.906, 0.454 + 0.043 * u, s * (0.5 - 0.043 * u)))
    seam(9, 3, (u) => V(1.906, 0.497, s * 0.457 * (1 - u)))
    add(root, 'Tail panel', new T.ShapeGeometry(profile(REAR_EDGE, s)).rotateY(PI / 2), f.paint, 1.958)
  }
}

function ribbedLens(name: string, color: number, emission: number) {
  const m = mat(color, 0.26, 0.215)
  m.name = name
  m.emissive.setHex(emission)
  const optic = tex(256, 256, (c) => {
    const glow = c.createRadialGradient(128, 128, 19, 128, 128, 164)
    glow.addColorStop(0, '#fff')
    glow.addColorStop(0.44, '#ddd')
    glow.addColorStop(0.73, '#959595')
    glow.addColorStop(1, '#b0b0b0')
    c.fillStyle = glow
    c.fillRect(0, 0, 256, 256)
    for (let x = 0; x < 256; x += 8) {
      c.fillStyle = 'rgba(255,255,255,.61)'
      c.fillRect(x, 0, 2, 256)
      c.fillStyle = 'rgba(9,9,9,.55)'
      c.fillRect(x + 3, 0, 2, 256)
    }
    for (let y = 0; y < 256; y += 16) {
      c.fillStyle = 'rgba(9,9,9,.38)'
      c.fillRect(0, y, 256, 2)
      c.fillStyle = 'rgba(255,255,255,.31)'
      c.fillRect(0, y + 2, 256, 2)
    }
  })
  m.map = optic
  m.emissiveMap = optic
  return m
}

function lightClusters(root: T.Group, f: Finish) {
  const ruby = mat(0x8b0907, 0.27, 0.28)
  ruby.emissive.setHex(0x990702)
  const red = ribbedLens('Stop lamps', 0xfa1b11, 0xff0b02)
  const amber = ribbedLens('Amber indicators', 0xff9411, 0xff8300)
  amber.emissiveIntensity = 0.275
  const white = ribbedLens('Reverse lamps', 0xfff9ea, 0xf9efce)
  white.emissiveIntensity = 0.14
  const redCap = ribbedLens('Red reflector', 0xe41a0a, 0xf40502)
  redCap.emissiveIntensity = 0.35
  const glow = new T.SpriteMaterial({
    color: 0xff1807,
    map: haloTexture(),
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  })
  const halos: T.Sprite[] = []
  const bezel: Section = [
    [0.444, 0.742],
    [0.469, 0.742],
    [0.496, 0.777],
    [0.705, 0.755],
    [0.843, 0.733],
    [0.861, 0.717],
    [0.863, 0.585],
    [0.856, 0.563],
    [0.693, 0.526],
    [0.509, 0.495],
    [0.455, 0.548],
    [0.444, 0.548],
  ]
  for (const s of [-1, 1]) {
    const panel = (name: string, material: T.Material, x: number, scale: number, fillet: number) => {
      const outline: Section = bezel.map(([z, y]) => [
        0.65 + (z - 0.65) * scale,
        0.641 + (y - 0.641) * scale,
      ])
      const geometry = new T.ExtrudeGeometry(profile(outline, s), {
        depth: 0.006,
        steps: 1,
        bevelSegments: 3,
        bevelSize: fillet,
        bevelThickness: fillet,
      })
      add(root, name, geometry.rotateY(PI / 2), material, x)
    }
    panel('Lamp surround', f.seal, 1.956, 1, 0.003)
    panel('Ruby fascia', ruby, 1.96, 0.976, 0.002)
    for (const [i, m] of [white, red, amber].entries()) {
      const z = s * (0.519 + 0.132 * i),
        y = 0.642
      add(root, 'Lens flange', new RoundedBoxGeometry(0.009, 0.095, 0.121, 2, 0.004), m, 1.969, y, z)
      const optic = (u: number, v: number) => {
        const x = 1.974 + 0.006 * (1 - (2 * u - 1) ** 4) * (1 - (2 * v - 1) ** 4)
        return V(x, y + (v - 0.5) * 0.087, z + (0.5 - u) * 0.113)
      }
      patch(root, 'Prismatic lens', m, 14, 9, optic)
      if (i === 0)
        patch(root, 'Reflector strip', redCap, 14, 6, (u, v) =>
          optic(0.049 + u * 0.902, 0.536 + v * 0.403).add(V(0.0011, 0, 0)),
        )
      if (i === 1) {
        const sprite = new T.Sprite(glow)
        sprite.position.set(1.99, y, z)
        root.add(sprite)
        halos.push(sprite)
      }
    }
    for (const [z, y] of [
      [0.493, 0.708],
      [0.542, 0.524],
      [0.794, 0.575],
      [0.809, 0.711],
    ]) {
      const screw = new T.CylinderGeometry(0.0035, 0.0035, 0.002, 8).rotateZ(PI / 2)
      add(root, 'Lens screw', screw, f.dark, 1.969, y, s * z)
    }
  }

  return (brake: boolean, lights: boolean) => {
    ruby.emissiveIntensity = brake ? 0.8 : lights ? 0.24 : 0.04
    red.emissiveIntensity = brake ? 4.8 : lights ? 1.42 : 0.06
    glow.opacity = brake ? 1.38 : lights ? 0.69 : 0
    for (const h of halos) {
      h.visible = brake || lights
      h.scale.setScalar(brake ? 0.47 : 0.252)
    }
  }
}

function badging(root: T.Group, f: Finish) {
  const seam = (name: string, m: T.Material, y: number, w: number, h: number, d: number) => {
    add(
      root,
      name,
      new RoundedBoxGeometry(d, h, w, 2, Math.min(h * 0.47, 0.003)),
      m,
      1.958 + d * 0.5 - 0.001,
      y,
      0,
    )
  }
  seam('Trunk lid seal', f.seal, 0.746, 0.91, 0.007, 0.004)
  seam('Valance seam', f.seal, 0.551, 0.904, 0.006, 0.003)
  seam('Valance lip', f.paint, 0.529, 0.9, 0.036, 0.011)
  for (const s of [-1, 1]) {
    const z = s * 0.447
    add(root, 'Tail seam', new T.BoxGeometry(0.01, 0.205, 0.007), f.seal, 1.958, 0.65, z)
    trace(
      root,
      'Trunk shut line',
      f.seal,
      0.0027,
      [
        V(1.906, 0.766, s * 0.455),
        V(1.942, 0.764, s * 0.455),
        V(1.955, 0.759, s * 0.453),
        V(1.96, 0.747, z),
      ],
      6,
      false,
      8,
    )
  }
  function script(text: string, w: number, h: number, y: number, z: number) {
    const ink = mat(0x090b0d, 0.2, 0.42)
    ink.name = 'Black enamel · ' + text
    ink.map = tex(512, 128, (c) => {
      c.font = 'italic 900 103px Arial, sans-serif'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillStyle = '#ffffff'
      c.strokeStyle = '#ffffff'
      c.lineWidth = 2.5
      c.strokeText(text, 256, 67, 496)
      c.fillText(text, 256, 67, 496)
    })
    ink.alphaTest = 0.39
    add(root, text, new T.PlaneGeometry(w, h).rotateY(PI / 2), ink, 1.961, y, z)
  }
  script('Lamborghini', 0.178, 0.044, 0.689, 0.306)
  script('countach', 0.204, 0.067, 0.631, -0.29)
  const plate = mat(0xffffff, 0.12, 0.38)
  plate.name = 'LP 400'
  plate.map = tex(768, 192, (c) => {
    c.fillStyle = '#0d1014'
    c.fillRect(0, 0, 768, 192)
    c.strokeStyle = '#90918e'
    c.lineWidth = 4
    c.beginPath()
    c.roundRect(9, 9, 750, 174, 11)
    c.stroke()
    c.fillStyle = '#fff8df'
    c.textAlign = 'center'
    c.font = 'bold 150px Arial,sans-serif'
    c.fillText('LP 400', 384, 151, 656)
  })
  for (const s of [-1, 1]) {
    add(root, 'Plate bracket', new T.BoxGeometry(0.032, 0.112, 0.022), f.dark, 1.958, 0.456, s * 0.101)
    add(
      root,
      'Tag bolt',
      new T.CylinderGeometry(0.004, 0.004, 0.004, 8).rotateZ(PI / 2),
      f.chrome,
      1.985,
      0.458,
      s * 0.177,
    )
  }
  add(
    root,
    'Number plate',
    new RoundedBoxGeometry(0.009, 0.104, 0.403, 2, 0.004),
    f.seal,
    1.977,
    0.457,
    0,
  )
  add(root, 'LP 400 script', new T.PlaneGeometry(0.39, 0.0975).rotateY(PI / 2), plate, 1.982, 0.457, 0)
}

function exhaust(root: T.Group, f: Finish) {
  const steel = mat(0x484a50, 0.77, 0.29)
  const black = mat(0x010102, 0.01, 0.975)
  const copper = mat(0x9a481d, 0.44, 0.48)
  const rod = (m: T.Material, r: number, a: XYZ, b: XYZ) => {
    const start = V(...a),
      end = V(...b)
    const shape = new T.CylinderGeometry(r, r, start.distanceTo(end), 12)
    const p = add(root, 'Suspension', shape, m)
    p.position.lerpVectors(start, end, 0.5)
    p.quaternion.setFromUnitVectors(V(0, 1, 0), end.sub(start).normalize())
  }
  add(
    root,
    'Gearbox housing',
    new RoundedBoxGeometry(0.34, 0.283, 0.593, 2, 0.053),
    f.dark,
    1.549,
    0.307,
    0,
  )
  add(root, 'Silencer', new RoundedBoxGeometry(0.304, 0.25, 0.921, 3, 0.056), steel, 1.735, 0.374, 0)
  add(
    root,
    'Muffler support',
    new RoundedBoxGeometry(0.215, 0.103, 0.938, 2, 0.014),
    f.dark,
    1.833,
    0.472,
    0,
  )
  add(root, 'Baffle', new RoundedBoxGeometry(0.225, 0.162, 0.889, 2, 0.03), f.dark, 1.794, 0.403, 0)
  add(
    root,
    'Cooling grille',
    new T.PlaneGeometry(0.399, 0.119).rotateY(PI / 2),
    f.grille,
    1.936,
    0.367,
    0,
  )
  add(
    root,
    'Undershield',
    new RoundedBoxGeometry(0.291, 0.041, 0.745, 2, 0.014),
    f.dark,
    1.755,
    0.246,
    0,
  )
  for (const s of [-1, 1]) {
    rod(f.dark, 0.017, [1.442, 0.202, s * 0.259], [1.265, 0.226, s * 0.666])
    rod(steel, 0.012, [1.519, 0.221, s * 0.297], [1.326, 0.244, s * 0.617])
    rod(f.dark, 0.016, [1.498, 0.219, s * 0.535], [1.331, 0.239, s * 0.633])
    rod(steel, 0.021, [1.498, 0.217, s * 0.535], [1.442, 0.202, s * 0.268])
    rod(copper, 0.023, [1.495, 0.22, s * 0.535], [1.551, 0.524, s * 0.46])
    rod(f.chrome, 0.021, [1.483, 0.214, s * 0.535], [1.512, 0.214, s * 0.535])
    for (const z of [0.271, 0.363]) {
      const start = V(1.825, 0.29, s * z)
      const end = V(2.052, 0.338, s * z)
      const axis = end.clone().sub(start).normalize()
      const dir = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), axis)
      function pipe(
        name: string,
        m: T.Material,
        r: number,
        front: T.Vector3,
        depth: number,
        open: boolean,
      ) {
        const mesh = add(root, name, new T.CylinderGeometry(r, r, depth, 38, 1, open), m)
        mesh.quaternion.copy(dir)
        mesh.position.copy(front).addScaledVector(axis, -depth / 2)
      }
      pipe('Polished exhaust', f.chrome, 0.041, end, start.distanceTo(end), true)
      pipe('Tailpipe bore', black, 0.038, end, 0.129, true)
      pipe('Baffle plug', black, 0.038, end.clone().addScaledVector(axis, -0.11), 0.008, false)
      const lip = add(root, 'Rolled exhaust tip', new T.TorusGeometry(0.0396, 0.0019, 7, 38), f.chrome)
      lip.quaternion.setFromUnitVectors(V(0, 0, 1), axis)
      lip.position.copy(end)
    }
    const guard: Section = [
      [0, 0.469],
      [0.441, 0.469],
      [0.477, 0.414],
      [0.46, 0.312],
      [0.418, 0.294],
      [0.412, 0.337],
      [0.397, 0.362],
      [0.368, 0.371],
      [0.264, 0.371],
      [0.232, 0.356],
      [0.221, 0.335],
      [0.214, 0.285],
      [0, 0.285],
    ]
    const mask = new T.ExtrudeGeometry(profile(guard, s), {
      depth: 0.008,
      steps: 1,
      bevelSize: 0.001,
      bevelThickness: 0.001,
      bevelSegments: 2,
    })
    add(root, 'Exhaust shroud', mask.rotateY(PI / 2), steel, 1.925)
    const flank = (u: number, v: number) => {
      const x = 1.585 + u * 0.32
      const high = 0.45 - 0.112 * (1 - u)
      return V(x, 0.243 + 0.031 * u + v * (high - 0.243 - 0.031 * u), s * (0.451 + 0.058 * v))
    }
    patch(root, 'Lower heat shield', f.dark, 5, 3, flank, s < 0)
    patch(
      root,
      'Rear floor',
      f.dark,
      4,
      4,
      (u, v) => V(1.586 + u * 0.317, 0.185 + u * 0.058, s * v * 0.452),
      s < 0,
    )
    patch(
      root,
      'Pan edge',
      f.dark,
      4,
      1,
      (u, v) => V(1.586 + 0.317 * u, 0.185 + u * 0.058 + v * (0.102 - 0.04 * u), s * 0.452),
      s < 0,
    )
    patch(
      root,
      'Pan return',
      f.dark,
      2,
      1,
      (u, v) => V(1.903 + 0.023 * v, 0.243 + v * 0.043, s * u * 0.452),
      s < 0,
    )
  }
}

export function createTail(body: T.Group, f: Finish): (brake: boolean, lights: boolean) => void {
  const root = new T.Group()
  root.name = 'LP 400 • tail'
  body.add(root)
  rearShell(root, f)
  badging(root, f)
  exhaust(root, f)
  const setLights = lightClusters(root, f)
  setLights(false, true)
  return setLights
}
