import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  patch,
  sweep,
  tex,
  V,
  haloTexture,
  PI,
  mix,
  smooth,
  spline,
  type Finish,
} from './geometry'
import type { Style } from './car'

// Unroll the tail onto an arc so the lamp lenses, rub strips and bumper seams
// continue onto the side panels without a sudden change in curvature.
const SIDE = [
  [0.152, 0.815],
  [0.22, 0.84],
  [0.282, 0.86],
  [0.445, 0.874],
  [0.545, 0.866],
  [0.575, 0.846],
  [0.598, 0.842],
  [0.61, 0.839],
  [0.67, 0.848],
  [0.825, 0.839],
  [0.902, 0.819],
  [0.94, 0.792],
  [0.956, 0.75],
].map(([y, z]) => [y * 0.97, z])
const PROFILE = [
  [0.147, 2.07],
  [0.184, 2.114],
  [0.202, 2.129],
  [0.226, 2.134],
  [0.309, 2.161],
  [0.447, 2.183],
  [0.486, 2.185],
  [0.519, 2.181],
  [0.545, 2.173],
  [0.562, 2.158],
  [0.573, 2.143],
  [0.587, 2.141],
  [0.608, 2.144],
  [0.636, 2.142],
  [0.655, 2.134],
  [0.673, 2.125],
  [0.798, 2.109],
  [0.87, 2.098],
  [0.9, 2.081],
  [0.92, 2.047],
  [0.927, 2.006],
]
const low = 0.152 * 0.97,
  high = 0.956 * 0.97
function width(y: number) {
  let i = 1
  while (i < SIDE.length - 1 && y > SIDE[i][0]) i++
  const [a, w] = SIDE[i - 1],
    [b, q] = SIDE[i]
  return mix(w, q, (y - a) / (b - a))
}
const seam = 1.896
const q = 0.521
function point(s: number, t: number, y: number, d = 0) {
  const apex = spline(PROFILE, y)
  const r = 0.042 - 0.011 * smooth(0.876, high, y)
  const z = t <= q ? t : q + (width(y) - q) * Math.sin(((t - q) / 0.46) * PI * 0.5)
  const h = y + 0.025 * smooth(0.802, high, y) * (1 - (z / 0.75) ** 2)
  if (t <= q) return V(apex - r * (t / q) ** 2 + d, h, s * z)
  const a = ((t - q) / 0.46) * PI * 0.5
  const x = seam + (apex - seam - r + d) * Math.cos(a) - 0.035 * Math.sin(2 * a)
  return V(x, h, s * (z + d * Math.sin(a)))
}
function rear(z: number, y: number, d = 0) {
  return point(z >= 0 ? 1 : -1, Math.abs(z), y, d)
}
const edge = 0.981
const hump = (s: number, t: number) =>
  s === 1 ? 0.104 * Math.sqrt(Math.max(0, 1 - ((t - 0.583) / 0.117) ** 4)) : 0
const plate = (t: number, h: number) =>
  0.083 * smooth(0.278, 0.202, t) * smooth(0.318, 0.366, h) * smooth(0.625, 0.583, h)
function bumper(body: T.Group, f: Finish, s: number) {
  const contour = (u: number, v: number) => {
    const t = edge * u
    const h = mix(low + hump(s, t), 0.646, v)
    const roll = 0.018 * smooth(0.259, 0.19, h) * smooth(0.871, 0.592, t)
    return point(s, t, h, -plate(t, h) - roll)
  }
  patch(body, 'Rear bumper', f.paint, 166, 92, contour, s > 0)
  patch(body, 'Underpan', f.dark, 118, 6, (u, v) =>
    contour(u, 0).add(V(-0.113 * v, 0.007 * v, -s * 0.191 * v)),
  )
  for (const h of [0.576, 0.647]) {
    const start = h > 0.6 ? 0 : 0.283
    sweep(
      body,
      'Bumper reveal',
      h > 0.6 ? f.seal : f.dark,
      h > 0.6 ? 0.0031 : 0.0018,
      (t) => point(s, mix(start, edge, t), h, 0.0006),
      92,
    )
  }
  patch(
    body,
    'Tail corner',
    f.paint,
    125,
    64,
    (u, v) => point(s, edge * u, mix(0.646, high, 1 - (1 - v) ** 1.89)),
    s > 0,
  )
  const deck = (u: number, v: number) => {
    const p = point(s, edge * u, high)
    p.x = mix(seam, p.x, v)
    p.y += 0.006 * Math.sin(PI * v) * (1 - u ** 6)
    return p
  }
  patch(body, 'Liftback edge', f.paint, 80, 16, deck, s < 0)
  sweep(body, 'Tail seam', f.seal, 0.0028, (t) => deck(t, 0))
  patch(body, 'Cargo bulkhead', f.seal, 50, 5, (u, v) =>
    V(seam + 0.009, 0.328 + 0.595 * v, s * 0.748 * u),
  )
  patch(body, 'Cargo sill', f.dark, 48, 4, (u, v) =>
    V(seam - 0.044 + 0.052 * v, 0.927 + 0.023 * (1 - u * u), s * 0.75 * u),
  )
}
function exhaust(body: T.Group, f: Finish) {
  const steel = mat(0x474b51, 0.83, 0.29),
    soot = mat(0x050608, 0.14, 0.84)
  steel.name = 'DSM • exhaust silencer'
  soot.name = 'DSM • exhaust bore'
  add(
    body,
    'Rear muffler',
    new RoundedBoxGeometry(0.418, 0.147, 0.229, 4, 0.064),
    steel,
    1.821,
    0.168,
    0.561,
  )
  add(
    body,
    'Underbody',
    new RoundedBoxGeometry(0.358, 0.092, 1.16, 3, 0.043),
    f.seal,
    1.856,
    0.217,
    0,
  )
  const variant = (sport: boolean) => {
    const g = new T.Group()
    g.name = sport ? 'Performance exhaust' : 'Twin exhaust'
    g.userData.dynamic = true
    body.add(g)
    for (const z of sport ? [0.581] : [0.533, 0.622]) {
      const r = sport ? 0.067 : 0.039,
        e = sport ? 2.179 : 2.144
      const tube = (
        name: string,
        a: number,
        b: number,
        radius: number,
        m: T.Material,
        open = true,
      ) => {
        const geo = new T.CylinderGeometry(radius, radius, b - a, 50, 1, open).rotateZ(PI / 2)
        add(g, name, geo, m, (a + b) / 2, 0.157, z)
      }
      tube('Rolled rim', 1.975, e, r, f.chrome)
      tube('Pipe throat', 2.082, e, r - 0.004, soot)
      tube('Baffle', 2.034, 2.086, r - 0.004, soot, false)
      add(
        g,
        'Turned tip',
        new T.TorusGeometry(r - 0.002, 0.0026, 12, 54),
        f.chrome,
        e,
        0.157,
        z,
      ).rotation.y = PI / 2
    }
    return g
  }
  const twin = variant(false),
    sport = variant(true)
  return (style: Style) => {
    twin.visible = style === 'plain'
    sport.visible = !twin.visible
  }
}
function numberPlate(az: boolean) {
  const m = mat(0xffffff, 0.112, 0.335)
  m.name = az ? 'Arizona • RNO 263' : 'California • 2G GST'
  m.map = tex(1024, 512, (c) => {
    const ink = az ? '#fffceb' : '#112f65'
    c.fillStyle = az ? '#8c0b20' : '#eeeef1'
    c.fillRect(0, 0, 1024, 512)
    c.fillStyle = az ? ink : '#b71224'
    c.textAlign = 'center'
    c.font = az ? '900 95px Arial' : 'italic 900 111px Georgia,serif'
    c.fillText(az ? 'ARIZONA' : 'California', 512, 122, 600)
    c.fillStyle = ink
    c.strokeStyle = ink
    c.lineWidth = 5
    c.beginPath()
    c.roundRect(17, 15, 990, 482, 48)
    c.stroke()
    c.font = '700 314px Arial'
    const word = az ? 'RNO263' : '2GMGST'
    for (let j = 0; j < 6; j++) c.fillText(word[j], 115 + 138 * j + (j >= 3 ? 104 : 0), 399, 122)
    if (az) {
      c.fillRect(503, 236, 18, 135)
      c.lineWidth = 14
      c.stroke(new Path2D('M478 268V308Q478 320 512 320M550 250V290Q550 300 512 300'))
    } else c.fillRect(483, 285, 58, 19)
    c.font = 'bold 38px Arial'
    c.fillText(az ? 'GRAND CANYON STATE' : 'MITSUBISHI   •   1995', 512, 467, 715)
    c.font = 'bold 46px Arial'
    c.fillText('JUL', 114, 89, 104)
    c.fillStyle = '#e9b624'
    c.fillRect(863, 46, 105, 60)
    c.fillStyle = '#27334a'
    c.fillText(az ? '01' : '95', 916, 91)
  })
  return m
}
function license(root: T.Group, f: Finish) {
  const ca = numberPlate(false),
    az = numberPlate(true)
  add(
    root,
    'Plate bezel',
    new RoundedBoxGeometry(0.022, 0.183, 0.345, 3, 0.009),
    f.dark,
    2.115,
    0.477,
    0,
  )
  add(
    root,
    'Bright trim',
    new RoundedBoxGeometry(0.011, 0.166, 0.322, 2, 0.005),
    f.chrome,
    2.129,
    0.477,
    0,
  )
  const face = add(
    root,
    'Registration',
    new T.PlaneGeometry(0.306, 0.153).rotateY(PI / 2),
    ca,
    2.136,
    0.477,
    0,
  )
  face.userData.dynamic = true
  for (const s of [-1, 1]) {
    add(
      root,
      'License lamp',
      new RoundedBoxGeometry(0.029, 0.013, 0.06, 2, 0.005),
      f.dark,
      2.121,
      0.576,
      s * 0.095,
    )
    for (const sign of [-1, 1]) {
      add(
        root,
        'Plate screw',
        new T.CylinderGeometry(0.005, 0.005, 0.005, 14).rotateZ(PI / 2),
        f.chrome,
        2.137,
        0.477 + sign * 0.065,
        s * 0.091,
      )
    }
  }
  return (style: Style) => {
    face.material = style === 'brian' ? az : ca
  }
}
function optic(name: string, color: number, emission: number) {
  const m = mat(color, 0.265, 0.182)
  m.name = name
  m.emissive.setHex(emission)
  m.emissiveIntensity = 0.095
  m.map = m.emissiveMap = tex(256, 256, (c) => {
    const light = c.createRadialGradient(128, 128, 10, 128, 128, 143)
    light.addColorStop(0, 'white')
    light.addColorStop(0.35, '#d3d3d3')
    light.addColorStop(0.54, '#9f9f9f')
    light.addColorStop(0.84, '#dcdcdc')
    light.addColorStop(1, '#616161')
    c.fillStyle = light
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 256; i += 6) {
      c.fillStyle = 'rgba(255,255,255,.46)'
      c.fillRect(i, 0, 1.5, 256)
      c.fillRect(0, i, 256, 1.5)
      c.fillStyle = 'rgba(0,0,0,.47)'
      c.fillRect(i + 2, 0, 1.25, 256)
      c.fillRect(0, i + 2, 256, 1.25)
    }
  })
  return m
}

// The lamp belt is one curved surface. Its centre is a non-illuminated
// garnet insert with satin lettering. The two outer sections have twin bulbs.
function lamps(body: T.Group, f: Finish) {
  const brake = optic('Stop lamps', 0xe80512, 0xff0712)
  const red = mat(0xb60417, 0.22, 0.17)
  red.name = 'Eclipse • ruby panel'
  red.emissive.setHex(0xf40811)
  red.map = tex(1024, 256, (c) => {
    const l = c.createLinearGradient(0, 0, 0, 256)
    l.addColorStop(0, '#676767')
    l.addColorStop(0.084, '#fafafa')
    l.addColorStop(0.135, '#cacaca')
    l.addColorStop(0.458, '#ababab')
    l.addColorStop(0.81, '#d1d1d1')
    l.addColorStop(1, '#474747')
    c.fillStyle = l
    c.fillRect(0, 0, 1024, 256)
    c.fillStyle = '#00000038'
    for (let j = 0; j < 32; j++) c.fillRect(0, j * 8, 1024, 3)
  })
  const black = mat(0x370815, 0.28, 0.21)
  black.name = 'Smoked red frame'
  const cover = new T.MeshPhysicalMaterial({
    color: 0xd72d35,
    roughness: 0.16,
    metalness: 0.15,
    opacity: 0.155,
    clearcoat: 0.82,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  })
  cover.name = '2G • polished rear lenses'
  const insert = mat(0x8d0a17, 0.27, 0.22)
  insert.name = 'Garnet tail garnish'
  insert.map = red.map
  const lettering = mat(0xfefefe, 0.46, 0.23)
  lettering.name = 'ECLIPSE • satin inscription'
  lettering.map = tex(1536, 214, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 180px Arial,sans-serif'
    c.lineWidth = 15
    c.strokeStyle = '#26020b'
    const l = c.createLinearGradient(0, 28, 0, 199)
    l.addColorStop(0, '#ffffff')
    l.addColorStop(0.56, '#b6bbc1')
    l.addColorStop(1, '#eceef4')
    c.fillStyle = l
    for (const [i, ch] of [...'ECLIPSE'].entries()) {
      c.strokeText(ch, 84 + i * 228, 113, 140)
      c.fillText(ch, 84 + i * 228, 113, 140)
    }
  })
  lettering.alphaTest = 0.35
  const boundary = 0.317
  const lens = (s: number, u: number, v: number, d: number) => {
    const y0 = 0.682 + 0.006 * u + 0.025 * u ** 3 + 0.071 * u ** 8
    const y1 = 0.873 + 0.015 * (1 - u * u) + 0.003 * Math.sin(u * PI) - 0.051 * u ** 12
    const t = 0.954 * u
    return point(s, t, mix(y0, y1, v), d + 0.0048 * Math.sin(v * PI))
  }
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1512,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  const halos: T.Sprite[] = []
  for (const s of [-1, 1]) {
    const layer = (
      name: string,
      m: T.Material,
      a: number,
      b: number,
      c: number,
      e: number,
      d: number,
    ) => {
      patch(
        body,
        name,
        m,
        88,
        23,
        (u, v) => {
          const w = 2 * v - 1
          const rad = 1 - Math.sqrt(Math.max(0, 1 - w ** 10))
          return lens(s, mix(a === 0 ? 0 : a + 0.008 * rad, b - 0.023 * rad, u), mix(c, e, v), d)
        },
        s > 0,
      )
    }
    layer('Rear lamp weatherstrip', f.seal, 0, 1, 0, 1, 0.0025)
    layer('Lens frame', black, 0, 0.992, 0.019, 0.976, 0.0036)
    layer('Garnish', insert, 0, boundary, 0.04, 0.96, 0.0051)
    layer('Stop lens', red, boundary + 0.006, 0.987, 0.043, 0.95, 0.0057)
    for (let m = 0; m < 2; m++) {
      const a = boundary + 0.029 + 0.203 * m
      patch(
        body,
        'Tail prism',
        brake,
        50,
        22,
        (u, v) => {
          const x = 2 * u - 1,
            y = 2 * v - 1
          const k = x ** 8 + y ** 8
          const shrink = 1 - 0.108 * k
          return lens(
            s,
            a + 0.097 + 0.097 * x * shrink,
            0.5 + 0.35 * y * shrink,
            0.0068 + 0.0031 * (1 - x * x) * (1 - y * y),
          )
        },
        s > 0,
      )
    }
    for (let i = 0; i < 11; i++) {
      const v = 0.11 + 0.074 * i
      sweep(
        body,
        'Optical flutes',
        i === 0 || i === 10 ? black : red,
        0.00123,
        (t) => lens(s, mix(boundary + 0.009, 0.961, t), v, 0.0096),
        70,
      )
    }
    layer('Side reflector', brake, 0.812, 0.957, 0.172, 0.827, 0.0073)
    layer('Ruby cover', cover, 0, 0.993, 0.017, 0.98, 0.0115)
    for (const i of [0, 1]) {
      patch(body, 'Lens hem', black, 98, 3, (u, v) => lens(s, u, i, 0.011 * v))
    }
    patch(body, 'Lamp housing', black, 12, 4, (u, v) => lens(s, 1, u, 0.012 * v))
    sweep(body, 'Trim gap', f.seal, 0.00275, (t) => lens(s, boundary + 0.003, t, 0.012))
    for (const a of [0.437, 0.652]) {
      const h = new T.Sprite(glow)
      h.position.copy(lens(s, a, 0.51, 0.049))
      body.add(h)
      halos.push(h)
    }
  }
  patch(body, 'ECLIPSE', lettering, 96, 9, (u, v) => {
    const k = 1 - 2 * u
    return lens(Math.sign(k) || 1, 0.267 * Math.abs(k), 0.374 + 0.25 * v, 0.012)
  })
  for (const [r, m] of [
    [0.014, f.seal],
    [0.011, f.chrome],
  ] as const) {
    const p = rear(0, 0.863, 0.021)
    add(
      body,
      'Hatch key',
      new T.CylinderGeometry(r, r, r === 0.014 ? 0.006 : 0.009, 24).rotateZ(PI / 2),
      m,
      ...p.toArray(),
    )
  }
  add(
    body,
    'Key slot',
    new T.BoxGeometry(0.004, 0.011, 0.002),
    f.dark,
    ...rear(0, 0.863, 0.026).toArray(),
  )
  function reverseLens(tuner: boolean) {
    const sideParts = new T.Group()
    sideParts.name = tuner ? 'Blitz rear valance' : 'GS-T rear valance'
    sideParts.userData.dynamic = true
    body.add(sideParts)
    const white = optic(
      tuner ? 'Blitz • reverse lights' : 'GS-T • reverse lights',
      0xf9fbfa,
      0xfef9eb,
    )
    for (const s of [-1, 1]) {
      if (tuner) {
        const base = point(s, 0.355, 0.463, 0.005)
        const g = new T.Group()
        g.position.copy(base)
        g.rotation.y = -s * 0.109
        sideParts.add(g)
        const ring = (r: number, d: number, m: T.Material) => {
          const mesh = add(g, 'Lamp', new T.CylinderGeometry(r, r, d, 56).rotateZ(PI / 2), m)
          mesh.scale.y = 0.86
        }
        ring(0.055, 0.021, f.seal)
        ring(0.052, 0.024, f.chrome)
        ring(0.047, 0.027, white)
        const edge = add(
          g,
          'Glass edge',
          new T.TorusGeometry(0.041, 0.0024, 8, 56),
          f.chrome,
          0.014,
        )
        edge.rotation.y = PI / 2
        edge.scale.y = 0.86
        const apron = (u: number, v: number) => {
          const t = 0.981 * u
          const cut = hump(s, t)
          return point(
            s,
            t,
            mix(0.103 + cut + 0.046 * u ** 5, 0.308 + cut * 0.48, v),
            (0.031 * Math.sin(v * PI) + 0.005) * smooth(1, 0.856, u),
          )
        }
        patch(sideParts, 'Sport valance', f.paint, 116, 23, apron, s > 0)
        patch(sideParts, 'Under lip', f.dark, 116, 6, (u, v) =>
          apron(u, 0).add(V(-0.085 * v, 0, -s * 0.067 * v)),
        )
        sweep(sideParts, 'Return', f.paint, 0.008, (t) => apron(t, 0), 114)
        const mesh = mat(0x28282a, 0.16, 0.44)
        mesh.name = 'Blitz • rear mesh'
        mesh.map = tex(800, 111, (c) => {
          c.fillStyle = '#252525'
          c.fillRect(0, 0, 800, 111)
          c.strokeStyle = '#b3b3b3'
          c.lineWidth = 2
          for (let i = -7; i < 60; i++) {
            c.beginPath()
            c.moveTo(16 * i, 0)
            c.lineTo(16 * i + 95, 111)
            c.moveTo(16 * i, 0)
            c.lineTo(16 * i - 95, 111)
            c.stroke()
          }
        })
        const grid = (u: number, v: number) =>
          apron(mix(0.018 + 0.039 * (1 - v), 0.444 - 0.026 * (1 - v), u), mix(0.312, 0.862, v)).add(
            V(0.002, 0, 0),
          )
        patch(sideParts, 'Rear insert', mesh, 45, 15, grid, s > 0)
        for (const j of [0, 1]) {
          sweep(sideParts, 'Insert gasket', f.seal, 0.007, (u) => grid(u, j))
          sweep(sideParts, 'Insert gasket', f.seal, 0.007, (u) => grid(j, u))
        }
      } else {
        const reverse = (u: number, v: number, d: number) => {
          const t = 0.342 + 0.113 * u + 0.023 * (1 - v)
          const radius = 0.011 * (2 * u - 1) ** 8
          return point(s, t, mix(0.419 + radius, 0.49 - radius, v), d)
        }
        patch(
          sideParts,
          'Backup light bezel',
          f.seal,
          28,
          14,
          (u, v) => reverse(u, v, 0.004),
          s > 0,
        )
        patch(
          sideParts,
          'Backup lamp',
          white,
          28,
          14,
          (u, v) => reverse(0.047 + 0.906 * u, 0.09 + 0.82 * v, 0.005),
          s > 0,
        )
        for (let i = 0; i < 4; i++)
          sweep(sideParts, 'Lens rib', f.chrome, 0.001, (t) =>
            reverse(0.048 + 0.903 * t, 0.23 + 0.174 * i, 0.0066),
          )
      }
    }
    return sideParts
  }
  const standard = reverseLens(false),
    aftermarket = reverseLens(true)
  return {
    setLampStyle: (style: Style) => {
      standard.visible = style === 'plain'
      aftermarket.visible = !standard.visible
    },
    lights: (stop: boolean, on: boolean) => {
      red.emissiveIntensity = stop ? 1.35 : on ? 0.598 : 0.074
      brake.emissiveIntensity = stop ? 3.8 : on ? 1.25 : 0.185
      glow.opacity = stop ? 0.733 : on ? 0.26 : 0
      for (const halo of halos) {
        halo.visible = stop || on
        halo.scale.setScalar(stop ? 0.384 : 0.291)
      }
    },
  }
}
function badges(body: T.Group) {
  const ink = mat(0xffffff, 0.39, 0.276)
  ink.name = 'Mitsubishi • GS-T'
  ink.alphaTest = 0.39
  ink.map = tex(1024, 128, (c) => {
    c.strokeStyle = '#0b0e16'
    c.lineWidth = 11
    c.font = '900 85px Arial'
    c.strokeText('MITSUBISHI', 110, 95, 791)
    c.fillStyle = '#f5f6f7'
    c.fillText('MITSUBISHI', 110, 95, 791)
    c.fillStyle = '#de0c29'
    c.fill(new Path2D('M48 6L72 44L49 82L26 44Z M49 82L25 82L1 119L49 119Z M49 82H74L98 119H49Z'))
  })
  patch(body, 'Mitsubishi', ink, 36, 6, (u, v) => rear(0.544 - 0.216 * u, 0.601 + v * 0.028, 0.004))
  const turbo = mat(0xfffeff, 0.31, 0.26)
  turbo.name = 'GS-T emblem'
  turbo.map = tex(512, 128, (c) => {
    c.font = 'italic 900 145px Arial'
    c.textAlign = 'center'
    c.strokeStyle = '#171820'
    c.lineWidth = 10
    c.strokeText('GS-T', 256, 116, 482)
    c.fillStyle = '#f8faf9'
    c.fillText('GS-T', 256, 116, 482)
  })
  turbo.alphaTest = 0.39
  patch(body, 'GS-T', turbo, 28, 6, (u, v) => rear(-0.404 - 0.136 * u, 0.598 + 0.035 * v, 0.004))
}
export function createTail(body: T.Group, f: Finish) {
  const root = new T.Group()
  root.name = 'Eclipse • Tail'
  body.add(root)
  for (const s of [-1, 1]) bumper(root, f, s)
  const setPipe = exhaust(root, f)
  const setPlate = license(root, f)
  badges(root)
  const { lights, setLampStyle } = lamps(root, f)
  lights(false, false)
  const setStyle = (style: Style) => {
    setPlate(style)
    setPipe(style)
    setLampStyle(style)
  }
  setStyle('plain')
  return { lights, setStyle }
}
