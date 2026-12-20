import * as T from 'three'
import type { Style } from './car'
import { LO, HI, hull, NOSE, SCUTTLE } from './profile'
import { Finish, tex, V, mix, patch, PI } from './geometry'
import { group, label, wordmark } from './surfaces'

type UV = (u: number, v: number) => [number, number]
// Flatten each half of the skin by longitudinal station and distance around
// its cross-section. Graphics stay continuous across the service apertures.
function paintMap(style: Style) {
  const race = style === 'renown',
    red = style === 'soul'
  const t = tex(3072, 1536, (c) => {
    c.fillStyle = race ? '#ff4905' : red ? '#b60421' : '#ffffff'
    c.fillRect(0, 0, 3072, 1536)
    c.scale(3072 / (HI - LO), 1536 / 1.55)
    c.translate(-LO, 0)
    const fill = (pts: number[][], col: string, thread = false) => {
      c.beginPath()
      for (const [x, y] of pts) c.lineTo(x, y)
      c.closePath()
      c.fillStyle = col
      c.fill()
      if (thread) {
        c.setLineDash([0.046, 0.022])
        c.lineWidth = 0.009
        c.strokeStyle = '#f9fbf3'
        c.stroke()
        c.setLineDash([])
      }
    }
    if (race) {
      const green = '#007748'
      fill(
        [
          [-2.25, -0.1],
          [-1.96, 0.865],
          [-1.08, 0.002],
          [-1.21, -0.09],
        ],
        green,
        true,
      )
      fill(
        [
          [-1.896, 1.544],
          [-1.321, 0.571],
          [-0.788, 1.556],
        ],
        green,
        true,
      )
      fill(
        [
          [-1.47, -0.21],
          [-0.83, 0.622],
          [0.17, 0.004],
          [0.23, -0.205],
        ],
        green,
        true,
      )
      fill(
        [
          [-1.155, 1.583],
          [-0.448, 0.606],
          [0.555, 1.55],
        ],
        green,
        true,
      )
      fill(
        [
          [0.67, -0.25],
          [-0.449, 0.606],
          [0.853, 0.672],
          [1.506, -0.03],
        ],
        green,
        true,
      )
      fill(
        [
          [1.128, 1.64],
          [1.931, 0.587],
          [2.13, 0.622],
          [2.1, 1.66],
        ],
        green,
        true,
      )
      for (let i = 0; i < 3; i++)
        fill(
          [
            [0.892 + 0.038 * i, 0.355],
            [1.261 + 0.038 * i, 0.02],
            [1.28 + 0.038 * i, 0.021],
            [0.911 + 0.038 * i, 0.355],
          ],
          '#fff',
        )
    } else if (red) {
      fill(
        [
          [LO, -0.03],
          [HI, -0.03],
          [HI, 0.027],
          [LO, 0.027],
        ],
        '#17161b',
      )
      fill(
        [
          [LO, 0.046],
          [HI, 0.046],
          [HI, 0.098],
          [LO, 0.098],
        ],
        '#15161b',
      )
      fill(
        [
          [LO, 0.109],
          [HI, 0.109],
          [HI, 0.117],
          [LO, 0.117],
        ],
        '#f5c778',
      )
      fill(
        [
          [-1.176, 1.58],
          [-0.11, 1.205],
          [1.209, 1.06],
          [0.534, 1.54],
        ],
        '#221e23',
      )
      fill(
        [
          [0.91, 0.686],
          [1.493, 0.792],
          [1.85, 0.754],
          [1.478, 0.787],
        ],
        '#ebc47f',
      )
    }
    for (const axle of [-1.45, 1.45]) {
      for (let k = -12; k < 12; k++) {
        const x = axle + 0.035 * k
        const pos = 0.82 - (axle - x) ** 2 * 0.082
        const col = race
          ? '#fff'
          : red
            ? '#e3ac75'
            : Math.abs(k + 2) < 3
              ? '#dd1630'
              : Math.abs(k) < 7
                ? '#999c9e'
                : '#c6c7ca'
        fill(
          [
            [x, pos],
            [x + 0.029, pos],
            [x + 0.027, pos + 0.012],
            [x - 0.002, pos + 0.012],
          ],
          col,
        )
      }
    }
  })
  t.name = style + ' • graphics'
  return t
}
export function createLivery(f: Finish) {
  const material = f.paint.clone()
  const maps = new Map<Style, T.Texture>()
  function setStyle(style: Style) {
    if (!maps.has(style)) maps.set(style, paintMap(style))
    material.copy(f.paint)
    material.map = maps.get(style)!
    material.name = 'LM55 • panels ' + style
    if (style !== 'plain') material.color.setHex(0xffffff)
    material.needsUpdate = true
  }
  function skin(g: T.Group, name: string, s: number, n: number, m: number, fn: UV) {
    const uv: number[] = []
    const obj = patch(
      g,
      name,
      material,
      n,
      m,
      (u, v) => {
        const [x, t] = fn(u, v)
        uv.push((x - LO) / (HI - LO), 1 - t / 1.55)
        return hull(x, t, s)
      },
      s > 0,
    )
    obj.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    return obj
  }
  return { skin, setStyle, material }
}
export type Art = ReturnType<typeof createLivery>

function numberBoard(race: boolean) {
  return label('Hiroshima • race number', 768, 512, (c) => {
    if (race) {
      c.fillStyle = '#fbfaf7'
      c.fillRect(20, 9, 735, 492)
      c.fillStyle = '#141619'
      c.fillRect(20, 9, 735, 71)
      c.fillStyle = 'white'
      c.font = 'bold italic 40px Arial'
      c.textAlign = 'center'
      c.fillText('MAZDA   •   LE MANS', 384, 61)
    }
    c.fillStyle = race ? '#101016' : '#fff'
    c.font = 'italic 1000 ' + (race ? '445' : '363') + 'px Arial'
    c.textAlign = 'center'
    c.translate(368, 0)
    c.scale(1.2, 1)
    c.fillText('55', 0, race ? 453 : 380)
  })
}
function sponsor() {
  return label('Renown • sponsor', 1536, 300, (c) => {
    c.font = '1000 217px Arial'
    c.textAlign = 'center'
    c.translate(752, 0)
    c.scale(1.18, 1.12)
    c.strokeStyle = '#15192d'
    c.lineWidth = 29
    c.lineJoin = 'round'
    c.strokeText('RENOWN', 0, 209)
    c.strokeStyle = '#fff'
    c.lineWidth = 16
    c.strokeText('RENOWN', 0, 209)
    c.fillStyle = '#16388e'
    c.fillText('RENOWN', 0, 209)
  })
}
export function markings(
  body: T.Group,
  bonnet: T.Group,
  engine: T.Group,
  canopy: T.Group,
  f: Finish,
  s: number,
) {
  const race = group(body, 'Renown • transfers', true)
  const plain = group(body, 'LM55 • transfers', true)
  const raceNose = group(bonnet, '787 • transfers', true)
  const soul = group(body, 'Soul Red • transfers', true)
  function ink(
    g: T.Group,
    m: T.Material,
    x1: number,
    x2: number,
    t1: number,
    t2: number,
    slant = 0,
    off = 0.0038,
  ) {
    patch(
      g,
      m.name,
      m,
      46,
      13,
      (u, v) => {
        const t = mix(t2, t1, v)
        const x = mix(x1, x2, s === 1 ? u : 1 - u) + v * slant
        return hull(x, t, s).add(V(0, off, s * off))
      },
      s < 0,
    )
  }
  const n = numberBoard(false)
  ink(body, n, 0.426, 0.693, 0.411, 0.566, -0.039)
  ink(race, numberBoard(true), 0.407, 0.761, 0.373, 0.609, -0.018, 0.008)
  const kodo = label('Kodo', 640, 390, (c) => {
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.font = 'italic 900 96px Arial'
    c.fillText('K O D O', 310, 211)
    c.font = 'bold 38px Arial'
    c.fillText('SOUL OF MOTION', 310, 273)
  })
  ink(plain, kodo, 0.753, 0.998, 0.741, 0.914, -0.018)
  ink(soul, kodo, 0.753, 0.998, 0.741, 0.914, -0.018)
  const word = sponsor()
  ink(race, word, -1.03, -0.144, 0.672, 0.831, -0.097, 0.006)
  const mazdaspeed = wordmark('Performance', 'MAZDASPEED', '#fff')
  ink(soul, mazdaspeed, -1.003, -0.287, 0.699, 0.785, -0.027, 0.005)
  const pilot = label('Equipe • drivers', 1024, 180, (c) => {
    c.textAlign = 'left'
    c.font = 'italic bold 67px Arial'
    for (const [i, name] of ['I. MAEDA', 'D. JENKINS'].entries()) {
      c.fillStyle = 'white'
      c.fillRect(80, 10 + i * 85, 129, 72)
      if (i === 0) {
        c.fillStyle = '#dd1736'
        c.beginPath()
        c.arc(144, 47, 25, 0, 2 * PI)
        c.fill()
      } else {
        c.fillStyle = '#141768'
        c.fillRect(80, 95, 129, 72)
        c.fillStyle = '#fff'
        c.fillRect(80, 121, 129, 19)
        c.fillRect(134, 95, 20, 72)
        c.fillStyle = '#ed0b2c'
        c.fillRect(80, 126, 129, 10)
        c.fillRect(139, 95, 10, 72)
      }
      c.fillStyle = '#343238'
      c.fillText(name, 241, 72 + 85 * i)
    }
  })
  ink(plain, pilot, -0.855, -0.337, 0.406, 0.479)
  const fuel = label('Fuel valve', 512, 512, (c) => {
    c.translate(256, 256)
    for (const [r, col] of [
      [229, '#1b191c'],
      [221, '#e21a24'],
      [197, '#ddd'],
      [186, '#262527'],
      [142, '#111'],
      [121, '#b3b4b5'],
      [110, '#121318'],
    ] as const) {
      c.fillStyle = col
      c.beginPath()
      c.arc(0, 0, r, 0, PI * 2)
      c.fill()
    }
    for (let i = 0; i < 12; i++) {
      c.rotate(PI / 6)
      c.fillStyle = '#9b9b9a'
      c.fillRect(-7, -174, 14, 17)
    }
  })
  ink(body, fuel, 0.239, 0.416, 0.399, 0.555, -0.028, 0.009)
  const fuelLabel = wordmark('Fuel', 'FUEL', '#e31932')
  ink(body, fuelLabel, 0.254, 0.335, 0.382, 0.41)
  const noseWord = wordmark('787 • sponsor', 'CHARGE', '#fff')
  ink(raceNose, noseWord, NOSE + 0.029, SCUTTLE - 0.03, 0.238, 0.314)
  const tag = wordmark('rotor', 'ROTARY POWER', '#e1e4e7')
  ink(race, tag, 0.794, 1.04, 0.783, 0.858)
  const roof = group(canopy, 'Apex stripe', true)
  const deck = group(engine, 'Engine stripe', true)
  for (const [g, x0, x1, t] of [
    [roof, -0.569, 0.136, 0.142],
    [deck, 0.248, 1.511, 0.15],
  ] as const) {
    for (const k of [0, 1, 2]) {
      const col = ['#107447', '#fff', '#ed1930'][k]
      const m = wordmark('Tricolor', ' ', col)
      m.map = null
      m.color.set(col)
      ink(g, m, x0, x1, t + 0.012 * k, t + 0.012 * k + 0.009)
    }
  }
  return (style: Style) => {
    const green = style === 'renown'
    race.visible = raceNose.visible = roof.visible = deck.visible = green
    plain.visible = style === 'plain'
    soul.visible = style === 'soul'
    n.visible = !green
    n.color.set(style === 'plain' ? 0x333537 : 0xf3d691)
    kodo.color.set(style === 'plain' ? 0x222328 : f.orange.color)
  }
}
