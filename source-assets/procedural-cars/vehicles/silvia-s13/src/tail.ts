import * as T from 'three'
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
  type XYZ,
} from './geometry'

const JOIN = 1.879
const shoulder = [
  [0.201, 0.764],
  [0.237, 0.782],
  [0.32, 0.809],
  [0.404, 0.82],
  [0.42, 0.82],
  [0.54, 0.819],
  [0.566, 0.811],
  [0.575, 0.8],
  [0.632, 0.798],
  [0.762, 0.799],
  [0.83, 0.784],
  [0.887, 0.758],
  [0.914, 0.729],
  [0.924, 0.702],
]
// Stations along the fascia, from the turned-under sill to the fold of the boot lid.
const tailLength = [
  [0.201, 2.066],
  [0.222, 2.137],
  [0.264, 2.215],
  [0.312, 2.262],
  [0.362, 2.282],
  [0.404, 2.28],
  [0.423, 2.281],
  [0.52, 2.286],
  [0.541, 2.281],
  [0.554, 2.264],
  [0.56, 2.219],
  [0.569, 2.159],
  [0.575, 2.146],
  [0.582, 2.149],
  [0.615, 2.153],
  [0.701, 2.155],
  [0.771, 2.148],
  [0.829, 2.137],
  [0.879, 2.12],
  [0.903, 2.103],
  [0.917, 2.084],
  [0.924, 2.055],
]
function crown(x: number, z: number) {
  return 0.924 + 0.014 * (1 - (z / 0.702) ** 2) - 0.022 * smooth(JOIN, 2.072, x)
}
// s measures distance from the centreline, around the rolled corner and onto the quarter.
function skin(s: number, h: number, side: number, offset = 0) {
  const theta = clamp((s - 0.64) / 0.2) * PI * 0.5
  const end = clamp((s - 0.84) / 0.16)
  const w = spline(shoulder, h)
  const bumper = 1 - smooth(0.541, 0.581, h)
  const inset = 0.012 + 0.007 * bumper
  const rx = 0.126 - 0.026 * bumper
  const rz = 0.129 - 0.033 * bumper
  const share = clamp(s / 0.64)
  let x = spline(tailLength, h) - 0.023 * share ** 2 - rx * (1 - Math.cos(theta))
  x = mix(x, JOIN, end)
  const z = (w - rz - inset) * share + rz * Math.sin(theta) + inset * (1 - (1 - end) ** 1.53)
  // Recess in the lower bumper for the short, deep JDM number plate.
  const recess = (1 - smooth(0.164, 0.19, s)) * (1 - smooth(0.427, 0.449, h))
  x -= 0.094 * recess
  const turn = 1 - end
  const rise = 0.057 * (1 - smooth(0.201, 0.4, h)) * turn
  // The quarter section at JOIN must retain its exact y coordinate.
  const reference = mix(0.924, crown(JOIN, w), smooth(0.75, 1, s))
  const y = h + rise + smooth(0.768, 0.924, h) * (crown(x, z) - reference)
  return V(x + offset * Math.cos(theta), y, side * (z + offset * Math.sin(theta)))
}
function rounded(parent: T.Group, name: string, m: T.Material, p: XYZ, d: XYZ, r: number) {
  const [dx, dy, dz] = d
  const shape = new T.Shape()
  const w = dz / 2 - r,
    h = dy / 2 - r
  for (let i = 0; i < 4; i++)
    shape.absarc(i === 0 || i === 3 ? w : -w, i < 2 ? h : -h, r, i * PI * 0.5, (i + 1) * PI * 0.5, false)
  const bevel = Math.min(r * 0.29, dx * 0.2)
  const mesh = add(
    parent,
    name,
    new T.ExtrudeGeometry(shape, {
      depth: dx,
      curveSegments: 4,
      bevelSegments: 2,
      bevelThickness: bevel,
      bevelSize: bevel,
    }),
    m,
    ...p,
  )
  mesh.rotation.y = PI / 2
  mesh.position.x -= dx / 2
  return mesh
}
function mapped(map: T.Texture, metal = 0.07, rough = 0.4) {
  const m = mat(0xffffff, metal, rough)
  m.map = map
  return m
}
function prism(color: string, width: number, isRed = false) {
  // Repeated prismatic ridges over independent reflector pockets.
  return tex(1024, 128, (c) => {
    c.fillStyle = color
    c.fillRect(0, 0, 1024, 128)
    for (let i = 0; i < width; i++) {
      const w = 1024 / width
      const path = c.createLinearGradient(i * w, 0, i * w + w, 0)
      path.addColorStop(0, '#05021166')
      path.addColorStop(0.025, '#1102082d')
      path.addColorStop(0.16, '#fff8ee0f')
      path.addColorStop(0.32, '#18020726')
      path.addColorStop(0.72, '#1308180f')
      path.addColorStop(0.92, '#12010a26')
      path.addColorStop(1, '#05051384')
      c.fillStyle = path
      c.fillRect(i * w, 0, w + 1, 128)
      const halo = c.createRadialGradient(i * w + w / 2, 66, 2, i * w + w / 2, 66, 58)
      halo.addColorStop(0, isRed ? '#ff53092f' : '#fff7c712')
      halo.addColorStop(0.55, '#ffdb9715')
      halo.addColorStop(0.7, '#14051308')
      halo.addColorStop(0.76, '#ffeecc11')
      halo.addColorStop(1, '#140a0704')
      c.fillStyle = halo
      c.fillRect(i * w, 0, w, 128)
    }
    for (let i = 0; i <= 1024; i += width === 1 ? 9 : 5) {
      c.fillStyle = '#ffe3cf32'
      c.fillRect(i, 0, 1, 128)
      c.fillStyle = '#09001133'
      c.fillRect(i + 1, 0, 1, 128)
    }
    for (let y = 0; y < 128; y += 6) {
      c.fillStyle = '#ffe5d810'
      c.fillRect(0, y, 1024, 1)
      c.fillStyle = '#1a0c1835'
      c.fillRect(0, y + 1, 1024, 1)
    }
    const grad = c.createLinearGradient(0, 0, 0, 128)
    for (const [x, a] of [
      [0, 0.62],
      [0.15, 0.21],
      [0.44, 0.03],
      [0.88, 0.19],
      [1, 0.6],
    ])
      grad.addColorStop(x, 'rgba(5,2,14,' + a + ')')
    c.fillStyle = grad
    c.fillRect(0, 0, 1024, 128)
  })
}
function makeLamp(body: T.Group, f: Finish) {
  const casing = mat(0x121316, 0.33, 0.205)
  const stop = mapped(prism('#c90711', 6, true), 0.17, 0.216)
  const amber = mapped(prism('#d45102', 4), 0.15, 0.221)
  const reverse = mapped(prism('#b2b4b6', 1), 0.23, 0.235)
  stop.emissive.set(0xff220f)
  stop.emissiveMap = stop.map
  const sprite = new T.SpriteMaterial({
    color: 0xff2410,
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  for (const side of [-1, 1]) {
    function lens(
      name: string,
      m: T.Material,
      a: number,
      b: number,
      y0: number,
      y1: number,
      d: number,
      r: number,
      upper = false,
      lower = false,
    ) {
      patch(
        body,
        name,
        m,
        Math.max(18, Math.ceil((b - a) * 76)),
        15,
        (u, v) => {
          const h = mix(y0, y1, 0.5 - 0.5 * Math.cos(v * PI)),
            inset = Math.max(0, r - Math.min(upper ? 1 : h - y0, lower ? 1 : y1 - h))
          const cut = r - Math.sqrt(Math.max(0, r * r - inset * inset))
          const s = mix(a + cut, b - cut * 1.34, u) + 0.018 * smooth(0.691, 0.787, h) * (1 - u) ** 4
          const k = smooth(0.655, 0.994, s)
          const y = h - k * (0.01 + (0.031 * (h - 0.698)) / 0.16)
          return skin(s, y, side, d + 0.0024 * Math.sin(PI * v))
        },
        side > 0,
      )
    }
    lens('Perimeter seal', f.seal, 0.208, 0.996, 0.613, 0.781, 0.003, 0.034)
    lens('Black ABS bezel', casing, 0.21, 0.989, 0.616, 0.778, 0.0057, 0.032)
    lens('Lens backing', f.seal, 0.22, 0.936, 0.624, 0.772, 0.0084, 0.026)
    lens('Rear stop light', stop, 0.224, 0.932, 0.628, 0.696, 0.0113, 0.021, false, true)
    lens('Reversing lamp', reverse, 0.224, 0.402, 0.701, 0.768, 0.0111, 0.016, true)
    lens('Direction indicator', amber, 0.405, 0.932, 0.701, 0.768, 0.0111, 0.013, true)
    sweep(body, 'Lens separator', casing, 0.0021, (t) => {
      const s = mix(0.221, 0.934, t)
      return skin(s, 0.698 - 0.01 * smooth(0.655, 0.994, s), side, 0.012)
    })
    for (const s of [0.315, 0.538]) {
      const bulb = new T.Sprite(sprite)
      bulb.position.copy(skin(s, 0.663, side, 0.028))
      bulb.scale.set(0.365, 0.205, 1)
      body.add(bulb)
    }
  }
  return (brake: boolean, lit: boolean) => {
    stop.emissiveIntensity = brake ? 3.77 : lit ? 0.57 : 0.051
    sprite.opacity = brake ? 0.92 : lit ? 0.22 : 0
  }
}
function badges(body: T.Group, f: Finish) {
  const wordmark = tex(1024, 128, (c) => {
    c.fillStyle = 'white'
    const forms = [
      'M 229 9 L 205 39 L 75 39 L 197 82 Q 242 116 177 118 L 0 118 L 20 88 L 151 88 L 26 47 Q 0 9 47 9Z',
      'M 240 9 H 273 V118 H240 Z',
      'M 300 9 H335 V87 H454 L479 118 H300 Z',
      'M 406 9 H461 L539 91 L620 9 H671 L562 118 H513 Z',
      'M 673 9 H708 V118 H673 Z',
      'M 718 118 L830 9 H888 L1009 118 H793 L818 87 H926 L860 36 L765 118 Z',
    ]
    for (const p of forms) c.fill(new Path2D(p))
  })
  const nissan = tex(512, 96, (c) => {
    c.textAlign = 'center'
    c.font = 'bold 89px Arial,sans-serif'
    c.fillStyle = 'white'
    c.fillText('NISSAN', 256, 82, 485)
  })
  function lettering(name: string, map: T.Texture, z: number, y: number, w: number, h: number) {
    const material = mapped(map, 0.75, 0.34)
    material.alphaTest = 0.38
    material.color.set(0x90908f)
    patch(body, name, material, 34, 4, (u, v) => {
      const s = z + (0.5 - u) * w
      return skin(Math.abs(s), y + (v - 0.5) * h, Math.sign(s), 0.0022)
    })
  }
  lettering('SILVIA', wordmark, 0, 0.652, 0.291, 0.031)
  lettering('NISSAN', nissan, 0.524, 0.595, 0.109, 0.021)
  const base = skin(0, 0.783, 1, 0.0045)
  rounded(body, 'Chrome shield', f.chrome, base.toArray(), [0.008, 0.04, 0.069], 0.008)
  rounded(body, 'Key escutcheon', f.dark, [base.x + 0.005, base.y, 0], [0.002, 0.032, 0.062], 0.006)
  trace(
    body,
    'Lightning S',
    f.chrome,
    0.00155,
    [
      [0.011, -0.003],
      [0.001, 0.006],
      [-0.001, -0.005],
      [-0.012, 0.005],
    ].map(([y, z]) => V(base.x + 0.007, base.y + y, z)),
    6,
    false,
    10,
  )
}
function plate(body: T.Group, f: Finish) {
  const print = tex(900, 450, (c) => {
    c.fillStyle = '#ebece8'
    c.fillRect(0, 0, 900, 450)
    c.strokeStyle = '#b5bcbb'
    c.lineWidth = 5
    c.strokeRect(8, 8, 884, 434)
    c.fillStyle = '#17362c'
    c.textAlign = 'center'
    c.font = 'bold 105px "Noto Sans CJK JP", sans-serif'
    c.fillText('横浜 53', 450, 130)
    c.font = 'bold 100px "Noto Sans CJK JP", sans-serif'
    c.fillText('せ', 93, 316)
    c.save()
    c.translate(652, 393)
    c.scale(0.76, 1)
    c.font = 'bold 308px Arial,sans-serif'
    c.fillText('13', 0, 0)
    c.restore()
    for (const x of [254, 398]) {
      c.beginPath()
      c.arc(x, 252, 21, 0, 2 * PI)
      c.fill()
    }
  })
  const metal = mapped(print, 0.11, 0.53)
  metal.emissiveMap = print
  metal.emissive.setHex(0xffedcf)
  rounded(body, 'Plate holder', f.dark, [2.203, 0.333, 0], [0.025, 0.174, 0.341], 0.01)
  rounded(body, 'Plate lip', f.chrome, [2.221, 0.333, 0], [0.009, 0.168, 0.334], 0.008)
  patch(body, 'Yokohama 53', metal, 8, 4, (u, v) =>
    V(2.229, 0.333 + 0.163 * (v - 0.5), (0.5 - u) * 0.329),
  )
  for (const z of [-0.105, 0.105]) {
    const cap = add(
      body,
      'Plate bolt',
      new T.CylinderGeometry(0.0065, 0.0065, 0.004, 12),
      f.chrome,
      2.231,
      0.388,
      z,
    )
    cap.rotation.z = PI / 2
    const slot = add(body, 'Bolt slot', new T.BoxGeometry(0.001, 0.0018, 0.007), f.dark, 2.233, 0.388, z)
    slot.rotation.x = 0.25
  }
  return (lit: boolean) => {
    metal.emissiveIntensity = lit ? 0.38 : 0
  }
}
function pipes(body: T.Group, f: Finish) {
  const iron = mat(0x494746, 0.55, 0.48)
  const alloy = mat(0x9c9791, 0.83, 0.33)
  const axis = V(0, 1, 0)
  function tube(m: T.Material, r: number, a: XYZ, b: XYZ, open = false) {
    const direction = V(...b).sub(V(...a))
    const obj = add(body, 'Silencer', new T.CylinderGeometry(r, r, direction.length(), 32, 1, open), m)
    obj.quaternion.setFromUnitVectors(axis, direction.normalize())
    obj.position.copy(V(...a).lerp(V(...b), 0.5))
    return obj
  }
  tube(iron, 0.039, [1.422, 0.175, 0.365], [1.712, 0.187, 0.502])
  const muffler = tube(iron, 0.08, [1.688, 0.187, 0.509], [2.021, 0.187, 0.509])
  muffler.scale.z = 1.24
  for (const x of [1.694, 1.734, 1.936, 2.012]) {
    const band = tube(alloy, 0.082, [x - 0.004, 0.187, 0.509], [x + 0.004, 0.187, 0.509])
    band.scale.z = 1.24
  }
  for (const z of [0.469, 0.549]) {
    tube(iron, 0.033, [2.021, 0.183, z], [2.18, 0.187, z])
    tube(alloy, 0.036, [2.054, 0.183, z], [2.247, 0.192, z], true)
    tube(f.seal, 0.0339, [2.173, 0.187, z], [2.247, 0.192, z], true)
    tube(f.seal, 0.034, [2.182, 0.187, z], [2.184, 0.187, z])
    const rolled = add(
      body,
      'Rolled stainless tip',
      new T.TorusGeometry(0.035, 0.00142, 8, 32),
      f.chrome,
      2.247,
      0.192,
      z,
    )
    rolled.rotation.y = PI / 2
  }
  trace(body, 'Tow eye', iron, 0.006, [
    V(2.065, 0.287, -0.527),
    V(2.134, 0.221, -0.527),
    V(2.145, 0.217, -0.487),
    V(2.065, 0.287, -0.487),
  ])
}
export function createTail(body: T.Group, f: Finish) {
  for (const side of [-1, 1]) {
    for (const [a, b, n, m] of [
      [0.201, 0.401, 14, f.lower],
      [0.401, 0.423, 2, f.dark],
      [0.423, 0.542, 12, f.paint],
      [0.542, 0.577, 14, f.paint],
      [0.577, 0.781, 9, f.paint],
      [0.781, 0.924, 18, f.paint],
    ] as const) {
      patch(body, 'Rear quarter', m, 98, n, (u, v) => skin(u, mix(a, b, v), side), side > 0)
    }
    patch(
      body,
      'Quarter return',
      f.paint,
      2,
      32,
      (u, v) => {
        const h = mix(0.746, 0.9238, v)
        return V(JOIN + 0.008 * (u - 0.5), h, side * (spline(shoulder, h) - 0.0013))
      },
      side < 0,
    )
    patch(
      body,
      'Belt moulding',
      f.dark,
      98,
      6,
      (u, v) => skin(u, 0.401 + 0.022 * v, side, 0.002 + 0.0032 * Math.sin(v * PI) ** 0.45),
      side > 0,
    )
    for (const [y, r, m] of [
      [0.401, 0.0015, f.seal],
      [0.423, 0.0015, f.seal],
      [0.577, 0.0027, f.seal],
    ] as const) {
      sweep(
        body,
        'Rub strip seam',
        m,
        r,
        (t) =>
          skin(t, y === 0.577 ? y - 0.013 * smooth(0.679, 1, t) : y, side, y === 0.577 ? 0.0006 : 0.002),
        97,
      )
    }
    sweep(body, 'Bumper split', f.dark, 0.0018, (t) => skin(1, mix(0.202, 0.564, t), side, 0.0009), 23)
    sweep(
      body,
      'Rear corner reveal',
      f.dark,
      0.0014,
      (t) => skin(1, mix(0.564, 0.638, t), side, 0.0008),
      5,
    )
    patch(
      body,
      'Boot lid',
      f.paint,
      98,
      9,
      (u, v) => {
        const end = skin(u, 0.924, side)
        const x = mix(JOIN, end.x, v),
          z = mix(u * 0.702 * side, end.z, v)
        return V(x, crown(x, z), z)
      },
      side < 0,
    )
    patch(
      body,
      'Undertray',
      f.dark,
      98,
      3,
      (u, v) => {
        const end = skin(u, 0.201, side)
        return V(mix(JOIN, end.x, v), mix(0.201, end.y, v), mix(u * 0.764 * side, end.z, v))
      },
      side > 0,
    )
    // Seams run in the surface, including the short crease between the lamp housings.
    sweep(body, 'Boot crease', f.seal, 0.0031, (t) => skin(0.222 * t, 0.698, side, 0.0013), 16)
    const findShoulder = (y: number) => {
      let a = 0,
        b = 0.84
      for (let i = 0; i < 16; i++) {
        const mid = (a + b) / 2
        if (skin(mid, y, 1).z < 0.607) a = mid
        else b = mid
      }
      return (a + b) / 2
    }
    const edge = skin(findShoulder(0.924), 0.924, side)
    sweep(
      body,
      'Deck edge',
      f.seal,
      0.00185,
      (t) => {
        const x = mix(JOIN, edge.x, t)
        return V(x, crown(x, 0.607) + 0.0003, 0.607 * side)
      },
      16,
    )
    sweep(
      body,
      'Deck return',
      f.seal,
      0.0018,
      (t) => {
        const y = mix(0.779, 0.924, t)
        return skin(findShoulder(y), y, side, 0.0005)
      },
      32,
    )
  }
  // Stepped floor above the exhaust, with the pressed spare wheel well underneath.
  patch(body, 'Rear foundation', f.seal, 38, 12, (u, v) => {
    const t = 2 * u - 1
    return V(
      1.76 + 0.352 * v,
      0.158 + 0.104 * smooth(0.01, 0.97, v) + 0.027 * t ** 4,
      t * (0.688 - 0.057 * v),
    )
  })
  oval(body, 'Pressed floor', f.dark, V(1.855, 0.233, -0.02), 0.225, 0.074, 0.345, 26)
  const mast = V(1.817, 0.926, 0.694)
  oval(body, 'Antenna grommet', f.dark, mast, 0.021, 0.008, 0.017, 20)
  add(
    body,
    'Antenna base',
    new T.CylinderGeometry(0.01, 0.014, 0.011, 18),
    f.chrome,
    1.817,
    0.935,
    0.694,
  )
  oval(body, 'Telescoping antenna', f.dark, V(1.817, 0.943, 0.694), 0.009, 0.007, 0.009, 16)
  badges(body, f)
  pipes(body, f)
  const updateLamp = makeLamp(body, f),
    updatePlate = plate(body, f)
  return (brake: boolean, lit: boolean) => {
    updateLamp(brake, lit)
    updatePlate(lit)
  }
}
// Low, three-point production spoiler. The wing group can be hidden independently.
export function createWing(spoiler: T.Group, f: Finish) {
  const wing = (u: number, v: number) => {
    const a = u * 2 * PI
    const span = 2 * v - 1
    const e = span ** 2
    const fillet = smooth(0.82, 1, Math.abs(span))
    const end = 1 - 0.18 * smooth(0.972, 1, Math.abs(span))
    const q = Math.cos(a) * end
    const x = 2.103 - 0.052 * e - 0.022 * fillet + (0.081 + 0.024 * fillet) * q
    const y =
      1.011 -
      0.017 * e -
      0.006 * fillet +
      0.009 * q +
      0.0115 * Math.sin(a) * end * (1 - 0.34 * q) +
      0.004 * (1 - q * q)
    return V(x, y, 0.609 * span)
  }
  patch(spoiler, 'Airfoil', f.paint, 24, 64, wing)
  for (const side of [-1, 1]) {
    patch(
      spoiler,
      'Tip',
      f.paint,
      30,
      3,
      (u, v) => wing(u, side > 0 ? 1 : 0).lerp(V(2.029, 0.988, 0.609 * side), v),
      side > 0,
    )
    // Swept side pedestals flare continuously into the underside of the wing.
    const profile = [
      [0, 1.866, 2.089, 0.562, 0.043],
      [0.08, 1.87, 2.087, 0.562, 0.044],
      [0.28, 1.888, 2.089, 0.567, 0.038],
      [0.68, 1.929, 2.113, 0.573, 0.032],
      [0.88, 1.94, 2.117, 0.56, 0.044],
      [1, 1.949, 2.116, 0.544, 0.059],
    ]
    const foot = (u: number, v: number) => {
      const c = Math.cos(2 * PI * u),
        s = Math.sin(2 * PI * u)
      const x = mix(
        spline(profile, v, 1),
        spline(profile, v, 2),
        0.5 + 0.5 * Math.sign(c) * Math.abs(c) ** 0.54,
      )
      const z =
        side * (spline(profile, v, 3) + Math.sign(s) * Math.abs(s) ** 0.58 * spline(profile, v, 4))
      const y = mix(crown(x, z) - 0.001, 0.991 + (0.011 * (x - 2.05)) / 0.15, v)
      return V(x, y, z)
    }
    patch(spoiler, 'Pedestal', f.paint, 32, 15, foot, side > 0)
    trace(
      spoiler,
      'Wing pad',
      f.dark,
      0.0025,
      Array.from({ length: 32 }, (_, i) => foot(i / 32, 0.019)),
      6,
      true,
      48,
    )
  }
  const led = mat(0x95121b, 0.14, 0.247)
  led.emissive.setHex(0xff1414)
  rounded(spoiler, 'Third stop lamp base', f.dark, [2.048, 0.915, 0], [0.117, 0.014, 0.172], 0.003)
  rounded(spoiler, 'Stop lamp pedestal', f.paint, [2.053, 0.945, 0], [0.123, 0.059, 0.168], 0.009)
  rounded(spoiler, 'Lamp housing', f.paint, [2.092, 0.977, 0], [0.126, 0.047, 0.218], 0.009)
  rounded(spoiler, 'Lamp gasket', f.dark, [2.158, 0.977, 0], [0.006, 0.04, 0.207], 0.006)
  rounded(spoiler, 'Third stop lamp', led, [2.163, 0.977, 0], [0.006, 0.034, 0.2], 0.004)
  for (let i = -12; i <= 12; i++) {
    add(spoiler, 'Diffuser', new T.BoxGeometry(0.002, 0.03, 0.0016), led, 2.1665, 0.977, i * 0.0077)
  }
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: haloTexture(),
      transparent: true,
      color: 0xff1406,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  glow.position.set(2.172, 0.977, 0)
  glow.scale.set(0.46, 0.16, 1)
  spoiler.add(glow)
  return (brake: boolean) => {
    led.emissiveIntensity = brake ? 3.4 : 0.052
    glow.visible = brake
  }
}
