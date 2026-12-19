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
const JOIN = 1.835
const SHOULDER = [
  [0.192, 0.727],
  [0.227, 0.761],
  [0.336, 0.789],
  [0.398, 0.793],
  [0.453, 0.795],
  [0.516, 0.788],
  [0.522, 0.782],
  [0.55, 0.773],
  [0.66, 0.771],
  [0.752, 0.786],
  [0.851, 0.777],
  [0.91, 0.748],
  [0.932, 0.691],
]
// Longitudinal sections through the bumper tuck, garnish, lamps and hatch panel.
const PROFILE = [
  [0.192, 1.996],
  [0.215, 2.036],
  [0.237, 2.039],
  [0.246, 2.056],
  [0.255, 2.11],
  [0.272, 2.14],
  [0.29, 2.159],
  [0.331, 2.171],
  [0.39, 2.175],
  [0.398, 2.174],
  [0.411, 2.168],
  [0.438, 2.159],
  [0.449, 2.146],
  [0.453, 2.119],
  [0.456, 2.095],
  [0.462, 2.092],
  [0.482, 2.098],
  [0.503, 2.1],
  [0.516, 2.098],
  [0.543, 2.097],
  [0.553, 2.092],
  [0.564, 2.088],
  [0.59, 2.087],
  [0.717, 2.066],
  [0.78, 2.052],
  [0.787, 2.053],
  [0.904, 2.016],
  [0.919, 2.008],
  [0.929, 1.996],
  [0.932, 1.985],
]
function crown(x: number, z: number) {
  return 0.932 + 0.012 * (1 - (z / 0.691) ** 2) - 0.184 * (x - JOIN)
}
// s travels along the centre of each lamp, round the corner, onto the quarter.
function skin(s: number, h: number, side: number, d = 0) {
  const end = clamp((s - 0.8) / 0.2),
    q = clamp(s / 0.667),
    theta = PI * 0.5 * clamp((s - 0.667) / 0.133)
  const under = 1 - smooth(0.4, 0.62, h)
  const rz = 0.067 + 0.017 * under,
    rx = 0.071 + 0.01 * under
  const inset = 0.018 - 0.007 * under
  const z =
    (spline(SHOULDER, h) - rz - inset) * q + rz * Math.sin(theta) + inset * (1 - (1 - end) ** 1.65)
  const notch = (1 - smooth(0.249, 0.279, s)) * smooth(0.462, 0.504, h) * (1 - smooth(0.709, 0.735, h))
  const x =
    mix(spline(PROFILE, h) - 0.015 * q * q - rx * (1 - Math.cos(theta)), JOIN, end) - 0.062 * notch
  const rise =
    (0.013 + 0.083 * (1 - smooth(0.192, 0.398, h))) *
    (1 - smooth(0.455, 0.633, h)) *
    (1 - smooth(0.792, 1, s))
  const y = h + rise + smooth(0.787, 0.932, h) * (crown(x, z) - 0.932)
  return V(x + d * Math.cos(theta), y, side * (z + d * Math.sin(theta)))
}
function bodywork(body: T.Group, f: Finish) {
  for (const side of [-1, 1]) {
    for (const [a, b, n, m] of [
      [0.192, 0.29, 12, f.lower],
      [0.29, 0.398, 8, f.lower],
      [0.398, 0.453, 10, f.paint],
      [0.453, 0.516, 11, f.dark],
      [0.516, 0.564, 8, f.paint],
      [0.564, 0.78, 14, f.paint],
      [0.78, 0.932, 23, f.paint],
    ] as const)
      patch(body, 'Rear quarter', m, 112, n, (u, v) => skin(u, mix(a, b, v), side), side > 0)
    patch(
      body,
      'Black garnish',
      f.dark,
      100,
      17,
      (u, v) => skin(u * (0.878 - 0.045 * v), mix(0.51, 0.78, v), side, 0.0037),
      side > 0,
    )
    patch(
      body,
      'Rear plate recess',
      f.dark,
      48,
      22,
      (u, v) => skin(0.279 * u, mix(0.467, 0.737, v), side, 0.0042),
      side > 0,
    )
    // Back the joint where the two lofts sample the shoulder at different heights.
    patch(
      body,
      'Quarter return',
      f.paint,
      2,
      52,
      (u, v) => {
        const h = mix(0.516, 0.931, v)
        return V(JOIN + 0.008 * (u - 0.5), h, side * (spline(SHOULDER, h) - 0.0018))
      },
      side < 0,
    )
    patch(
      body,
      'Hatch deck',
      f.paint,
      112,
      8,
      (u, v) => {
        const p = skin(u, 0.932, side),
          x = mix(JOIN, p.x, v),
          z = mix(side * u * 0.691, p.z, v)
        return V(x, crown(x, z), z)
      },
      side < 0,
    )
    patch(
      body,
      'Bumper return',
      f.dark,
      112,
      4,
      (u, v) => V(JOIN, 0.192, 0.727 * u * side).lerp(skin(u, 0.192, side), v),
      side > 0,
    )
    for (const [s, h, r, m] of [
      [1, 0.398, 0.0019, f.seal],
      [1, 0.455, 0.0021, f.seal],
      [1, 0.516, 0.0016, f.dark],
      [0.835, 0.783, 0.0027, f.seal],
    ] as const)
      sweep(body, 'Rear moulding', m, r, (t) => skin(s * t, h, side, 0.001), 80)
    sweep(body, 'Bumper split', f.dark, 0.0017, (t) => skin(1, mix(0.194, 0.517, t), side, 0.001), 22)
    const edge = (h: number) => {
      let a = 0,
        b = 0.8
      for (let i = 0; i < 18; i++) {
        const q = (a + b) / 2
        if (skin(q, h, 1).z < 0.664) a = q
        else b = q
      }
      return skin(a, h, side, 0.0006)
    }
    sweep(body, 'Hatch seam', f.dark, 0.0018, (t) => edge(mix(0.784, 0.932, t)), 24)
    const top = edge(0.932)
    sweep(
      body,
      'Hatch seam',
      f.dark,
      0.0018,
      (t) => {
        const x = mix(JOIN, top.x, t)
        return V(x, crown(x, 0.664) + 0.0004, side * 0.664)
      },
      15,
    )
  }
  oval(body, 'Spare wheel tub', f.dark, V(1.833, 0.213, -0.054), 0.254, 0.066, 0.375, 26)
}
function lamps(body: T.Group, f: Finish) {
  const bezel = mat(0x15151a, 0.24, 0.19)
  const stop = mapped(prism('#c70c19', 3, true), 0.17, 0.216)
  const tail = mapped(prism('#b30b12', 1, true), 0.14, 0.25)
  const amber = mapped(prism('#e65b05', 2), 0.15, 0.26)
  const reverse = mapped(prism('#a0a3ad', 1), 0.23, 0.24)
  for (const lamp of [stop, tail]) {
    lamp.emissive.set(0xff2712)
    lamp.emissiveMap = lamp.map
  }
  const sprite = new T.SpriteMaterial({
    color: 0xff2410,
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  for (const side of [-1, 1]) {
    // The smoked top rail spans both corners. The inner end slopes toward the plate at the top.
    function lens(
      label: string,
      m: T.Material,
      a: number,
      b: number,
      y0: number,
      y1: number,
      d: number,
      r = 0.004,
    ) {
      const onCentre = a === 0
      patch(
        body,
        label,
        m,
        Math.max(12, Math.ceil((b - a) * 110)),
        12,
        (u, v) => {
          const y = mix(y0, y1, 0.5 - 0.5 * Math.cos(PI * v))
          const h = Math.max(0, r - Math.min(y - y0, y1 - y))
          const cut = r - Math.sqrt(Math.max(0, r * r - h * h))
          const q = mix(a + (onCentre ? 0 : cut), b - cut, u)
          const s =
            q +
            0.017 * (1 - smooth(0.3, 0.55, q)) * (1 - clamp((y - 0.59) / 0.146)) * smooth(0.18, 0.28, q)
          return skin(s, y, side, d + 0.002 * Math.sin(PI * v))
        },
        side > 0,
      )
    }
    lens('Lamp seals', f.seal, 0.279, 0.867, 0.561, 0.782, 0.0061, 0.017)
    lens('Black lamp housings', bezel, 0.282, 0.861, 0.568, 0.779, 0.008, 0.013)
    lens('Smoked garnish', bezel, 0, 0.848, 0.731, 0.777, 0.0112)
    lens('Ruby stop lamp', stop, 0.293, 0.637, 0.687, 0.726, 0.014)
    lens('Ruby tail lamp', tail, 0.294, 0.411, 0.583, 0.684, 0.014)
    lens('Reverse', reverse, 0.414, 0.49, 0.583, 0.684, 0.014)
    lens('Ruby tail lamp', tail, 0.493, 0.637, 0.583, 0.684, 0.014)
    lens('Amber wraparound', amber, 0.642, 0.852, 0.583, 0.726, 0.014, 0.006)
    sweep(body, 'Lens divider', f.dark, 0.0014, (t) => skin(mix(0.307, 0.85, t), 0.685, side, 0.017), 48)
    sweep(body, 'Lamp seal', f.dark, 0.002, (t) => skin(mix(0.295, 0.856, t), 0.731, side, 0.014), 48)
    for (const s of [0.356, 0.567]) {
      const bulb = new T.Sprite(sprite)
      bulb.position.copy(skin(s, 0.645, side, 0.032))
      bulb.scale.set(0.282, 0.216, 1)
      body.add(bulb)
    }
  }
  return (brake: boolean, lit: boolean) => {
    stop.emissiveIntensity = brake ? 4.2 : lit ? 0.86 : 0.054
    tail.emissiveIntensity = brake ? 3.16 : lit ? 0.62 : 0.042
    sprite.opacity = brake ? 0.89 : lit ? 0.27 : 0
  }
}
function badges(body: T.Group, f: Finish) {
  // Project the emblems onto the double curvature of the hatch.
  const lettering = (
    name: string,
    z: number,
    h: number,
    width: number,
    height: number,
    offset: number,
    draw: (c: CanvasRenderingContext2D) => void,
  ) => {
    const m = mapped(tex(1024, 160, draw), 0.32, 0.35)
    m.alphaTest = 0.37
    m.name = name
    patch(body, name, m, 32, 4, (u, v) => {
      const q = z + (0.5 - u) * width
      return skin(Math.abs(q), h + (v - 0.5) * height, Math.sign(q), offset)
    })
  }
  lettering('APEX Twin Cam 16', 0.456, 0.822, 0.301, 0.036, 0.0027, (c) => {
    c.fillStyle = '#0b0b12'
    c.strokeStyle = '#0b0b12'
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.lineWidth = 19
    c.stroke(
      new Path2D(
        'M10 134L68 20L126 134 M40 91H96 M151 134V21H222Q278 21 267 64Q263 81 232 81H151 M407 21H315Q290 21 290 50V109Q290 133 319 133H410 M300 77H394 M430 20L548 134M548 20L430 134',
      ),
    )
    c.font = '900 89px Arial,sans-serif'
    c.fillText('TWIN CAM 16', 571, 141, 446)
  })
  lettering('TRUENO', -0.51, 0.831, 0.207, 0.046, 0.0032, (c) => {
    c.fillStyle = '#eef0ef'
    c.textAlign = 'center'
    c.strokeStyle = '#07070a'
    c.lineJoin = 'round'
    c.lineWidth = 29
    c.font = '1000 162px "Arial Black", sans-serif'
    c.translate(512, 135)
    c.scale(1.36, 1)
    c.strokeText('TRUENO', 0, 0, 720)
    c.fillText('TRUENO', 0, 0, 720)
  })
  lettering('SPRINTER', -0.487, 0.754, 0.208, 0.022, 0.016, (c) => {
    c.fillStyle = '#a33d40'
    c.textAlign = 'center'
    c.font = 'bold 161px Arial,sans-serif'
    c.translate(512, 136)
    c.scale(1.2, 1)
    c.fillText('S P R I N T E R', 0, 0, 845)
  })
  lettering('TOYOTA', 0, 0.754, 0.144, 0.029, 0.017, (c) => {
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.font = '900 166px Arial,sans-serif'
    c.translate(512, 137)
    c.scale(1.39, 1)
    c.fillText('TOYOTA', 0, 0, 716)
  })
  const lock = skin(0, 0.879, 1, 0.004)
  const makeLock = (name: string, m: T.Material, x: number, r: number) => {
    const ring = add(body, name, new T.CylinderGeometry(r, r, 0.007, 24), m, lock.x + x, lock.y, 0)
    ring.rotation.z = -PI / 2 + 0.297
  }
  makeLock('Lock seal', f.dark, 0, 0.017)
  makeLock('Hatch lock', f.chrome, 0.003, 0.014)
  makeLock('Lock barrel', mat(0x81858b, 0.72, 0.3), 0.006, 0.01)
  add(
    body,
    'Key slot',
    new T.BoxGeometry(0.002, 0.011, 0.0025),
    f.dark,
    lock.x + 0.01,
    lock.y,
    0,
  ).rotation.z = 0.297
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
    c.fillText('群馬 53', 450, 130)
    c.font = 'bold 100px "Noto Sans CJK JP", sans-serif'
    c.fillText('せ', 93, 316)
    c.save()
    c.translate(652, 393)
    c.scale(0.76, 1)
    c.font = 'bold 308px Arial,sans-serif'
    c.fillText('86', 0, 0)
    c.restore()
    for (const x of [254, 398]) {
      c.beginPath()
      c.arc(x, 252, 21, 0, 2 * PI)
      c.fill()
    }
  })
  rounded(body, 'Inset plate frame', f.dark, [2.025, 0.631, 0], [0.031, 0.196, 0.503], 0.012)
  for (const s of [-1, 1]) {
    rounded(body, 'Licence light', f.lower, [2.064, 0.641, 0.22 * s], [0.048, 0.079, 0.046], 0.011)
    rounded(
      body,
      'Licence lens',
      mat(0xd8d8bd, 0.1, 0.33),
      [2.073, 0.641, 0.196 * s],
      [0.017, 0.045, 0.005],
      0.002,
    )
  }
  const metal = mapped(print, 0.11, 0.53)
  metal.emissiveMap = print
  metal.emissive.setHex(0xffedcf)
  rounded(body, 'Plate holder', f.dark, [2.042, 0.635, 0], [0.025, 0.174, 0.341], 0.01)
  rounded(body, 'Plate lip', f.chrome, [2.06, 0.635, 0], [0.009, 0.168, 0.334], 0.008)
  patch(body, 'Gunma 53', metal, 8, 4, (u, v) => V(2.068, 0.635 + 0.163 * (v - 0.5), (0.5 - u) * 0.329))
  for (const z of [-0.105, 0.105]) {
    const cap = add(
      body,
      'Plate bolt',
      new T.CylinderGeometry(0.0065, 0.0065, 0.004, 12),
      f.chrome,
      2.07,
      0.69,
      z,
    )
    cap.rotation.z = PI / 2
    const slot = add(body, 'Bolt slot', new T.BoxGeometry(0.001, 0.0018, 0.007), f.dark, 2.072, 0.69, z)
    slot.rotation.x = 0.25
  }
  return (lit: boolean) => {
    metal.emissiveIntensity = lit ? 0.38 : 0
  }
}
function pipes(body: T.Group, f: Finish) {
  const iron = mat(0x454446, 0.65, 0.44),
    alloy = mat(0xbab7b7, 0.89, 0.28)
  function tube(m: T.Material, r: number, a: XYZ, b: XYZ, open = false) {
    const direction = V(...b).sub(V(...a))
    const obj = add(body, 'Exhaust', new T.CylinderGeometry(r, r, direction.length(), 32, 1, open), m)
    obj.quaternion.setFromUnitVectors(V(0, 1, 0), direction.normalize())
    obj.position.copy(V(...a).lerp(V(...b), 0.5))
    return obj
  }
  tube(iron, 0.034, [1.422, 0.176, 0.308], [1.712, 0.183, 0.449])
  const can = tube(iron, 0.071, [1.68, 0.181, 0.449], [2.015, 0.181, 0.449])
  can.scale.z = 1.48
  for (const x of [1.687, 1.746, 1.943, 2.013]) {
    const band = tube(alloy, 0.073, [x - 0.004, 0.181, 0.449], [x + 0.004, 0.181, 0.449])
    band.scale.z = 1.48
  }
  tube(iron, 0.033, [2.015, 0.186, 0.449], [2.103, 0.191, 0.449])
  tube(alloy, 0.04, [2.024, 0.186, 0.449], [2.17, 0.192, 0.449], true)
  tube(f.seal, 0.038, [2.094, 0.189, 0.449], [2.17, 0.192, 0.449], true)
  tube(f.seal, 0.038, [2.095, 0.189, 0.449], [2.106, 0.189, 0.449])
  const rolled = add(
    body,
    'Rolled stainless tip',
    new T.TorusGeometry(0.039, 0.0016, 8, 40),
    f.chrome,
    2.17,
    0.192,
    0.449,
  )
  rolled.rotation.y = PI / 2
  for (const s of [-1, 1])
    trace(body, 'Tie-down eye', iron, 0.006, [
      V(1.997, 0.317, 0.52 * s),
      V(2.079, 0.237, 0.52 * s),
      V(2.079, 0.231, 0.555 * s),
      V(1.997, 0.317, 0.555 * s),
    ])
}
export function createTail(body: T.Group, f: Finish) {
  bodywork(body, f)
  badges(body, f)
  pipes(body, f)
  const updateLamps = lamps(body, f),
    updatePlate = plate(body, f)
  return (brake: boolean, lit: boolean) => {
    updateLamps(brake, lit)
    updatePlate(lit)
  }
}
// The optional black ducktail follows the rear hatch and rolls down at each end.
export function createWing(spoiler: T.Group, f: Finish) {
  const lip = [
    [0, 1.858, -0.005],
    [0.05, 1.86, 0.004],
    [0.18, 1.915, 0.023],
    [0.37, 2.015, 0.082],
    [0.455, 2.053, 0.103],
    [0.5, 2.064, 0.103],
    [0.57, 2.065, 0.09],
    [0.68, 2.039, 0.046],
    [0.78, 2.01, 0.004],
    [0.82, 1.985, -0.008],
    [1, 1.858, -0.005],
  ]
  const point = (u: number, z: number) => {
    const end = smooth(0.5, 0.663, Math.abs(z))
    const x = 1.852 + (spline(lip, u, 1) - 1.852) * (1 - 0.22 * end)
    const y = crown(x, z) + spline(lip, u, 2) * (1 - 0.44 * end)
    return V(x, y, z)
  }
  patch(spoiler, 'Trueno hatch lip', f.lower, 40, 56, (u, v) => point(u, 0.663 * (v * 2 - 1)))
  for (const s of [-1, 1]) {
    patch(
      spoiler,
      'End of spoiler',
      f.lower,
      40,
      3,
      (u, v) => point(u, s * 0.663).lerp(point(0.35, s * 0.663).lerp(point(0.78, s * 0.663), 0.5), v),
      s < 0,
    )
  }
  sweep(spoiler, 'Spoiler seat', f.seal, 0.0023, (t) => point(0.036, 0.663 * (2 * t - 1)), 54)
  // Early cars have no additional high-mounted stop light in the spoiler.
  return (_brake: boolean) => {}
}
