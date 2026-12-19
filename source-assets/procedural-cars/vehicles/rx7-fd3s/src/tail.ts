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

const JOIN = 1.819
const EDGE = [
  [0.245, 0.701],
  [0.27, 0.759],
  [0.307, 0.801],
  [0.381, 0.83],
  [0.456, 0.84],
  [0.532, 0.844],
  [0.619, 0.841],
  [0.711, 0.834],
  [0.767, 0.823],
  [0.81, 0.802],
  [0.845, 0.769],
  [0.865, 0.732],
  [0.875, 0.677],
]
const SECTION = [
  [0.245, 2.039],
  [0.254, 2.075],
  [0.268, 2.101],
  [0.308, 2.148],
  [0.365, 2.182],
  [0.412, 2.198],
  [0.451, 2.201],
  [0.495, 2.196],
  [0.525, 2.186],
  [0.549, 2.169],
  [0.567, 2.128],
  [0.581, 2.094],
  [0.597, 2.08],
  [0.621, 2.077],
  [0.662, 2.076],
  [0.732, 2.078],
  [0.779, 2.081],
  [0.814, 2.09],
  [0.828, 2.09],
  [0.847, 2.077],
  [0.862, 2.052],
  [0.869, 2.032],
  [0.875, 2.005],
]
function crown(x: number, z: number) {
  return 0.875 + 0.031 * (1 - (z / 0.677) ** 2) - 0.092 * (x - JOIN)
}
function cubic(t: number, a: number, b: number, c: number, d: number) {
  return a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + d * t ** 3
}
// Start at the mirror plane, round the curved tail and meet the rear wing at x=JOIN.
// Horizontal tangents at each end keep the bumper continuous across its high points.
function skin(s: number, h: number, side: number, d = 0) {
  const width = spline(EDGE, h)
  const rear = spline(SECTION, h)
  const corner = clamp((s - 0.486) / 0.514)
  const edge = rear - 0.022
  const x =
    s < 0.486 ? rear - 0.022 * (s / 0.486) ** 2 : cubic(corner, edge, edge - 0.0155, JOIN + 0.166, JOIN)
  const z = s < 0.486 ? s : cubic(corner, 0.486, Math.min(0.657, width - 0.012), width - 0.002, width)
  const angle = 1.48 * corner ** 1.36 + 0.088 * Math.min(1, s / 0.486)
  const lift =
    (0.081 + 0.037 * smooth(0.14, 0.54, s)) *
    (1 - smooth(0.595, 0.822, s)) *
    (1 - smooth(0.245, 0.476, h))
  const rise = smooth(0.709, 0.875, h) * (crown(x, z) - 0.875)
  const y = h + rise + lift
  const plateWidth = 0.19 - 0.005 * smooth(0.438, 0.492, y)
  const pocket =
    Math.max(0, rear - 2.116) *
    (1 - smooth(plateWidth - 0.013, plateWidth + 0.011, s)) *
    (1 - smooth(0.48, 0.505, y))
  return V(x - pocket + Math.cos(angle) * d, y, side * (z + Math.sin(angle) * d))
}
function shell(body: T.Group, f: Finish) {
  for (const side of [-1, 1]) {
    patch(
      body,
      'Rear bumper and tail',
      f.paint,
      156,
      116,
      (u, v) => skin(u, 0.245 + 0.63 * (1 - (1 - v) ** 1.34), side),
      side > 0,
    )
    patch(
      body,
      'Deck crown',
      f.paint,
      96,
      16,
      (u, v) => {
        const p = skin(u, 0.875, side),
          x = mix(JOIN, p.x, v),
          z = mix(side * 0.677 * u, p.z, v)
        return V(x, crown(x, z), z)
      },
      side < 0,
    )
    // Curved underside folds back over the silencer. Transition from the
    // painted outer valance to the heat shield just inside the lower lip.
    patch(
      body,
      'Bumper return',
      f.lower,
      128,
      19,
      (u, v) => {
        const p = skin(u, 0.245, side)
        const z0 = p.z
        const x0 = p.x
        const y0 = p.y
        const z = mix(z0, side * 0.701 * u, v)
        const x = mix(x0, JOIN, v)
        const arc = smooth(0.94, 0.5, u) * Math.sin(v * PI)
        const arch = 0.017 + 0.028 * smooth(0.27, 0.59, Math.abs(z))
        return V(x, mix(y0, 0.245, v) - arc * arch, z)
      },
      side > 0,
    )
    patch(body, 'Quarter lip', f.paint, 2, 66, (u, v) => {
      const h = mix(0.252, 0.875, 1 - (1 - v) ** 1.4)
      return V(JOIN + 0.011 * (u - 0.5), h - 0.001, side * (spline(EDGE, h) - 0.0018))
    })
    sweep(body, 'Bumper joint', f.dark, 0.0018, (t) =>
      skin(0.96 - 0.043 * (1 - t) ** 2, mix(0.247, 0.706, t), side, 0.0008),
    )
    const deckEdge = (h: number) => {
      let a = 0,
        b = 1
      for (let i = 0; i < 18; i++) {
        const k = (a + b) / 2
        if (skin(k, h, 1).z < 0.587) a = k
        else b = k
      }
      return skin(a, h, side, 0.0007)
    }
    const end = deckEdge(0.875)
    sweep(
      body,
      'Hatch shut line',
      f.dark,
      0.002,
      (t) => {
        const x = mix(JOIN, end.x, t)
        return V(x, crown(x, 0.587), 0.587 * side)
      },
      26,
    )
    sweep(body, 'Hatch shut line', f.dark, 0.002, (t) => deckEdge(mix(0.875, 0.853, t)), 20)
  }
  oval(body, 'Spare wheel well', f.dark, V(1.734, 0.249, 0.031), 0.266, 0.047, 0.349, 32)

  oval(body, 'Exhaust heat shield', f.dark, V(1.919, 0.293, -0.49), 0.133, 0.021, 0.158, 23)
}
function opticalSurface(color: string, name: string) {
  const map = tex(384, 384, (c) => {
    c.fillStyle = color
    c.fillRect(0, 0, 384, 384)
    const g = c.createRadialGradient(192, 192, 1, 192, 192, 194)
    g.addColorStop(0, '#ffff8f8d')
    g.addColorStop(0.2, '#ffce650f')
    g.addColorStop(0.56, '#09000025')
    g.addColorStop(0.61, '#ffa37613')
    g.addColorStop(0.78, '#00000629')
    g.addColorStop(0.87, '#fffba326')
    g.addColorStop(0.93, '#22000977')
    g.addColorStop(1, '#000008ca')
    c.fillStyle = g
    c.fillRect(0, 0, 384, 384)
    for (let i = 0; i < 384; i += 9) {
      c.fillStyle = '#0c030542'
      c.fillRect(i, 0, 2, 384)
      c.fillRect(0, i, 384, 2)
      c.fillStyle = '#ffede233'
      c.fillRect(i + 3, 0, 2, 384)
      c.fillRect(0, i + 3, 384, 2)
    }
    for (let i = 0; i < 240; i++) {
      const n = (2 * PI * i) / 240
      c.strokeStyle = i % 2 ? '#ffdab750' : '#17030966'
      c.lineWidth = 1.8
      c.beginPath()
      c.moveTo(192 + 151 * Math.cos(n), 192 + 151 * Math.sin(n))
      c.lineTo(192 + 174 * Math.cos(n), 192 + 174 * Math.sin(n))
      c.stroke()
    }
    for (const r of [56, 93, 111, 138, 147, 182]) {
      c.beginPath()
      c.arc(192, 192, r, 0, PI * 2)
      c.strokeStyle = '#4013176c'
      c.lineWidth = 2.2
      c.stroke()
    }
  })
  const lens = mapped(map, 0.14, 0.231)
  lens.name = name
  return lens
}
function lensPanel(body: T.Group, f: Finish) {
  const casing = mat(0x0a090e, 0.27, 0.189)
  casing.name = 'Smoked garnish'
  const cover = new T.MeshPhysicalMaterial({
    color: 0x19131c,
    roughness: 0.128,
    metalness: 0.065,
    clearcoat: 0.67,
    clearcoatRoughness: 0.153,
    transparent: true,
    opacity: 0.227,
    depthWrite: false,
    side: T.DoubleSide,
  })
  cover.name = 'Smoked lamp cover'
  cover.forceSinglePass = true
  const red = opticalSurface('#bd0e11', 'FD circular tail lamps')
  red.emissiveMap = red.map
  red.emissive.setHex(0xff300d)
  const amber = opticalSurface('#863014', 'Rear indicators')
  const ring = mat(0x371d22, 0.5, 0.27)
  const centre = mat(0x350009, 0.24, 0.233)
  centre.name = 'High mounted stop lamp'
  centre.emissive.setHex(0xff1104)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff0b05,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  for (const side of [-1, 1]) {
    // One uninterrupted smoked strip with a narrow arch over the three emblems.
    const panel = (s: number, v: number, d: number) => {
      const floor = spline(
        [
          [0, 0.802],
          [0.238, 0.798],
          [0.307, 0.789],
          [0.336, 0.78],
          [0.351, 0.764],
          [0.378, 0.7],
          [0.395, 0.681],
          [0.428, 0.673],
          [0.615, 0.665],
          [0.812, 0.659],
          [1, 0.662],
        ],
        s,
      )
      const top = 0.871 - 0.012 * smooth(0.164, 0.544, s) - 0.009 * smooth(0.57, 1, s)
      const k = clamp((s - 0.791) / 0.173)
      const r = Math.sqrt(Math.max(0, 1 - k * k))
      const blend = 0.34 + r * (v - 0.34)
      return skin(s, mix(floor, top, blend), side, d)
    }
    const arc = (u: number) => 0.964 * Math.sin(PI * u * 0.5)
    for (const [title, material, d] of [
      ['Smoked housing', casing, 0.004],
      ['Optical cover', cover, 0.013],
    ] as const) {
      patch(body, title, material, 133, 32, (u, v) => panel(arc(u), v, d), side > 0)
    }
    for (const t of [0, 1]) {
      sweep(body, 'Tail lamp seal', f.seal, 0.0027, (u) => panel(arc(u), t, 0.005), 105)
      patch(
        body,
        'Lens return',
        casing,
        112,
        3,
        (u, v) => panel(arc(u), t, mix(0.001, 0.013, v)),
        t === 1,
      )
    }
    for (const u of [0.354, 0.758])
      sweep(body, 'Lens divider', f.seal, 0.0019, (t) => panel(u, t, 0.013), 26)
    patch(
      body,
      'Centre brake lens',
      centre,
      24,
      6,
      (u, v) => skin(u * 0.15, 0.834 + 0.018 * v, side, 0.009),
      side > 0,
    )
    for (let i = 1; i <= 20; i++)
      sweep(
        body,
        'Stop lamp seam',
        ring,
        0.00049,
        (v) => skin(i * 0.00745, 0.834 + 0.018 * v, side, 0.0105),
        5,
      )
    for (const [i, mid] of [0.457, 0.55, 0.652].entries()) {
      const centerY = 0.743 - 0.005 * i
      const rx = i === 0 ? 0.044 : i === 1 ? 0.0455 : 0.048,
        ry = i === 0 ? 0.042 : 0.041
      const onLens = (x: number, y: number, d: number) => skin(mid + rx * x, centerY + ry * y, side, d)
      const round = (r: number, d: number) => (t: number) =>
        onLens(Math.cos(t * 2 * PI) * r, Math.sin(t * 2 * PI) * r, d)
      sweep(body, 'Reflector barrel', f.seal, 0.004, round(1.054, 0.007), 56)
      sweep(body, 'Lens lip', ring, 0.002, round(0.985, 0.009), 58)
      // A square-to-disc mapping keeps the texture winding finite at the centre.
      patch(
        body,
        'Reflector optic',
        i === 2 ? amber : red,
        29,
        26,
        (u, v) => {
          const a = 2 * u - 1,
            b = 2 * v - 1,
            x = a * Math.sqrt(1 - 0.5 * b * b),
            y = b * Math.sqrt(1 - 0.5 * a * a)
          return onLens(x, y, 0.008 + 0.003 * (1 - x * x - y * y))
        },
        side > 0,
      )
      if (i !== 2) {
        const glow = new T.Sprite(halo)
        glow.position.copy(onLens(0, 0, 0.023))
        glow.scale.set(0.221, 0.221, 1)
        body.add(glow)
      }
    }
  }
  return (brake: boolean, lit: boolean) => {
    red.emissiveIntensity = brake ? 4.65 : lit ? 1.52 : 0.045
    centre.emissiveIntensity = brake ? 2.7 : 0.016
    halo.opacity = brake ? 0.81 : lit ? 0.29 : 0
  }
}

function reflectors(body: T.Group, f: Finish) {
  const ruby = opticalSurface('#cb0e1e', 'Rear reflector')
  const clear = opticalSurface('#a4a5a6', 'Reverse lamps')
  for (const side of [-1, 1]) {
    function lens(m: T.Material, a: number, b: number, height: number, d: number, taper: number) {
      patch(
        body,
        'Bumper lens',
        m,
        42,
        16,
        (u, v) => {
          const t = 2 * v - 1
          const inset = height * (1 - Math.sqrt(Math.max(0, 1 - t * t)))
          const k = mix(a + inset, b - inset * (1 + taper), u)
          const yy = 0.477 + t * height * (1 - taper * smooth(0.33, 1, u))
          return skin(k, yy, side, d + 0.0014 * (1 - t * t))
        },
        side > 0,
      )
    }
    lens(f.seal, 0.397, 0.644, 0.03, 0.002, 0.217)
    lens(ruby, 0.401, 0.64, 0.027, 0.004, 0.26)
    lens(f.dark, 0.407, 0.493, 0.023, 0.006, 0.06)
    lens(clear, 0.411, 0.489, 0.018, 0.008, 0.09)
    oval(body, 'Reflector screw', f.dark, skin(0.618, 0.477, side, 0.006), 0.004, 0.004, 0.004, 10)
  }
}
function badges(body: T.Group, f: Finish) {
  const bright = mat(0xebe7df, 0.63, 0.225)
  bright.name = 'Brightwork'
  // Map paths onto the curvature of the rear fascia, including a small backing shadow.
  function badge(name: string, centre: number, height: number, w: number, h: number, commands: string) {
    const map = tex(768, 192, (c) => {
      c.strokeStyle = '#201917'
      c.lineWidth = 17
      c.lineCap = 'round'
      c.lineJoin = 'round'
      const path = new Path2D(commands)
      c.stroke(path)
      const grad = c.createLinearGradient(0, 19, 0, 175)
      grad.addColorStop(0, '#d9dbe3')
      grad.addColorStop(0.38, '#fdfdfe')
      grad.addColorStop(0.53, '#39384c')
      grad.addColorStop(0.78, '#b0b0c4')
      grad.addColorStop(1, '#fafaff')
      c.fillStyle = grad
      c.fill(path, 'evenodd')
    })
    const m = mapped(map, 0.17, 0.248)
    m.emissiveMap = map
    m.emissive.setHex(0x666a73)
    m.name = name
    m.alphaTest = 0.39
    patch(body, name, m, 23, 7, (u, v) => {
      const z = centre + w * (0.5 - u)
      return skin(Math.abs(z), height + h * (v - 0.5), Math.sign(z), 0.003)
    })
  }
  badge(
    'RX-7',
    0.295,
    0.72,
    0.126,
    0.03,
    'M14 156L46 64H222Q243 64 235 83L227 106Q223 119 185 119L224 152L165 155L121 118H77L65 156Z M90 83H180L174 99H84Z M207 156L294 109L244 65H313L345 90L397 65H466L372 111L426 156H357L322 128L268 156Z M422 120L431 97H522L514 120Z M506 61L515 31H749L737 64L596 156H522L674 61Z',
  )
  badge(
    'Mazda wordmark',
    -0.292,
    0.72,
    0.121,
    0.03,
    'M12 152V51H152Q199 51 199 89V152H166V93Q166 76 146 76H126V152H92V76H46V152Z M211 51H313Q352 51 352 87V152H225Q202 152 202 119Q202 90 229 90H320Q320 75 302 75H211Z M246 113Q232 113 232 121Q232 130 246 130H320V113Z M360 51H491V77L408 128H491V152H357V127L440 75H360Z M592 19H624V152H542Q498 152 498 105Q498 51 542 51H592Z M545 77Q526 77 526 102Q526 128 546 128H592V77Z M634 51H713Q753 51 753 87V152H648Q626 152 626 119Q626 90 646 90H722Q722 75 705 75H634Z M667 113Q653 113 653 121Q653 130 667 130H722V113Z',
  )
  const base = skin(0, 0.731, 1)
  const logo = (t: number, d: number) => {
    const s = Math.sin(2 * PI * t)
    const c = Math.cos(2 * PI * t)
    return base
      .clone()
      .add(
        V(d, 0.0275 * Math.sign(s) * Math.abs(s) ** 0.846, 0.0353 * Math.sign(c) * Math.abs(c) ** 0.91),
      )
  }
  sweep(body, 'Emblem shadow', f.dark, 0.0037, (t) => logo(t, 0.002), 61)
  sweep(body, 'Mazda oval', bright, 0.0033, (t) => logo(t, 0.005), 61)
  for (const s of [-1, 1]) {
    patch(body, 'Chrome gullwing', bright, 36, 9, (u, v) => {
      const y = mix(-0.011, 0.012, u ** 0.58) + (0.01 * (1 - u) + 0.0022) * v
      return base.clone().add(V(0.004 + 0.004 * Math.sin(v * PI), y, s * 0.032 * u))
    })
    sweep(
      body,
      'Gullwing seam',
      f.dark,
      0.0012,
      (t) => base.clone().add(V(0.003, mix(-0.011, 0.012, t ** 0.58), s * 0.032 * t)),
      26,
    )
  }
  const lock = skin(0, 0.652, 1, 0.002)
  for (const [name, r, m, x] of [
    ['Lock ring', 0.0108, f.dark, 0.001],
    ['Lock cylinder', 0.0081, bright, 0.003],
  ] as const) {
    add(body, name, new T.CylinderGeometry(r, r, 0.004, 30), m, lock.x + x, lock.y, 0).rotation.z =
      PI / 2
  }
  add(body, 'Key slot', new T.BoxGeometry(0.001, 0.0018, 0.008), f.seal, lock.x + 0.0053, lock.y, 0)
}
function plate(body: T.Group, f: Finish) {
  const print = tex(900, 450, (c) => {
    c.fillStyle = '#f1f3ed'
    c.fillRect(0, 0, 900, 450)
    c.strokeStyle = '#babdb8'
    c.lineWidth = 6
    c.strokeRect(8, 8, 884, 434)
    c.fillStyle = '#16382b'
    c.textAlign = 'center'
    c.font = 'bold 104px "Noto Sans CJK JP", sans-serif'
    c.fillText('広島 300', 450, 129)
    c.font = 'bold 100px "Noto Sans CJK JP",sans-serif'
    c.fillText('る', 93, 316)
    c.save()
    c.translate(646, 392)
    c.scale(0.76, 1)
    c.font = 'bold 308px Arial,sans-serif'
    c.fillText('7 7', 0, 0)
    c.restore()
    for (const x of [254, 398]) {
      c.beginPath()
      c.arc(x, 252, 21, 0, 2 * PI)
      c.fill()
    }
  })
  const metal = mapped(print, 0.14, 0.52)
  metal.name = 'Hiroshima 300'
  metal.emissiveMap = print
  metal.emissive.setHex(0xffedcf)
  rounded(body, 'Recessed tag frame', f.seal, [2.134, 0.398, 0], [0.027, 0.178, 0.343], 0.009)
  rounded(body, 'Plate lip', f.chrome, [2.147, 0.398, 0], [0.008, 0.166, 0.333], 0.006)
  patch(body, 'Hiroshima 300', metal, 4, 4, (u, v) =>
    V(2.154, 0.398 + 0.163 * (v - 0.5), (0.5 - u) * 0.329),
  )
  for (const z of [-0.105, 0.105]) {
    add(
      body,
      'Plate bolt',
      new T.CylinderGeometry(0.0065, 0.0065, 0.004, 12),
      f.chrome,
      2.156,
      0.452,
      z,
    ).rotation.z = PI / 2
    add(
      body,
      'Bolt slot',
      new T.BoxGeometry(0.001, 0.0017, 0.007),
      f.dark,
      2.1585,
      0.452,
      z,
    ).rotation.x = 0.25
  }
  return (lit: boolean) => (metal.emissiveIntensity = lit ? 0.386 : 0)
}
function pipes(body: T.Group, f: Finish) {
  const shell = mat(0x655f59, 0.68, 0.327),
    tip = mat(0xa6a2a1, 0.85, 0.241)
  shell.name = 'Steel silencer'
  tip.name = 'Twin stainless tips'
  const tube = (m: T.Material, r: number, a: XYZ, b: XYZ, open = false) => {
    const delta = V(...b).sub(V(...a))
    const unit = add(body, 'Exhaust', new T.CylinderGeometry(r, r, delta.length(), 34, 1, open), m)
    unit.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize())
    unit.position.copy(V(...a).lerp(V(...b), 0.5))
    return unit
  }
  tube(shell, 0.034, [1.33, 0.18, -0.2], [1.705, 0.233, -0.485])
  const box = tube(shell, 0.075, [1.69, 0.232, -0.486], [2.039, 0.232, -0.486])
  box.scale.z = 1.63
  for (const x of [1.699, 1.79, 1.934, 2.03]) {
    const weld = tube(tip, 0.076, [x - 0.004, 0.232, -0.486], [x + 0.004, 0.232, -0.486])
    weld.scale.z = 1.63
  }
  for (const z of [-0.53, -0.442]) {
    tube(tip, 0.0385, [2.022, 0.241, z], [2.178, 0.247, z], true)
    tube(f.seal, 0.0365, [2.055, 0.242, z], [2.178, 0.247, z], true)
    tube(f.seal, 0.0365, [2.063, 0.243, z], [2.071, 0.243, z])
    add(
      body,
      'Rolled lip',
      new T.TorusGeometry(0.0375, 0.0016, 8, 40),
      f.chrome,
      2.178,
      0.247,
      z,
    ).rotation.y = PI / 2
  }
  trace(body, 'Silencer hook', shell, 0.006, [
    V(1.976, 0.293, -0.638),
    V(1.976, 0.233, -0.63),
    V(1.98, 0.232, -0.592),
  ])
}
export function createTail(body: T.Group, f: Finish) {
  shell(body, f)
  const lamps = lensPanel(body, f)
  reflectors(body, f)
  badges(body, f)
  pipes(body, f)
  const illuminate = plate(body, f)
  return (brake: boolean, lit: boolean) => {
    lamps(brake, lit)
    illuminate(lit)
  }
}

// Horizontal cross-sections of each arched mount and the swept endplate.
// Columns give height, leading edge, trailing edge, inner and outer radii.
const PYLON = [
  [0.85, 1.794, 1.963, 0.439, 0.59],
  [0.875, 1.765, 1.984, 0.323, 0.605],
  [0.889, 1.771, 2.004, 0.306, 0.626],
  [0.898, 1.78, 2.027, 0.334, 0.639],
  [0.907, 1.795, 2.05, 0.417, 0.646],
  [0.923, 1.818, 2.072, 0.503, 0.654],
  [0.944, 1.846, 2.091, 0.548, 0.657],
  [0.966, 1.875, 2.108, 0.559, 0.655],
  [0.989, 1.903, 2.121, 0.561, 0.65],
  [1.016, 1.942, 2.134, 0.562, 0.643],
  [1.039, 1.987, 2.144, 0.566, 0.633],
  [1.049, 2.027, 2.142, 0.57, 0.623],
  [1.055, 2.061, 2.129, 0.581, 0.611],
  [1.057, 2.087, 2.094, 0.594, 0.596],
]
function mount(h: number, t: number, side: number) {
  const a = spline(PYLON, h),
    b = spline(PYLON, h, 2)
  const inner = spline(PYLON, h, 3),
    outer = spline(PYLON, h, 4)
  const z =
    (inner + outer) / 2 + (outer - inner) * 0.5 * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.686
  const x = (a + b) / 2 + (b - a) * 0.5 * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.76
  return V(x + (0.577 - z) * 0.22 * (1 - smooth(0.904, 0.984, h)), h, side * z)
}
export function createWing(spoiler: T.Group, f: Finish) {
  for (const side of [-1, 1]) {
    patch(
      spoiler,
      'Adjustable rear wing pedestal',
      f.paint,
      60,
      48,
      (u, v) => mount(0.85 + 0.207 * v, u * 2 * PI, side),
      side > 0,
    )
    for (const h of [0.85, 1.057]) {
      patch(spoiler, 'Closed endplate', f.paint, 32, 2, (u, v) =>
        mount(h, u * PI, side).lerp(mount(h, 2 * PI - u * PI, side), v),
      )
    }
    const seam = (u: number) => {
      const phi = 2 * PI * u,
        h = 0.985 + 0.044 * Math.sign(Math.sin(phi)) * Math.abs(Math.sin(phi)) ** 0.62
      return mount(h, PI * 0.5 - 0.93 * Math.sign(Math.cos(phi)) * Math.abs(Math.cos(phi)) ** 0.66, side)
    }
    sweep(spoiler, 'Angle adjuster cover', f.lower, 0.0013, seam, 92)
    const screw = mount(0.975, 2.24, side)
    oval(spoiler, 'Wing latch', f.dark, screw, 0.0053, 0.0055, 0.0029, 16)
    oval(
      spoiler,
      'Wing fastener',
      f.chrome,
      screw.clone().add(V(0, 0.0005, side * 0.002)),
      0.003,
      0.003,
      0.0015,
      14,
    )
  }
  const section = [
    [0, 0, 0],
    [0.029, 0.011, 0.005],
    [0.066, 0.058, 0.011],
    [0.159, 0.244, 0.017],
    [0.332, 0.663, 0.02],
    [0.46, 0.941, 0.022],
    [0.496, 0.992, 0.021],
    [0.52, 1, 0.015],
    [0.54, 0.971, 0.011],
    [0.646, 0.764, 0.002],
    [0.819, 0.342, -0.019],
    [0.915, 0.125, -0.02],
    [0.972, 0.018, -0.01],
    [1, 0, 0],
  ]
  const blade = (u: number, z: number) => {
    const r = Math.abs(z) / 0.601
    return V(
      1.881 + 0.236 * spline(section, u) + 0.048 * r ** 9 - 0.052 * spline(section, u) * r ** 9,
      1.009 - 0.017 * r * r + spline(section, u, 2),
      z,
    )
  }
  patch(spoiler, 'Adjustable aerofoil', f.paint, 44, 62, (u, v) => blade(u, 1.188 * (v - 0.5)))
  for (const s of [-1, 1]) {
    const end = 0.597 * s
    sweep(spoiler, 'Wing seat', f.seal, 0.0015, (t) => blade(t, end * 0.94), 48)
    patch(spoiler, 'Aerofoil cap', f.paint, 27, 2, (u, v) =>
      blade(u * 0.52, 0.594 * s).lerp(blade(1 - u * 0.48, 0.594 * s), v),
    )
  }
  // Brake lamp is mounted in the fixed garnish below the wing.
  return (_brake: boolean) => {}
}
