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
type OpticKind = 'red' | 'amber' | 'clear'
function prism(kind: OpticKind, cells: number) {
  // Two bands on the same wraparound lens. The upper portion scatters light
  // from the sky while the lower drum reflectors concentrate each bulb.
  const w = 192 * cells,
    h = 256
  return tex(w, h, (c) => {
    const base = c.createLinearGradient(0, 0, 0, h)
    const palette = {
      red: ['#460510', '#ba0021', '#b5001a', '#a00312', '#850010', '#ad0110', '#530009'],
      amber: ['#9c4502', '#ff9c08', '#fa8702', '#f67904', '#c65604', '#f07701', '#9e3c03'],
      clear: ['#59565e', '#d7d6cf', '#bcbec9', '#9fa5ab', '#808997', '#bfc3c5', '#53555e'],
    }
    const stops = [0, 0.091, 0.23, 0.424, 0.433, 0.862, 1]
    stops.forEach((pos, i) => base.addColorStop(pos, palette[kind][i]))
    c.fillStyle = base
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < cells; i++) {
      const x = 192 * i
      const bevel = c.createLinearGradient(x, 0, x + 192, 0)
      bevel.addColorStop(0, '#11010880')
      bevel.addColorStop(0.044, '#ffe8d556')
      bevel.addColorStop(0.11, '#0700090a')
      bevel.addColorStop(0.6, '#0009171f')
      bevel.addColorStop(0.96, '#ffd4d210')
      bevel.addColorStop(1, '#10061288')
      c.fillStyle = bevel
      c.fillRect(x, 0, 192, h)
      const halo = c.createRadialGradient(x + 96, 172, 2, x + 96, 172, 96)
      halo.addColorStop(0, kind === 'red' ? '#ff753957' : '#fffaca4e')
      halo.addColorStop(0.63, kind === 'red' ? '#ff570824' : '#ffff9f2b')
      halo.addColorStop(0.7, '#ffffde15')
      halo.addColorStop(0.77, '#340b1605')
      halo.addColorStop(0.84, '#ffdfcd11')
      halo.addColorStop(1, '#2a060c05')
      c.fillStyle = halo
      c.fillRect(x, 0, 192, h)
    }
    for (let y = 4; y < h; y += kind === 'clear' ? 4 : 6) {
      c.fillStyle = '#0606113d'
      c.fillRect(0, y, w, 1)
      c.fillStyle = '#fff7d92c'
      c.fillRect(0, y + 1, w, 1)
      for (let x = 0; x < w; x += 7) {
        c.fillStyle = '#fff4bf47'
        c.fillRect(x, y + 1, 2, 2)
        c.fillStyle = '#1306174d'
        c.fillRect(x + 2, y + 2, 1, 3)
      }
    }
    for (const [pos, color] of [
      [12, '#fff4dc57'],
      [h - 13, '#12091650'],
      [h - 11, '#ffeacc32'],
    ] as const) {
      c.fillStyle = color
      c.fillRect(0, pos, w, 3)
    }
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
  // The top of the bumper wraps upward into the side moulding. Match
  // the side profile at .516 m but keep the ledge beneath the plate lower.
  const upturn =
    0.063 * smooth(0.648, 0.859, s) * smooth(0.253, 0.446, h) * (1 - smooth(0.455, 0.665, h))
  const z =
    (spline(SHOULDER, h + upturn) - rz - inset) * q +
    rz * Math.sin(theta) +
    inset * (1 - (1 - end) ** 1.65)
  const notch = (1 - smooth(0.249, 0.279, s)) * smooth(0.462, 0.504, h) * (1 - smooth(0.709, 0.735, h))
  const x =
    mix(spline(PROFILE, h) - 0.015 * q * q - rx * (1 - Math.cos(theta)), JOIN, end) - 0.062 * notch
  const rise =
    (0.013 + 0.083 * (1 - smooth(0.192, 0.398, h))) *
    (1 - smooth(0.455, 0.633, h)) *
    (1 - smooth(0.792, 1, s))
  const y = h + rise + upturn + smooth(0.787, 0.932, h) * (crown(x, z) - 0.932)
  return V(x + d * Math.cos(theta), y, side * (z + d * Math.sin(theta)))
}
function bodywork(body: T.Group, f: Finish) {
  for (const side of [-1, 1]) {
    for (const [a, b, n, m] of [
      [0.192, 0.29, 10, f.dark],
      [0.29, 0.398, 7, f.dark],
      [0.398, 0.453, 8, f.dark],
      [0.453, 0.516, 11, f.paint],
      [0.516, 0.564, 5, f.paint],
      [0.564, 0.78, 14, f.paint],
      [0.78, 0.932, 23, f.paint],
    ] as const)
      patch(body, 'Rear quarter', m, 112, n, (u, v) => skin(u, mix(a, b, v), side), side > 0)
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
      [1, 0.392, 0.0042, f.seal],
      [1, 0.454, 0.0036, f.seal],
      [0.824, 0.782, 0.0029, f.seal],
    ] as const)
      sweep(body, 'Rear moulding', m, r, (t) => skin(s * t, h, side, 0.001), 80)
    sweep(body, 'Bumper split', f.dark, 0.0017, (t) => skin(1, mix(0.194, 0.456, t), side, 0.001), 22)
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
    sweep(body, 'Hatch seam', f.dark, 0.0018, (t) => edge(mix(0.781, 0.932, t)), 24)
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
  const bezel = mat(0x15151a, 0.24, 0.23)
  const stop = mapped(prism('red', 2), 0.08, 0.221)
  const tail = mapped(prism('red', 1), 0.08, 0.23)
  const amber = mapped(prism('amber', 2), 0.12, 0.242)
  const reverse = mapped(prism('clear', 1), 0.22, 0.25)
  amber.emissiveMap = amber.map
  amber.emissive.setHex(0xff9a48)
  amber.emissiveIntensity = 0.305
  reverse.emissiveMap = reverse.map
  reverse.emissive.setHex(0xf7f2ea)
  reverse.emissiveIntensity = 0.22
  const edge = mat(0x710315, 0.09, 0.28)
  const rail = mat(0xe1e0cf, 0.59, 0.28)
  bezel.name = 'Zenki rear housings'
  rail.name = 'Garnish brightwork'
  stop.name = 'Levin stop lamps'
  tail.name = 'Levin tail lamps'
  amber.name = 'Amber wraparound'
  reverse.name = 'Vertical reverse lights'
  for (const lamp of [stop, tail]) {
    lamp.emissive.set(0xff2b14)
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
    // The inner edge is raked towards the plate at the top. Keep the lens
    // texture uniform over its height, with a subtle step at the prism break.
    function lens(
      label: string,
      m: T.Material,
      a: number,
      b: number,
      y0: number,
      y1: number,
      d: number,
      r = 0.004,
      optical = false,
    ) {
      const onCentre = a === 0
      patch(
        body,
        label,
        m,
        Math.max(12, Math.ceil((b - a) * 172)),
        optical ? 22 : 12,
        (u, v) => {
          const y = mix(y0, y1, optical ? v : 0.5 - 0.5 * Math.cos(PI * v))
          const h = Math.max(0, r - Math.min(y - y0, y1 - y))
          const cut = r - Math.sqrt(Math.max(0, r * r - h * h))
          const q = mix(a + (onCentre ? 0 : cut), b - cut, u)
          const s =
            q +
            0.017 * (1 - smooth(0.3, 0.57, q)) * (1 - clamp((y - 0.59) / 0.146)) * smooth(0.18, 0.28, q)
          const bulge = optical
            ? 0.01 * Math.min(1, v / 0.57, (1 - v) / 0.43) -
              0.003 * (1 - smooth(0, 0.04, Math.min(u, 1 - u)))
            : 0.002 * Math.sin(PI * v)
          return skin(s, y, side, d + bulge)
        },
        side > 0,
      )
    }
    lens('Lamp seals', f.seal, 0.279, 0.826, 0.567, 0.782, 0.0061, 0.011)
    lens('Black lamp housings', bezel, 0.282, 0.82, 0.574, 0.779, 0.008, 0.013)
    lens('Hatch seal', f.seal, 0, 0.295, 0.731, 0.784, 0.006, 0.001)
    lens('Smoked garnish', bezel, 0, 0.814, 0.735, 0.782, 0.0112)
    lens('Lens perimeter', edge, 0.29, 0.634, 0.593, 0.731, 0.012)
    lens('Upper trim', rail, 0, 0.808, 0.74, 0.744, 0.015, 0.001)
    lens('Inner red lens', tail, 0.293, 0.405, 0.598, 0.728, 0.015, 0.003, true)
    lens('Reverse', reverse, 0.408, 0.474, 0.598, 0.728, 0.015, 0.003, true)
    lens('Outer red lens', stop, 0.477, 0.627, 0.598, 0.728, 0.015, 0.003, true)
    lens('Amber wraparound', amber, 0.631, 0.81, 0.598, 0.728, 0.015, 0.005, true)
    sweep(body, 'Lamp seal', f.dark, 0.002, (t) => skin(mix(0.295, 0.811, t), 0.732, side, 0.014), 48)
    sweep(body, 'Lens joint', f.seal, 0.0022, (t) => skin(0.286, mix(0.735, 0.777, t), side, 0.015), 8)
    for (const s of [0.356, 0.552]) {
      const bulb = new T.Sprite(sprite)
      bulb.position.copy(skin(s, 0.661, side, 0.036))
      bulb.scale.set(0.267, 0.202, 1)
      body.add(bulb)
    }
  }
  return (brake: boolean, lit: boolean) => {
    stop.emissiveIntensity = brake ? 4.2 : lit ? 0.86 : 0.21
    tail.emissiveIntensity = brake ? 3.16 : lit ? 0.62 : 0.19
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
  lettering('SR', 0.503, 0.831, 0.123, 0.037, 0.0032, (c) => {
    // Wide, thin geometric lettering as applied to the early SR hatch panel.
    c.lineJoin = 'round'
    c.lineCap = 'square'
    const mark = new Path2D(
      'M467 31L434 18H108Q38 18 38 47Q38 77 110 77H396Q469 77 469 108Q469 138 396 138H71L33 130 M560 137V18H906Q976 18 976 48Q976 79 909 79H563 M859 79L984 136',
    )
    c.strokeStyle = '#b7b7ae'
    c.lineWidth = 33
    c.stroke(mark)
    c.strokeStyle = '#0c0b0b'
    c.lineWidth = 25
    c.stroke(mark)
  })
  lettering('COROLLA LEVIN', -0.449, 0.83, 0.304, 0.047, 0.0032, (c) => {
    const white = '#d4d6ce',
      black = '#111013'
    c.textAlign = 'center'
    c.lineJoin = 'miter'
    c.fillStyle = black
    c.strokeStyle = white
    c.font = '900 85px Arial,sans-serif'
    c.lineWidth = 5
    c.save()
    c.translate(193, 75)
    c.scale(1.12, 1)
    c.strokeText('TOYOTA', 0, 0, 306)
    c.fillText('TOYOTA', 0, 0, 306)
    c.scale(1, 0.8)
    c.strokeText('COROLLA', 0, 87, 306)
    c.fillText('COROLLA', 0, 87, 306)
    c.restore()
    // Five angular, interlocking outlines in the period logotype.
    const letters = new Path2D(
      'M407 18 H449 V105 H506 V140 H407 Z M518 18 H623 V49 H559 V63 H611 V92 H559 V109 H623 V140 H518 Z M630 18 H676 L696 88 L717 18 H761 L719 140 H671 Z M772 18 H817 V140 H772 Z M833 18 H874 L930 78 V18 H976 V140 H936 L878 81 V140 H833 Z',
    )
    c.lineWidth = 20
    c.stroke(letters)
    c.fill(letters)
    c.strokeStyle = black
    c.lineWidth = 4
    c.stroke(letters)
  })
  lettering('TOYOTA', 0, 0.762, 0.143, 0.024, 0.018, (c) => {
    c.fillStyle = '#f7f8ee'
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
    c.fillText('群馬 55', 450, 130)
    c.font = 'bold 100px "Noto Sans CJK JP", sans-serif'
    c.fillText('さ', 93, 316)
    c.save()
    c.translate(652, 393)
    c.scale(0.76, 1)
    c.font = 'bold 308px Arial,sans-serif'
    c.fillText('85', 0, 0)
    c.restore()
    for (const x of [254, 398]) {
      c.beginPath()
      c.arc(x, 252, 21, 0, 2 * PI)
      c.fill()
    }
  })
  const boss = mat(0x292b2f, 0.13, 0.39)
  const rubber = mat(0x151619, 0.09, 0.48)
  const glass = mat(0xebe4c4, 0.15, 0.27)
  glass.name = 'Licence glass'
  glass.emissive.setHex(0xffefc9)
  rounded(body, 'Inset plate frame', f.dark, [2.025, 0.631, 0], [0.031, 0.196, 0.359], 0.012)
  for (const s of [-1, 1]) {
    rounded(body, 'Number light base', f.seal, [2.04, 0.63, 0.235 * s], [0.023, 0.101, 0.088], 0.011)
    rounded(body, 'Number light housing', rubber, [2.054, 0.63, 0.235 * s], [0.079, 0.081, 0.068], 0.012)
    rounded(body, 'Number light cap', boss, [2.091, 0.63, 0.235 * s], [0.009, 0.071, 0.057], 0.011)
    rounded(body, 'Licence lens', glass, [2.073, 0.632, 0.199 * s], [0.017, 0.045, 0.005], 0.002)
  }
  const metal = mapped(print, 0.11, 0.53)
  metal.name = 'Gunma 55 • 85'
  metal.emissiveMap = print
  metal.emissive.setHex(0xffedcf)
  rounded(body, 'Plate holder', f.dark, [2.042, 0.635, 0], [0.025, 0.174, 0.341], 0.01)
  rounded(body, 'Plate lip', f.chrome, [2.06, 0.635, 0], [0.009, 0.168, 0.334], 0.008)
  patch(body, 'Gunma 55 • 85', metal, 8, 4, (u, v) =>
    V(2.068, 0.635 + 0.163 * (v - 0.5), (0.5 - u) * 0.329),
  )
  // The rear number plate has a sealing cap over the left bolt.
  const seal = add(
    body,
    'Registration seal',
    new T.CylinderGeometry(0.009, 0.009, 0.006, 24),
    mat(0xa7a7a1, 0.7, 0.3),
    2.071,
    0.69,
    0.105,
  )
  seal.rotation.z = PI / 2
  const cap = add(
    body,
    'Plate bolt',
    new T.CylinderGeometry(0.0065, 0.0065, 0.004, 12),
    f.chrome,
    2.07,
    0.69,
    -0.105,
  )
  cap.rotation.z = PI / 2
  const slot = add(
    body,
    'Bolt slot',
    new T.BoxGeometry(0.001, 0.0018, 0.007),
    f.dark,
    2.072,
    0.69,
    -0.105,
  )
  slot.rotation.x = 0.25
  return (lit: boolean) => {
    glass.emissiveIntensity = lit ? 1.18 : 0
    metal.emissiveIntensity = lit ? 0.38 : 0.064
  }
}
function pipes(body: T.Group, f: Finish) {
  const iron = mat(0x454446, 0.65, 0.44),
    alloy = mat(0xbab7b7, 0.89, 0.28)
  iron.name = 'Muffler'
  alloy.name = 'Single exhaust tip'
  function tube(m: T.Material, r: number, a: XYZ, b: XYZ, open = false) {
    const direction = V(...b).sub(V(...a))
    const obj = add(body, 'Exhaust', new T.CylinderGeometry(r, r, direction.length(), 32, 1, open), m)
    obj.quaternion.setFromUnitVectors(V(0, 1, 0), direction.normalize())
    obj.position.copy(V(...a).lerp(V(...b), 0.5))
    return obj
  }
  tube(iron, 0.023, [1.422, 0.176, 0.308], [1.712, 0.183, 0.449])
  const can = tube(iron, 0.064, [1.68, 0.191, 0.449], [2.015, 0.191, 0.449])
  can.scale.z = 1.48
  for (const x of [1.687, 1.746, 1.943, 2.013]) {
    const band = tube(alloy, 0.066, [x - 0.004, 0.191, 0.449], [x + 0.004, 0.191, 0.449])
    band.scale.z = 1.48
  }
  const cap = tube(alloy, 0.059, [2.016, 0.191, 0.449], [2.019, 0.191, 0.449])
  cap.scale.z = 1.48
  tube(iron, 0.023, [2.015, 0.186, 0.449], [2.103, 0.191, 0.449])
  tube(alloy, 0.027, [2.024, 0.186, 0.449], [2.17, 0.192, 0.449], true)
  tube(f.seal, 0.025, [2.094, 0.189, 0.449], [2.17, 0.192, 0.449], true)
  tube(f.seal, 0.025, [2.095, 0.189, 0.449], [2.106, 0.189, 0.449])
  const rolled = add(
    body,
    'Rolled stainless tip',
    new T.TorusGeometry(0.026, 0.0016, 8, 40),
    f.chrome,
    2.17,
    0.192,
    0.449,
  )
  rolled.rotation.y = PI / 2
  for (const s of [-1, 1])
    trace(body, 'Tie-down eye', iron, 0.006, [
      V(1.997, 0.317, 0.52 * s),
      V(2.079, 0.255, 0.52 * s),
      V(2.079, 0.251, 0.555 * s),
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
  const lipFinish = mat(0x16171a, 0.21, 0.368)
  lipFinish.name = 'Levin hatch lip'
  patch(spoiler, 'Levin hatch lip', lipFinish, 40, 56, (u, v) => point(u, 0.663 * (v * 2 - 1)))
  for (const s of [-1, 1]) {
    patch(
      spoiler,
      'End of spoiler',
      lipFinish,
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
