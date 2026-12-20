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
    shape.absarc(
      i === 0 || i === 3 ? w : -w,
      i < 2 ? h : -h,
      r,
      i * PI * 0.5,
      (i + 1) * PI * 0.5,
      false,
    )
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
  [0.245, 0.806],
  [0.27, 0.864],
  [0.307, 0.906],
  [0.381, 0.935],
  [0.456, 0.945],
  [0.532, 0.949],
  [0.619, 0.946],
  [0.711, 0.939],
  [0.767, 0.928],
  [0.81, 0.883],
  [0.845, 0.81],
  [0.865, 0.754],
  [0.875, 0.677],
]
const SECTION = [
  [0.245, 2.187],
  [0.253, 2.202],
  [0.275, 2.201],
  [0.293, 2.191],
  [0.344, 2.197],
  [0.461, 2.228],
  [0.508, 2.241],
  [0.536, 2.242],
  [0.554, 2.235],
  [0.589, 2.188],
  [0.622, 2.144],
  [0.644, 2.136],
  [0.69, 2.134],
  [0.767, 2.131],
  [0.812, 2.132],
  [0.837, 2.141],
  [0.851, 2.133],
  [0.867, 2.096],
  [0.875, 2.036],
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
  const corner = clamp((s - 0.54) / 0.46)
  const x =
    s < 0.54
      ? rear - 0.021 * (s / 0.54) ** 2
      : cubic(corner, rear - 0.021, rear - 0.034, JOIN + 0.183, JOIN)
  const z = s < 0.54 ? s : cubic(corner, 0.54, Math.min(0.717, width - 0.022), width, width)
  // Offset along the radial normal of the corner for contrasting inlays.
  const angle = 1.486 * corner ** 1.382 + 0.084 * Math.min(1, s / 0.54)
  const rise = smooth(0.76, 0.875, h) * (crown(x, z) - 0.875)
  const skirt =
    (0.047 + 0.044 * smooth(0.32, 0.603, s)) * smooth(1, 0.78, s) * smooth(0.528, 0.245, h)
  const pocket = 0.071 * smooth(0.229, 0.18, s) * smooth(0.314, 0.347, h) * smooth(0.57, 0.532, h)
  const y = h + rise - skirt
  const turn =
    0.039 *
    smooth(0.584, 0.705, s) *
    smooth(0.94, 0.78, s) *
    smooth(0.57, 0.44, h) *
    smooth(0.255, 0.351, h)
  const offset = d - turn
  return V(x - pocket + Math.cos(angle) * offset, y, side * (z + Math.sin(angle) * offset))
}
function honeycomb() {
  const print = tex(512, 256, (c) => {
    c.fillStyle = '#060609'
    c.fillRect(0, 0, 512, 256)
    for (let row = -1; row <= 13; row++)
      for (let col = -1; col < 23; col++) {
        const x = (512 * (col + (row % 2) * 0.5)) / 22,
          y = (256 * row) / 12
        c.beginPath()
        for (let k = 0; k < 6; k++) {
          const a = (k * PI) / 3
          c.lineTo(x + 13.3 * Math.sin(a), y + 13.95 * Math.cos(a))
        }
        c.closePath()
        c.strokeStyle = '#35353b'
        c.lineWidth = 3.2
        c.stroke()
        c.beginPath()
        c.moveTo(x - 11.51, y - 6.975)
        c.lineTo(x, y - 13.95)
        c.lineTo(x + 11.51, y - 6.975)
        c.strokeStyle = '#7a7a80'
        c.lineWidth = 1.1
        c.stroke()
      }
  })
  const mesh = mapped(print, 0.51, 0.447)
  mesh.name = 'Fortune • rear honeycomb'
  return mesh
}
function valance(body: T.Group, f: Finish) {
  const mesh = honeycomb()
  const ruby = opticalSurface('#c3060b', 'Rear reflector')
  const grille = (
    s: number,
    edge: number,
    end: number,
    low0: number,
    low1: number,
    high0: number,
    high1: number,
    slip: number,
    trim: T.Material,
  ) => {
    // Curved ducts are parametric in the skirt, so the edges follow both returns.
    function at(u: number, v: number, d: number, lip = 0) {
      const h = mix(mix(low0, low1, u) - lip, mix(high0, high1, u) + lip, v)
      const r = Math.max(0, Math.abs(v - 0.5) - 0.337) * 6.135
      const c = 0.022 * (1 - Math.sqrt(Math.max(0, 1 - r * r)))
      const w = mix(edge + c - lip, end - c + lip, u) + slip * (v - 0.5)
      return skin(w, h, s, d)
    }
    patch(body, 'Recessed extractor', mesh, 51, 27, (u, v) => at(u, v, 0.004), s > 0)
    for (const k of [0, 1])
      for (const side of [false, true]) {
        const border = (u: number, v: number) => {
          const depth = 0.004 + 0.018 * Math.sin(PI * v) - 0.005 * v
          return side ? at(k, u, depth, 0.021 * v) : at(u, k, depth, 0.021 * v)
        }
        patch(body, 'Duct chamfer', trim, 57, 10, border)
        sweep(body, 'Duct inner seal', f.seal, 0.0032, (t) => border(t, 0.014), 58)
      }
  }
  for (const s of [-1, 1]) {
    const band = (u: number) =>
      spline(
        [
          [0, 0.303],
          [0.197, 0.305],
          [0.243, 0.342],
          [0.503, 0.357],
          [0.659, 0.343],
          [0.723, 0.314],
          [0.764, 0.35],
          [0.83, 0.351],
          [0.927, 0.319],
          [1, 0.267],
        ],
        u,
      )
    patch(
      body,
      'Fortune rear apron',
      f.lower,
      126,
      31,
      (u, v) => skin(u, mix(0.245, band(u), v), s, 0.003),
      s > 0,
    )
    sweep(body, 'Diffuser lip', f.seal, 0.0062, (t) => skin(t, 0.251, s, 0.004), 105)
    grille(s, 0.252, 0.657, 0.38, 0.361, 0.515, 0.539, -0.037, f.paint)
    grille(s, 0.756, 0.868, 0.373, 0.394, 0.536, 0.549, 0.013, f.paint)
    patch(
      body,
      'Return fin',
      f.lower,
      61,
      10,
      (u, v) =>
        skin(
          mix(0.758, 0.861, u),
          0.433 + 0.023 * u + 0.014 * v,
          s,
          0.009 + Math.sin(v * PI) * 0.012,
        ),
      s > 0,
    )
    for (const dz of [0.202, 0.348, 0.511, 0.704]) {
      const root = skin(dz, 0.268, 1)
      patch(body, 'Diffuser vane', f.dark, 21, 17, (u, v) => {
        const x = mix(1.684, root.x - 0.066, u)
        const h = mix(0.145, root.y - 0.058, smooth(0.14, 1, u))
        return V(x, mix(h, root.y + 0.063, v), s * (root.z + 0.006 * (v - 0.5) + 0.024 * (u - 1)))
      })
      sweep(body, 'Diffuser vane edge', f.lower, 0.0047, (t) =>
        V(
          mix(1.684, root.x - 0.066, t),
          mix(0.145, root.y - 0.058, smooth(0.14, 1, t)),
          s * (root.z - 0.003 + 0.024 * (t - 1)),
        ),
      )
    }
    patch(
      body,
      'Reverse slit surround',
      f.seal,
      50,
      9,
      (u, v) => skin(0.244 + 0.296 * u, 0.573 + 0.016 * v + 0.008 * u, s, 0.005),
      s > 0,
    )
    patch(
      body,
      'Reverse slit',
      f.chrome,
      43,
      5,
      (u, v) => skin(0.281 + 0.121 * u, 0.576 + 0.01 * v + 0.004 * u, s, 0.007),
      s > 0,
    )
    patch(
      body,
      'Rear marker',
      ruby,
      45,
      6,
      (u, v) => skin(0.404 + 0.129 * u, 0.58 + 0.011 * v + 0.002 * u, s, 0.007),
      s > 0,
    )
  }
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
        const z = mix(z0, side * 0.806 * u, v)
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
  valance(body, f)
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
  const red = opticalSurface('#e80a1b', 'FD circular tail lamps')
  red.emissiveMap = red.map
  red.emissive.setHex(0xff300d)
  const amber = opticalSurface('#ce9d69', 'Rear indicators')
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
    // Factory round optics sit inside tapered dark recesses. A second black
    // belt carries the chrome VeilSide emblem between the two lamps.
    const panel = (s: number, v: number, d: number) => {
      const floor = spline(
        [
          [0, 0.629],
          [0.232, 0.64],
          [0.34, 0.65],
          [0.512, 0.653],
          [0.646, 0.664],
          [0.728, 0.689],
          [0.844, 0.733],
          [0.955, 0.755],
        ],
        s,
      )
      const top = spline(
        [
          [0, 0.863],
          [0.31, 0.858],
          [0.588, 0.848],
          [0.67, 0.842],
          [0.788, 0.818],
          [0.888, 0.788],
          [0.96, 0.759],
        ],
        s,
      )
      return skin(s, mix(floor, top, v), side, d)
    }
    const arc = (u: number) => 0.951 * Math.sin(PI * u * 0.5)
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
    for (const u of [0.369, 0.747])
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
    for (const [i, mid] of [0.442, 0.557, 0.666].entries()) {
      const centerY = 0.743 + 0.001 * i
      const rx = i === 0 ? 0.052 : i === 1 ? 0.0515 : 0.044,
        ry = i === 2 ? 0.032 : 0.05
      const onLens = (x: number, y: number, d: number) =>
        skin(mid + rx * x, centerY + ry * y, side, d)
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

function veilSide(body: T.Group) {
  const logo = tex(1024, 256, (c) => {
    c.lineJoin = 'round'
    const left =
      'M28 34H153L177 177L331 32H392L179 227H106L74 58H27Z M211 188L318 88H466L405 146H303L282 166H391L367 188ZM329 124H383L400 108H346Z M398 188L506 88H562L453 188ZM526 71L557 43H613L582 71Z M482 188L646 36H705L539 188Z'
    const right =
      'M639 93L727 22H953L923 53H763L708 91H854L762 190H555L587 158H738L775 118H610Z M788 188L896 88H952L843 188Z M916 71L947 43H1003L972 71Z M870 188L972 88H1060L1121 31H1182L1018 188Z M949 166H982L1040 110H1007Z M1046 188L1153 88H1301L1240 146H1138L1117 166H1226L1202 188Z M1164 124H1218L1235 108H1181Z'
    const script = new Path2D(left + ' ' + right)
    c.save()
    c.translate(13, 17)
    c.scale(0.766, 1)
    c.strokeStyle = '#05050b'
    c.lineWidth = 9
    c.stroke(script)
    c.fillStyle = '#e9ecf3'
    c.fill(script, 'evenodd')
    c.restore()
  })
  const m = mapped(logo, 0.4, 0.246)
  m.name = 'VeilSide emblem'
  m.emissiveMap = logo
  m.emissive.setHex(0x626976)
  m.alphaTest = 0.38
  patch(body, m.name, m, 54, 13, (u, v) => {
    const z = 0.292 * (0.5 - u)
    return skin(Math.abs(z), 0.74 + 0.065 * (v - 0.5), z >= 0 ? 1 : -1, 0.016)
  })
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
  rounded(body, 'Recessed tag frame', f.seal, [2.154, 0.434, 0], [0.027, 0.178, 0.343], 0.009)
  rounded(body, 'Plate lip', f.chrome, [2.167, 0.434, 0], [0.008, 0.166, 0.333], 0.006)
  patch(body, 'Hiroshima 300', metal, 4, 4, (u, v) =>
    V(2.174, 0.434 + 0.163 * (v - 0.5), (0.5 - u) * 0.329),
  )
  for (const z of [-0.105, 0.105]) {
    add(
      body,
      'Plate bolt',
      new T.CylinderGeometry(0.0065, 0.0065, 0.004, 12),
      f.chrome,
      2.176,
      0.488,
      z,
    ).rotation.z = PI / 2
    add(
      body,
      'Bolt slot',
      new T.BoxGeometry(0.001, 0.0017, 0.007),
      f.dark,
      2.1785,
      0.488,
      z,
    ).rotation.x = 0.25
  }
  return (lit: boolean) => (metal.emissiveIntensity = lit ? 0.386 : 0)
}
function pipes(body: T.Group, f: Finish) {
  const shell = mat(0x575552, 0.78, 0.33)
  shell.name = 'Steel silencer'
  const burned = mapped(
    tex(512, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256)
      g.addColorStop(0, '#e2cfbf')
      g.addColorStop(0.12, '#e6d9cd')
      g.addColorStop(0.24, '#8c7443')
      g.addColorStop(0.33, '#675594')
      g.addColorStop(0.44, '#2e5f99')
      g.addColorStop(0.51, '#929fb8')
      g.addColorStop(0.72, '#c1bec3')
      g.addColorStop(1, '#3f3f40')
      c.fillStyle = g
      c.fillRect(0, 0, 512, 256)
    }),
    0.69,
    0.222,
  )
  burned.name = 'Fortune • stainless exhaust'
  const end = V(2.25, 0.221, -0.609)
  const axis = V(1, 0.04, -0.129).normalize()
  const pipe = (mat: T.Material, r: number, l: number, dist: number, open = true) => {
    const p = end.clone().addScaledVector(axis, -dist - l / 2)
    const o = add(
      body,
      'Blitz exhaust tip',
      new T.CylinderGeometry(r, r, l, 48, 1, open),
      mat,
      p.x,
      p.y,
      p.z,
    )
    o.quaternion.setFromUnitVectors(V(0, 1, 0), axis)
  }
  pipe(shell, 0.085, 0.412, 0.165, false)
  pipe(burned, 0.067, 0.197, 0)
  pipe(f.seal, 0.063, 0.186, 0.002)
  const soot = mat(0x010103, 0, 0.991)
  soot.name = 'Exhaust liner'
  pipe(soot, 0.063, 0.005, 0.032, false)
  const lip = add(
    body,
    'Rolled exhaust lip',
    new T.TorusGeometry(0.065, 0.00215, 10, 64),
    f.chrome,
    ...end.toArray(),
  )
  lip.quaternion.setFromUnitVectors(V(0, 0, 1), axis)
  trace(body, 'Collector', shell, 0.035, [
    V(1.01, 0.179, -0.178),
    V(1.29, 0.161, -0.335),
    V(1.704, 0.198, -0.543),
  ])
}
export function createTail(body: T.Group, f: Finish) {
  shell(body, f)
  const lamps = lensPanel(body, f)
  veilSide(body)
  pipes(body, f)
  const illuminate = plate(body, f)
  return (brake: boolean, lit: boolean) => {
    lamps(brake, lit)
    illuminate(lit)
  }
}

// Two lightened swan-neck pedestals, bridge plates, end fins and a curved carbon blade.
export function createWing(spoiler: T.Group, f: Finish) {
  const carbon = mapped(
    tex(256, 128, (c) => {
      for (let i = 0; i < 64; i++)
        for (let j = 0; j < 32; j++) {
          c.fillStyle = ((i + j) & 3) < 2 ? '#202128' : '#13151a'
          c.fillRect(4 * i, 4 * j, 4, 4)
        }
    }),
    0.368,
    0.32,
  )
  carbon.name = 'Fortune • wing carbon'
  carbon.map!.wrapS = carbon.map!.wrapT = T.RepeatWrapping
  carbon.map!.repeat.set(5, 14)
  const aluminium = mat(0x383b43, 0.717, 0.244)
  aluminium.name = 'Fortune • milled uprights'
  const shape = (
    name: string,
    path: T.Shape,
    m: T.Material,
    z: number,
    d: number,
    bevel: number,
  ) => {
    const g = new T.ExtrudeGeometry(path, {
      depth: d,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 12,
    })
    g.translate(0, 0, -d / 2)
    return add(spoiler, name, g, m, 0, 0, z)
  }
  const steel = (x: number, y: number, z: number, r: number) => {
    const p = add(
      spoiler,
      'Titanium bolt',
      new T.CylinderGeometry(r, r, 0.007, 6),
      f.chrome,
      x,
      y,
      z,
    )
    p.rotation.x = PI / 2
  }
  const letters = mapped(
    tex(384, 112, (c) => {
      c.save()
      c.translate(25, 94)
      c.transform(1, 0, -0.24, 1, 0, 0)
      c.fillStyle = '#f7f7f8'
      c.font = 'bold italic 105px Georgia,serif'
      c.fillText('VeilSide', 0, 0, 320)
      c.restore()
    }),
    0.27,
    0.37,
  )
  letters.name = 'Wing • VeilSide'
  letters.alphaTest = 0.42
  for (const s of [-1, 1]) {
    const z = 0.488 * s
    rounded(spoiler, 'Plinth', aluminium, [1.902, 0.892, z], [0.21, 0.021, 0.079], 0.008)
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        add(
          spoiler,
          'Anchor bolt',
          new T.CylinderGeometry(0.006, 0.006, 0.008, 6),
          f.chrome,
          1.903 + 0.082 * i,
          0.904,
          z + 0.026 * j,
        )
      }
    const stand = new T.Shape()
    stand.moveTo(1.811, 0.9)
    stand.quadraticCurveTo(1.886, 0.931, 1.977, 1.11)
    stand.lineTo(2.051, 1.141)
    stand.lineTo(2.131, 1.129)
    stand.lineTo(2.143, 1.093)
    stand.bezierCurveTo(2.043, 1.058, 1.961, 0.968, 1.98, 0.9)
    stand.closePath()
    const cut = new T.Path()
    cut.moveTo(1.882, 0.93)
    cut.quadraticCurveTo(1.947, 0.966, 1.972, 1.054)
    cut.quadraticCurveTo(1.947, 1.006, 1.944, 0.93)
    cut.closePath()
    stand.holes.push(cut)
    shape('Airfoil support', stand, aluminium, z, 0.017, 0.002)
    const adjuster = new T.Shape()
    adjuster.moveTo(1.965, 1.123)
    adjuster.lineTo(1.991, 1.082)
    adjuster.lineTo(2.135, 1.087)
    adjuster.lineTo(2.159, 1.138)
    adjuster.closePath()
    shape('Incidence plate', adjuster, f.dark, z + s * 0.013, 0.007, 0.002)
    steel(2, 1.103, z + 0.019 * s, 0.009)
    steel(2.115, 1.106, z + 0.019 * s, 0.009)
    const tip = new T.Shape()
    tip.moveTo(1.943, 1.117)
    tip.bezierCurveTo(1.964, 1.145, 2.078, 1.165, 2.196, 1.192)
    tip.quadraticCurveTo(2.229, 1.197, 2.218, 1.166)
    tip.lineTo(2.191, 1.055)
    tip.quadraticCurveTo(2.185, 1.036, 2.154, 1.043)
    tip.lineTo(1.959, 1.088)
    tip.quadraticCurveTo(1.938, 1.093, 1.943, 1.117)
    shape('Wing endplate', tip, f.lower, s * 0.811, 0.008, 0.002)
    steel(1.971, 1.115, 0.819 * s, 0.005)
    steel(2.179, 1.139, 0.819 * s, 0.005)
    patch(spoiler, letters.name, letters, 10, 4, (u, v) =>
      V(2.075 + 0.14 * (u - 0.5) * s, 1.116 + 0.039 * (v - 0.5) + 0.007 * (u - 0.5) * s, 0.819 * s),
    )
  }
  const section = (t: number, w: number) => {
    const a = 2 * PI * t
    const chord = 0.5 - 0.5 * Math.cos(a)
    const z = (w - 0.5) * 1.622
    const k = (z / 0.811) ** 2
    return V(
      1.919 + 0.267 * chord + 0.039 * k * (1 - chord),
      1.141 -
        0.024 * k +
        0.025 * chord -
        0.018 * Math.sin(PI * chord) +
        0.022 * Math.sin(a) * (1.28 - 0.81 * chord),
      z,
    )
  }
  patch(spoiler, 'Swept carbon aerofoil', carbon, 64, 77, section)
  sweep(spoiler, 'Gurney flap', f.lower, 0.0048, (u) => section(0.5, u), 100)
  return (_brake: boolean) => {}
}
