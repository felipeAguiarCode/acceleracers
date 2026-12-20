import * as T from 'three'
import {
  V,
  smooth,
  spline,
  mix,
  PI,
  patch,
  sweep,
  oval,
  mat,
  tex,
  trace,
  type Finish,
} from './geometry'
import { deck, outer, edgeZ, stepY } from './profile'
import { logo, wordmark } from './brand'
import type { Style } from './car'

function stencil(map: T.Texture) {
  const m = mat(0xffffff, 0.065, 0.365)
  m.map = map
  m.alphaTest = 0.47
  return m
}
function numberMap(style: Style, s: number, dark = false) {
  const ink =
    style === 'plain' ? (dark ? '#f3f5fa' : '#101219') : style === 'gulf' ? '#081842' : '#ffebc5'
  const stripe = style === 'noir' ? '#fdb158' : '#ff6817'
  const numbers = { plain: '05', gulf: '36', noir: '75' }[style]
  return tex(1024, 768, (c) => {
    // hazard hatching wraps around the aftermost edge
    c.save()
    if (s < 0) {
      c.translate(1024, 0)
      c.scale(-1, 1)
    }
    c.beginPath()
    c.roundRect(892, 6, 124, 756, [18, 94, 94, 18])
    c.clip()
    c.strokeStyle = stripe
    c.lineWidth = 25
    for (let h = -90; h <= 930; h += 52) {
      c.beginPath()
      c.moveTo(888, h)
      c.lineTo(1024, h - 145)
      c.stroke()
    }
    c.restore()
    c.translate(s > 0 ? 465 : 559, 0)
    c.scale(0.91, 0.96)
    c.translate(0, 12)
    c.lineWidth = 51
    c.strokeStyle = ink
    c.lineCap = 'square'
    c.lineJoin = 'round'
    c.fillStyle = ink
    for (let i = 0; i < 2; i++) {
      c.save()
      c.translate(i === 0 ? -301 : 44, 127)
      const n = numbers[i]
      c.beginPath()
      if (n === '0') {
        c.roundRect(0, 0, 257, 369, 60)
        c.moveTo(79, 235)
        c.lineTo(179, 134)
      } else if (n === '5') {
        c.moveTo(249, 0)
        c.lineTo(0, 0)
        c.lineTo(0, 170)
        c.lineTo(195, 170)
        c.arcTo(257, 170, 257, 231, 61)
        c.lineTo(257, 311)
        c.arcTo(257, 369, 198, 369, 57)
        c.lineTo(50, 369)
        c.arcTo(0, 369, 0, 320, 47)
      } else if (n === '7') {
        c.moveTo(0, 0)
        c.lineTo(257, 0)
        c.lineTo(65, 369)
      } else if (n === '3') {
        c.moveTo(0, 0)
        c.lineTo(192, 0)
        c.arcTo(257, 0, 257, 72, 63)
        c.lineTo(257, 115)
        c.arcTo(257, 181, 188, 181, 63)
        c.lineTo(75, 181)
        c.lineTo(192, 181)
        c.arcTo(257, 181, 257, 260, 63)
        c.lineTo(257, 300)
        c.arcTo(257, 369, 192, 369, 63)
        c.lineTo(0, 369)
      } else {
        c.moveTo(251, 0)
        c.lineTo(69, 0)
        c.arcTo(0, 0, 0, 73, 63)
        c.lineTo(0, 308)
        c.arcTo(0, 369, 66, 369, 61)
        c.lineTo(195, 369)
        c.arcTo(257, 369, 257, 308, 61)
        c.lineTo(257, 239)
        c.arcTo(257, 180, 191, 180, 58)
        c.lineTo(12, 180)
      }
      c.stroke()
      if (style === 'gulf') {
        c.save()
        c.strokeStyle = '#9fdaff'
        c.lineWidth = 14
        c.stroke()
        c.restore()
      }
      c.restore()
    }
    wordmark(c, 0, 630, 630, ink)
  })
}

export function createTail(body: T.Group, car: T.Group, f: Finish) {
  const rear = new T.Group()
  rear.name = 'Poupe'
  body.add(rear)
  const hardware = (name: string) => {
    const g = new T.Group()
    g.name = name
    g.userData.dynamic = true
    car.add(g)
    return g
  }
  const pivots: T.Group[] = []
  const panelMaterials: T.MeshStandardMaterial[] = []
  const blades = hardware('Lames_Endurance'),
    knife = hardware('Lames_Cuivre')
  const red = mat(0x9b0610, 0.26, 0.205),
    guide = mat(0xcd1020, 0.12, 0.195)
  red.emissive.setHex(0xff0210)
  guide.emissive.setHex(0xff0010)
  const titanium = mat(0x6a6561, 0.84, 0.29)
  const blueBlack = mat(0x1e2532, 0.41, 0.28)
  const aMark = stencil(tex(512, 384, (c) => logo(c, 256, 192, 494, '#f4f7fb')))
  const lettering = stencil(tex(1024, 128, (c) => wordmark(c, 512, 64, 989, '#fcfcfc')))
  const caution = (s: number) =>
    stencil(
      tex(512, 256, (c) => {
        if (s < 0) c.translate(102, 0)
        c.fillStyle = '#717578'
        c.font = 'bold 85px Arial'
        c.textAlign = 'center'
        c.fillText('CAUTION', 207, 123)
        c.font = 'bold 50px Arial'
        c.fillText('MOVING PARTS', 207, 181)
        if (s < 0) {
          c.translate(410, 0)
          c.scale(-1, 1)
        }
        c.fillStyle = '#ff711b'
        c.beginPath()
        c.moveTo(418, 53)
        c.lineTo(485, 128)
        c.lineTo(418, 203)
        c.fill()
      }),
    )
  // The exposed centre keel is a rounded, tapered teardrop between both wheel housings.
  const join = 1.638
  const keelRadius = (u: number) => 0.465 - 0.104 * u
  const keel = (u: number, v: number) => {
    const z = keelRadius(u) * Math.sin((v * PI) / 2)
    const c = Math.cos((v * PI) / 2)
    const end = 1.757 + 0.311 * c
    const x = mix(join, end, u)
    const y =
      mix(
        deck(join, z) - 0.007 * smooth(0.18, 0.25, Math.abs(z)),
        0.481 + 0.164 * (1 - c),
        u * (0.504 + 0.496 * u),
      ) -
      0.079 * (1 - c) * u
    return V(x, y, z)
  }
  patch(rear, 'Capot central', f.accent, 36, 58, (u, v) => keel(u, 2 * v - 1), true)
  const tip = (v: number, t: number) => {
    const p = keel(1, v)
    const radial = V(Math.cos(PI * v * 0.5), 0, Math.sin(PI * v * 0.5))
    return p
      .addScaledVector(radial, 0.018 * Math.sin(PI * t))
      .add(V(0, 0.023 * (Math.cos(PI * t) - 1) - 0.014 * Math.sin(PI * t), 0))
  }
  patch(rear, 'Retour du capot', f.accent, 58, 12, (u, v) => tip(2 * u - 1, v))
  patch(rear, 'Socle', f.carbon, 58, 12, (u, v) =>
    tip(2 * u - 1, 1).lerp(V(1.625, 0.33, (u - 0.5) * 0.69), v),
  )
  for (const s of [-1, 1]) {
    patch(
      rear,
      'Flanc de quille',
      f.accent,
      18,
      10,
      (u, v) =>
        keel(u, s).lerp(V(mix(1.623, 1.757, u), 0.33 + u * 0.19, s * mix(0.345, 0.361, u)), v),
      s > 0,
    )
  }
  patch(rear, 'Monogramme A', aMark, 16, 12, (u, v) => {
    const t = 0.93 - 0.217 * v
    const r = (0.5 - u) * 0.182
    const p = keel(t, (Math.asin(r / keelRadius(t)) * 2) / PI)
    p.x += 0.0009
    p.y += 0.0016
    return p
  })
  sweep(rear, 'Veilleuse centrale', red, 0.011, (t) => tip((t - 0.5) * 0.37, 0.61), 32)
  sweep(
    rear,
    'Fibre centrale',
    guide,
    0.0044,
    (t) => tip((t - 0.5) * 0.332, 0.61).add(V(0.01, 0, 0)),
    32,
  )
  // Concave venturi and removable central stabiliser.
  const floor = (u: number, v: number) => {
    const k = 2 * v - 1,
      w = mix(0.528, 0.406, u),
      a = Math.abs(k)
    const x = mix(1.577, 2.073 - 0.066 * a * a - 0.202 * a ** 7, u)
    return V(x, 0.078 + 0.048 * u * u + 0.019 * k * k, w * k)
  }
  patch(rear, 'Diffuseur', f.carbon, 24, 52, floor, true)
  patch(rear, 'Fond', f.carbon, 14, 40, (u, v) => floor(u, v).add(V(0, -0.018, 0)))
  patch(rear, 'Lèvre', f.carbon, 44, 2, (u, v) => floor(1, u).add(V(0, -0.018 * v, 0)))
  patch(rear, 'Signature ALPINE', lettering, 24, 4, (u, v) =>
    floor(0.946 - 0.058 * v, 0.5 - (u - 0.5) * 0.459).add(V(0, 0.0012, 0)),
  )
  for (const s of [-1, 1]) {
    patch(rear, 'Bord du fond', f.carbon, 18, 1, (u, v) =>
      floor(u, (s + 1) / 2).add(V(0, -0.018 * v, 0)),
    )
    patch(
      rear,
      'Arête centrale',
      f.carbon,
      21,
      9,
      (u, v) =>
        V(
          1.617 + u * (0.329 - 0.079 * v),
          mix(0.102, 0.457, v),
          s * (0.008 + 0.087 * (1 - u) ** 2 + 0.051 * v ** 4),
        ),
      s < 0,
    )
    patch(
      rear,
      'Remorquage',
      f.orange,
      12,
      4,
      (u, v) =>
        V(
          1.742 + u * 0.172 + v * 0.013,
          0.189 + 0.015 * (1 - u) + 0.074 * v,
          s * (0.016 + 0.009 * (1 - u)),
        ),
      s < 0,
    )
    patch(
      rear,
      'Crochet',
      f.seal,
      8,
      4,
      (u, v) =>
        V(
          1.805 + u * 0.083 + v * 0.005,
          0.213 + 0.006 * (1 - u) + 0.032 * v,
          s * (0.022 + 0.005 * (1 - u)),
        ),
      s < 0,
    )
  }
  patch(rear, 'Carène', f.orange, 2, 4, (u, v) =>
    V(1.914 + v * 0.013, 0.189 + 0.074 * v, (u - 0.5) * 0.032),
  )
  patch(rear, 'Carène supérieure', f.carbon, 2, 7, (u, v) =>
    V(1.946 - 0.079 * v, 0.102 + 0.355 * v, (u - 0.5) * (0.016 + 0.102 * v ** 4)),
  )
  const archY = 0.366,
    archX = 1.255,
    archR = 0.392,
    archEnd = 1.647,
    tipX = 2.31
  const crest = (x: number) => deck(x, edgeZ(x))
  const roofZ = (x: number) => (x < 1.8 ? edgeZ(x) : 0.889 - 0.121 * (x - 1.8))
  const roofY = (x: number) =>
    x < 1.8 ? crest(x) : 0.75 - 0.307 * (x - 1.8) - 0.067 * (x - 1.8) ** 2
  const opening = (x: number) => mix(0.193, 0.776, (x - join) / (tipX - join))
  const sillY = (x: number) => (x < 1.8 ? stepY(x) : 0.114 + 0.087 * (x - 1.8))
  const width = (x: number) => 0.081 - 0.051 * smooth(1.81, tipX, x)
  for (const s of [-1, 1]) {
    // Quarter panel, rolled wheel lip, and full inner arch.
    const side = (x: number, y: number) => V(x, y, s * outer(x, y))
    const arch = (t: number) =>
      side(archX - archR * Math.cos(PI * t), archY + archR * Math.sin(PI * t))
    patch(
      rear,
      'Aile arrière',
      f.paint,
      90,
      32,
      (u, v) => {
        const p = arch(u)
        return side(p.x, mix(p.y, crest(p.x), 1 - (1 - v) ** 1.6))
      },
      s < 0,
    )
    patch(rear, 'Ourlet', f.paint, 82, 3, (u, v) => arch(u).add(V(0, 0, -s * 0.015 * v)), s < 0)
    patch(
      rear,
      'Garde-boue',
      f.seal,
      72,
      9,
      (u, v) => {
        const a = arch(u)
        a.z = mix(a.z - 0.015 * s, s * 0.629, v)
        return a
      },
      s < 0,
    )
    for (const x of [0.863, archEnd]) {
      patch(rear, 'Pare-boue', f.seal, 3, 14, (u, v) => {
        const p = side(x, mix(stepY(x), archY, v))
        p.z = mix(p.z, s * 0.629, u)
        return p
      })
    }
    sweep(rear, 'Ourlet arrondi', f.paint, 0.0028, arch, 96)
    patch(rear, 'Passage de roue', f.dark, 48, 7, (u, v) =>
      V(archX - archR * Math.cos(PI * u), mix(0.1, archY + archR * Math.sin(PI * u), v), s * 0.629),
    )
    patch(
      rear,
      'Dessus de ponton',
      f.paint,
      73,
      21,
      (u, v) => {
        const x = mix(0.27, join, u),
          z = mix(0.529, edgeZ(x), v)
        return V(x, deck(x, z), s * z)
      },
      s > 0,
    )
    sweep(
      rear,
      'Joint du capot',
      f.seal,
      0.0018,
      (u) => {
        const x = mix(0.27, join, u)
        return V(x, deck(x, 0.529) - 0.001, s * 0.529)
      },
      50,
    )
    // The tapered split-shell: interpolate the wheel shoulder into the vertical rear blade.
    const topShell = (x: number, v: number) => {
      const z = mix(opening(x), roofZ(x), v)
      const t = smooth(1.655, 1.913, x)
      const rise = smooth(1.854, tipX, x)
      const seamY = deck(join, 0.193) - 0.25 * (x - join) + 0.044 * (x - join) ** 2
      const y =
        mix(seamY, roofY(x), v) +
        0.011 * (1 - rise) * Math.sin(v * PI) +
        (0.016 - 0.008 * rise) * (v - v ** 5)
      return V(x, mix(deck(x, z) - crest(x) + roofY(x), y, t), s * z)
    }
    const skin = (x: number, t: number) => {
      const y = mix(sillY(x), roofY(x), t)
      const blend = smooth(1.655, 1.858, x)
      const rise = smooth(1.85, 2.31, x)
      const r = 1 - (0.075 * t ** 3 + 0.175 * t ** 6 + 0.75 * t ** 17)
      const z = roofZ(x) + (0.108 - 0.046 * rise) * r - (0.045 + 0.013 * rise) * (1 - t) ** 12
      return V(x, y, s * mix(outer(x, mix(stepY(x), crest(x), t)) - edgeZ(x) + roofZ(x), z, blend))
    }
    const floorIn = (x: number) =>
      0.386 + 0.068 * smooth(1.642, 1.956, x) + 0.323 * ((x - join) / (tipX - join)) ** 3
    const ledge = (x: number, v: number) => {
      const b = skin(x, 0)
      const z = mix(floorIn(x), s * b.z, v)
      const k = smooth(1.639, 2.175, x)
      return V(
        x,
        b.y + (0.044 + 0.017 * k) * (1 - v) - (0.013 + 0.012 * k) * v * Math.sin(v * PI),
        s * z,
      )
    }
    // Cowl thickness tapers as it nears the tail light.
    const offset = (x: number, v: number) => 0.014 + 0.013 * v + (width(x) - 0.03) * 0.3
    const under = (x: number, u: number) => topShell(x, u).add(V(0, -offset(x, u), 0))
    const over = (x: number, u: number) => ledge(x, u).add(V(0, offset(x, u), 0))
    const lining = (x: number, v: number) => {
      const t = 0.051 + 0.898 * v
      const p = skin(x, t)
      const n = 0.027 + 0.009 * Math.sin(PI * v) + 0.013 * smooth(1.749, 2.226, x)
      p.z -= s * n
      const a = over(x, 1),
        b = under(x, 1)
      p.y = mix(a.y, b.y, v)
      p.z = mix(p.z, a.z, (1 - v) ** 14)
      p.z = mix(p.z, b.z, v ** 11)
      return p
    }
    patch(rear, 'Voûte', f.paint, 50, 18, (u, v) => topShell(mix(join, tipX, u), v), s > 0)
    patch(
      rear,
      'Évidement supérieur',
      f.accent,
      44,
      15,
      (u, v) => under(mix(join, tipX, u), v),
      s < 0,
    )
    patch(rear, 'Lame basse', f.paint, 39, 12, (u, v) => ledge(mix(archEnd, tipX, u), v), s < 0)
    patch(
      rear,
      'Évidement inférieur',
      f.accent,
      39,
      12,
      (u, v) => over(mix(archEnd, tipX, u), v),
      s > 0,
    )
    patch(
      rear,
      'Intérieur du canal',
      f.accent,
      36,
      36,
      (u, v) => lining(mix(archEnd, tipX, u), v),
      s > 0,
    )
    // Forward bulkhead, with a metallic brake duct and an air deflector.
    patch(rear, 'Cloison', f.carbon, 20, 19, (u, v) =>
      over(archEnd, u).lerp(under(archEnd, 0.27 + 0.73 * u), v),
    )
    const rearIntake = V(1.659, 0.398, s * 0.718)
    for (const [r, dx, m] of [
      [0.155, 0, f.dark],
      [0.136, 0.005, f.carbon],
      [0.121, 0.011, f.seal],
    ] as const) {
      oval(
        rear,
        'Canal de refroidissement',
        m,
        rearIntake.clone().add(V(dx, 0, 0)),
        0.017,
        r,
        r,
        30,
      )
    }
    for (let i = -3; i <= 3; i++) {
      const r = 0.111 * Math.sqrt(1 - (i * 0.25) ** 2)
      patch(rear, 'Écope', blueBlack, 3, 2, (u, v) =>
        V(1.682 + 0.012 * v, 0.397 + 0.028 * i + 0.008 * v, s * 0.718 + (u * 2 - 1) * r),
      )
    }
    // Continuous tail-light ribbons follow the inside of each wing, around the side and along the bottom.
    for (const top of [true, false]) {
      const a = top ? topShell : ledge,
        b = top ? under : over
      const start = top ? join : archEnd
      const lip = (t: number, v: number) => {
        const x = mix(start, tipX, t)
        return a(x, 0).lerp(b(x, 0), v)
      }
      patch(rear, 'Joint intérieur', f.paint, 44, 2, lip)
      patch(rear, 'Fibre rouge', red, 42, 3, (u, v) => {
        const t = top ? 0.45 + 0.55 * u : 0.78 + 0.22 * u
        return lip(t, 0.65 + (v - 0.5) * 0.68 * smooth(0, 0.3, u)).add(V(0, 0, -s * 0.001))
      })
      const endCap = (u: number, v: number) => a(tipX, u).lerp(b(tipX, u), v)
      patch(rear, 'Retour', f.paint, 9, 5, endCap)
      patch(rear, 'Coin du feu', red, 9, 3, (u, v) =>
        endCap(u, 0.312 + 0.455 * v).add(V(0.001, 0, 0)),
      )
    }
    const rim = (u: number, v: number) => skin(tipX, u).lerp(lining(tipX, u), v)
    patch(rear, 'Cadre', f.paint, 44, 5, rim, s < 0)
    patch(
      rear,
      'Moulure',
      f.dark,
      46,
      5,
      (u, v) => rim(u, 0.087 + 0.801 * v).add(V(0.001, 0, 0)),
      s < 0,
    )
    for (let i = 0; i < 4; i++) {
      const start = i / 4 + (i > 0 ? 0.011 : 0),
        end = (i + 1) / 4 - (i < 3 ? 0.011 : 0)
      patch(
        rear,
        'Cabochon',
        red,
        13,
        6,
        (u, v) =>
          rim(mix(start, end, u), 0.312 + 0.455 * v).add(V(0.003 + 0.003 * Math.sin(PI * v), 0, 0)),
        s < 0,
      )
      patch(
        rear,
        'Lame LED',
        guide,
        13,
        3,
        (u, v) => rim(mix(start, end, u), 0.451 + 0.152 * v).add(V(0.0065, 0, 0)),
        s < 0,
      )
    }
    // Active air brake. The shaped cut-out and its moving outer panel share one perimeter.
    const bottom = 0.198,
      upper = 0.727
    const cuts = [
      [0, 1.858, 2.178],
      [0.042, 1.839, 2.212],
      [0.13, 1.784, 2.23],
      [0.198, 1.77, 2.232],
      [0.268, 1.77, 2.232],
      [0.321, 1.789, 2.232],
      [0.669, 1.789, 2.232],
      [0.722, 1.767, 2.232],
      [0.792, 1.768, 2.232],
      [0.875, 1.794, 2.231],
      [0.953, 1.846, 2.218],
      [1, 1.873, 2.173],
    ]
    const cut = (u: number, v: number, inset = 0) => {
      const a = spline(cuts, v, 1),
        b = spline(cuts, v, 2)
      const p = skin(mix(a, b, u), mix(bottom, upper, v))
      p.z += s * inset
      return p
    }
    for (const [low, high, n] of [
      [0, bottom, 13],
      [upper, 1, 30],
    ]) {
      patch(
        rear,
        'Ponton extérieur',
        f.paint,
        45,
        n,
        (u, v) => skin(mix(archEnd, tipX, u), mix(low, high, v)),
        s < 0,
      )
    }
    patch(
      rear,
      'Montant',
      f.paint,
      13,
      47,
      (u, v) => skin(mix(archEnd, spline(cuts, v), u), mix(bottom, upper, v)),
      s < 0,
    )
    patch(
      rear,
      'Bord de fuite',
      f.paint,
      8,
      47,
      (u, v) => skin(mix(spline(cuts, v, 2), tipX, u), mix(bottom, upper, v)),
      s < 0,
    )
    patch(rear, 'Logement', f.carbon, 20, 31, (u, v) => cut(u, v, -0.021), s < 0)
    const hinge = hardware(s > 0 ? 'Airbrake_L' : 'Airbrake_R')
    const p = skin(1.771, 0.458)
    hinge.position.copy(p)
    pivots.push(hinge)
    const flap = new T.Group()
    flap.name = 'Volet'
    flap.position.copy(p).multiplyScalar(-1)
    hinge.add(flap)
    const blade = (u: number, v: number, depth = 0) =>
      cut(0.006 + 0.988 * u, 0.008 + 0.984 * v, -depth + 0.00014)
    patch(flap, 'Volet extérieur', f.paint, 27, 47, (u, v) => blade(u, v), s < 0)
    patch(flap, 'Volet intérieur', f.accent, 22, 47, (u, v) => blade(u, v, 0.012), s > 0)
    const mapped = stencil(numberMap('plain', s))
    panelMaterials.push(mapped)
    const number = patch(flap, 'Dossard', mapped, 32, 47, (u, v) =>
      blade(s > 0 ? u : 1 - u, v, -0.00118),
    )
    // Project the numerals in the side elevation, but keep the hazard stripes on the curved edge.
    const { uv, position } = number.geometry.attributes
    for (let i = 0; i < uv.count; i++) {
      const x = position.getX(i)
      const y = position.getY(i)
      const t = smooth(2.145, 2.18, x)
      const ratio = (x - 1.764) / 0.47
      uv.setXY(
        i,
        mix(s > 0 ? ratio : 1 - ratio, uv.getX(i), t),
        mix((y - 0.231) / 0.297, uv.getY(i), t),
      )
    }
    patch(
      rear,
      'Avertissement',
      caution(s),
      9,
      5,
      (u, v) =>
        skin(mix(1.658, 1.768, s > 0 ? u : 1 - u), 0.418 + 0.076 * v).add(V(0, 0, s * 0.001)),
      s < 0,
    )
    for (const i of [0, 1]) {
      for (const swept of [false, true]) {
        const uv = (t: number): [number, number] => (swept ? [i, t] : [t, i])
        patch(flap, 'Tranche', f.dark, swept ? 47 : 22, 1, (u, v) => blade(...uv(u), v * 0.012))
        patch(rear, 'Gorge', f.seal, swept ? 47 : 22, 1, (u, v) => cut(...uv(u), -v * 0.021))
      }
      const y = i === 0 ? 0.309 : 0.647
      patch(rear, 'Traverse', titanium, 19, 2, (u, v) =>
        skin(1.801 + u * 0.372, y + 0.031 * v).add(V(0, 0, -s * 0.014)),
      )
      for (const j of [0, 1]) {
        const x = 1.837 + j * 0.303
        const centre = skin(x, y + 0.017)
        oval(
          flap,
          'Rivet',
          titanium,
          centre.clone().add(V(0, 0, -s * 0.012)),
          0.007,
          0.007,
          0.004,
          10,
        )
        oval(
          rear,
          'Rotule',
          f.dark,
          centre.clone().add(V(0, 0, -s * 0.013)),
          0.012,
          0.012,
          0.007,
          12,
        )
      }
      sweep(
        rear,
        'Axe',
        titanium,
        0.005,
        (t) => V(p.x, p.y + (i === 0 ? -0.112 : 0.058) + t * 0.057, p.z - s * 0.011),
        8,
      )
    }
    // Foils run through the rear aperture and into the black central spine.
    const foil = (u: number, v: number, h = 0) => {
      const z = 0.009 + (0.964 - 0.032 * v) * u
      const x = 1.637 + 0.152 * u + (0.304 - 0.153 * u) * v
      return V(x, 0.279 + 0.081 * u + 0.017 * Math.sin(PI * v) - 0.021 * v + h, s * z)
    }
    patch(rear, 'Plan porteur', f.carbon, 21, 13, (u, v) => foil(u, v), s < 0)
    patch(rear, 'Intrados', f.carbon, 21, 9, (u, v) => foil(u, v, -0.016 * (1 - v)), s > 0)
    patch(rear, 'Volet', f.carbon, 20, 1, (u, v) => foil(u, 0, -0.016 * v))
    patch(
      rear,
      'Badge d’aile',
      aMark,
      8,
      6,
      (u, v) => foil(0.743 - s * (u - 0.5) * 0.118, 0.82 - 0.56 * v, 0.002),
      s < 0,
    )
    for (const [x, y] of [
      [1.756, 0.366],
      [1.813, 0.335],
    ]) {
      trace(
        rear,
        'Biellette',
        titanium,
        0.009,
        [V(1.648, 0.377, s * 0.518), V(x, y, s * 0.272), V(1.819, 0.291, s * 0.031)],
        8,
        false,
        12,
      )
    }
    // Short double-walled exhaust outlets
    const exhaust = (u: number, v: number, r: number) =>
      V(
        1.623 + u * 0.198 + 0.031 * Math.cos(v * 2 * PI) * u,
        0.222 + 0.013 * u + Math.cos(v * 2 * PI) * r,
        s * 0.225 + Math.sin(v * 2 * PI) * r,
      )
    patch(rear, 'Échappement', titanium, 8, 32, (u, v) => exhaust(u, v, 0.056))
    patch(rear, 'Gaine', f.dark, 5, 32, (u, v) => exhaust(u, v, 0.049), true)
    patch(rear, 'Embout', f.chrome, 2, 32, (u, v) => exhaust(1, v, 0.049 + 0.007 * u))
    patch(rear, 'Tube', f.seal, 2, 32, (u, v) => exhaust(0.5, v, 0.05 * u))
    // Variant-specific split strakes and upswept carbon guide vanes
    for (const [group, heights] of [
      [blades, [0.22, 0.334]],
      [knife, [0.15, 0.273, 0.361]],
    ] as const) {
      for (const h of heights) {
        const fin = (u: number, v: number) =>
          V(
            1.67 + u * (0.334 - 0.087 * (h / 0.36) ** 2 + 0.029 * v),
            0.093 + 0.015 * u + v * (0.034 + 0.056 * u),
            s * h * (0.86 + 0.14 * u),
          )
        patch(group, 'Dérive', f.carbon, 11, 4, fin)
        sweep(group, 'Filet', f.orange, 0.003, (t) => fin(t, 1), 13)
      }
    }
    const canard = (u: number, v: number) => {
      const x = 1.68 + u * 0.578
      const p = skin(x, 0.079 + 0.032 * u + 0.011 * Math.sin(PI * u))
      p.z += s * (v * (0.012 + 0.044 * Math.sin(PI * u)) - 0.003)
      p.y += v * (0.003 + 0.014 * u)
      return p
    }
    patch(knife, 'Sabre', f.carbon, 33, 5, canard, s > 0)
    sweep(knife, 'Filet', f.accent, 0.002, (t) => canard(t, 1), 27)
    patch(blades, 'Équerre', f.carbon, 23, 3, (u, v) =>
      foil(0.974, u, 0.068 * (0.8 + 0.2 * Math.cos(PI * u)) * v),
    )
  }
  const openBrakes = (t: number) =>
    pivots.forEach((g, i) => {
      g.rotation.y = (i === 0 ? 1 : -1) * 1.04 * t
    })
  const lights = (low: boolean, brake: boolean, _high: boolean, park: boolean) => {
    red.emissiveIntensity = brake ? 2.1 : low || park ? 0.672 : 0.188
    guide.emissiveIntensity = brake ? 3.5 : low || park ? 1.21 : 0.298
  }
  let currentInk = 'plain'
  const setStyle = (style: Style) => {
    blades.visible = style === 'gulf'
    knife.visible = style === 'noir'
    const dark = style === 'plain' && f.paint.color.g < 0.18
    const nextInk = dark ? 'plain-dark' : style
    if (currentInk === nextInk) return
    currentInk = nextInk
    panelMaterials.forEach((m, i) => {
      m.map?.dispose()
      m.map = numberMap(style, i === 0 ? -1 : 1, dark)
      m.needsUpdate = true
    })
  }
  setStyle('plain')
  lights(false, false, false, false)
  return { openBrakes, lights, setStyle }
}
