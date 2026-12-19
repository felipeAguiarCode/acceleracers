import * as T from 'three'
import { flank, hood } from './body'
import { type Finish, PI, V, mat, mix, patch, spline, tex } from './geometry'

// A single vector illustration is scaled for the two different enamel badges.
function drawHorse(c: CanvasRenderingContext2D) {
  const silhouette = new Path2D(`
    M36 19 L33 7 43 14 47 5 49 15 Q64 17 71 13
    L64 20 80 22 70 25 Q72 30 82 34 L75 35 85 46 78 44
    Q79 58 88 69 Q95 79 100 97 Q116 104 120 122
    C137 115 111 84 125 60 Q124 75 130 79 Q133 68 138 61
    Q133 75 141 92 L144 85 Q152 113 122 130
    C130 148 108 151 112 160 L124 167 Q132 170 127 178
    L121 184 117 194 108 192 111 185 117 182 120 174
    L99 166 Q98 161 101 156 L91 149 82 155 89 169 78 172
    Q64 169 54 174 L48 183 38 182 43 173 49 173 59 165
    L78 163 66 151 76 138 Q74 127 79 118
    Q71 106 60 100 L51 94 39 114 Q36 117 31 113 L19 94
    L12 99 5 96 11 85 24 86 36 102 43 86 Q40 82 41 78
    L26 81 15 66 8 70 2 67 6 58 18 57 31 70
    L47 64 Q53 52 49 42 L36 47 29 46 19 54 11 53 7 45
    L16 39 22 30 31 24 27 24 31 20 25 19 Z`)
  c.fillStyle = '#17140d'
  c.fill(silhouette)
  c.fillStyle = '#ffdb36'
  c.fill(
    new Path2D(`
    M26 32 L37 27 34 31Z M10 47 L16 45 13 49Z
    M41 39 Q61 24 61 57 Q57 34 41 39Z
    M54 74 Q74 57 65 90 Q68 65 54 74Z
    M76 105 Q89 113 87 124 L81 115 Z M87 125 Q101 107 113 130 Q103 116 87 125 Z
    M105 141 L98 157 101 143 Z`),
  )
}

function getEnamel(shield: boolean) {
  const enamel = mat(0xffffff, 0.06, 0.28)
  enamel.name = shield ? 'Scuderia shields' : 'Nose badge'
  enamel.alphaTest = 0.42
  enamel.map = tex(512, shield ? 600 : 960, (c) => {
    c.scale(2, 2)
    const outline = new Path2D()
    if (shield) {
      outline.moveTo(128, 8)
      outline.bezierCurveTo(77, 32, 31, -5, 8, 42)
      outline.bezierCurveTo(18, 171, 31, 236, 128, 292)
      outline.bezierCurveTo(225, 236, 238, 171, 248, 42)
      outline.bezierCurveTo(225, -5, 179, 32, 128, 8)
    } else outline.roundRect(7, 7, 242, 466, 11)
    outline.closePath()
    c.lineJoin = 'round'
    c.lineWidth = 14
    c.strokeStyle = '#c8c4b5'
    c.stroke(outline)
    c.fillStyle = '#ffcf10'
    c.fill(outline)
    c.save()
    c.clip(outline)
    for (const [i, ink] of ['#008542', '#fffcec', '#ec171c'].entries()) {
      c.fillStyle = ink
      c.fillRect(i * 85, 0, 86, shield ? 50 : 68)
    }
    c.restore()
    c.strokeStyle = '#191916'
    c.lineWidth = 7
    c.stroke(outline)
    c.textAlign = 'center'
    c.fillStyle = '#17140d'
    if (shield) {
      c.font = 'italic bold 36px serif'
      c.fillText('S      F', 128, 235)
      c.translate(66, 54)
      c.scale(0.83, 0.86)
    } else {
      c.font = 'bold 61px serif'
      c.fillText('Ferrari', 128, 452)
      c.fillRect(34, 408, 188, 4)
      c.translate(19, 88)
      c.scale(1.45, 1.56)
    }
    drawHorse(c)
  })
  return enamel
}

function createMirrors(body: T.Group, f: Finish) {
  const mirror = mat(0xa4bcd1, 0.97, 0.055)
  mirror.name = 'Rearview glass'
  // The stalk transitions from a wide foot to the inboard end of the fairing.
  // Each station is [t, x, y, |z|, chord radius, thickness radius].
  const stations = [
    [0, -0.629, 0.717, 0.78, 0.042, 0.022],
    [0.23, -0.622, 0.743, 0.807, 0.035, 0.019],
    [0.48, -0.599, 0.772, 0.828, 0.027, 0.014],
    [0.73, -0.574, 0.8, 0.86, 0.025, 0.022],
    [1, -0.554, 0.825, 0.898, 0.026, 0.034],
  ]
  const round = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.65)
  for (const side of [-1, 1]) {
    const flip = side < 0
    patch(
      body,
      'Swept mirror stalk',
      f.paint,
      24,
      16,
      (u, v) => {
        const thickness = Math.sin(u * PI * 2) * spline(stations, v, 5)
        return V(
          spline(stations, v, 1) + Math.cos(u * PI * 2) * spline(stations, v, 4),
          spline(stations, v, 2) + 0.75 * thickness,
          side * (spline(stations, v, 3) - 0.66 * thickness),
        )
      },
      flip,
    )
    const section = (u: number, r: number, depth: number) => {
      const y = round(Math.cos(2 * PI * u))
      const z = round(Math.sin(2 * PI * u))
      const lateral = 0.086 * r * z
      return V(
        -0.493 + lateral * 0.32 + depth,
        0.832 + r * (0.044 * y + 0.004 * z - 0.003 * z * z),
        side * (0.957 + lateral),
      )
    }
    patch(
      body,
      'Mirror cap',
      f.paint,
      40,
      15,
      (u, v) => {
        const a = (v * PI) / 2
        return section(u, Math.sin(a), -0.09 * Math.cos(a) - 0.003)
      },
      flip,
    )
    patch(
      body,
      'Rolled mirror lip',
      f.paint,
      40,
      7,
      (u, v) => section(u, 0.95 + 0.05 * Math.cos(PI * v), 0.004 * Math.sin(PI * v) - 0.003),
      flip,
    )
    patch(
      body,
      'Rubber gasket',
      f.seal,
      40,
      1,
      (u, v) => section(u, mix(0.9, 0.79, v), -0.003 - 0.005 * v),
      flip,
    )
    patch(
      body,
      'Rearview glass',
      mirror,
      40,
      6,
      (u, v) => section(u, 0.79 * (1 - v), -0.008 + 0.004 * v * (2 - v)),
      flip,
    )
  }
}

export function createDetails(body: T.Group, f: Finish) {
  const shield = getEnamel(true)
  for (const side of [-1, 1]) {
    patch(body, 'Fender shield', shield, 10, 12, (u, v) =>
      flank(-0.855 + side * 0.08 * (u - 0.5), 0.65 + 0.094 * (v - 0.5), side, 0.002),
    )
  }
  patch(body, 'Nose badge', getEnamel(false), 6, 10, (u, v) =>
    hood(-2.039 + 0.064 * (v - 0.5), 0.033 * (u - 0.5), 0.0015),
  )
  createMirrors(body, f)
}
