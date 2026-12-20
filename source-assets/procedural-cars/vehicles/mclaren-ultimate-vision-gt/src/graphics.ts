import * as T from 'three'
import type { Style } from './car'
import { Finish, V, patch, mix, PI } from './geometry'
import { group, label } from './surfaces'
import { bubble, SCUTTLE, BOW, AFT } from './profile'

type Field = (u: number, t: number, s: number) => T.Vector3
// Hand-drawn stencil numerals stay sharp when the model is exported to glTF.
function getRacingNumber(mode: Style) {
  return label('McLaren • race number', 576, 400, (c) => {
    if (mode === 'gulf') {
      c.fillStyle = '#f6f6ef'
      c.beginPath()
      c.ellipse(288, 200, 195, 195, 0, 0, 2 * PI)
      c.fill()
      c.strokeStyle = '#0a1a32'
      c.lineWidth = 9
      c.stroke()
      c.fillStyle = '#0a1a32'
      c.font = 'italic 900 333px Arial'
      c.textAlign = 'center'
      c.fillText('4', 272, 314)
      return
    }
    c.fillStyle = mode === 'noir' ? '#fe0921' : '#ffad08'
    c.transform(1, 0, -0.075, 1, 36, 0)
    const path = new Path2D(
      'M 16 14 H 304 V 382 H 25 V 321 H 233 V 236 H16 Z M 85 73 V 177 H233 V73 Z M 354 14 H497 V382 H428 V76 H354 Z',
    )
    c.fill(path, 'evenodd')
  })
}
function mark() {
  return label('McLaren • visor', 1024, 160, (c) => {
    c.fillStyle = '#f9fbfd'
    c.textAlign = 'left'
    c.font = 'italic 900 154px Arial'
    c.save()
    c.scale(872 / c.measureText('McLaren').width, 1)
    c.fillText('McLaren', 0, 138)
    c.restore()
    c.fill(new Path2D('M 777 46 Q 909 -2 981 14 Q 1044 31 909 125 Q 959 28 777 46'))
  })
}
function gulfBadge() {
  return label('Gulf • roundel', 384, 384, (c) => {
    c.fillStyle = '#ff6503'
    c.strokeStyle = 'white'
    c.lineWidth = 19
    c.beginPath()
    c.arc(192, 192, 169, 0, PI * 2)
    c.fill()
    c.stroke()
    c.fillStyle = 'white'
    c.fillRect(1, 119, 382, 146)
    c.fillStyle = '#072756'
    c.font = '900 160px Arial'
    c.textAlign = 'center'
    c.fillText('Gulf', 186, 249)
  })
}
export function createGraphics(
  g: T.Group,
  nose: T.Group,
  cab: T.Group,
  rear: T.Group,
  f: Finish,
  field: Field,
) {
  const visor = mark()
  patch(cab, 'Visor logo', visor, 54, 9, (u, v) => {
    const a = 2 * u - 1
    return bubble(mix(-0.765, -0.672, v), Math.abs(a) * 0.291, Math.sign(a)).add(V(0, 0.0035, 0))
  })
  const gulf = group(g, 'Heritage • badges', true)
  const bridge = group(nose, 'Heritage • nose stripe', true)
  const engine = group(rear, 'Heritage • bonnet stripe', true)
  const brow = group(cab, 'Heritage • visor', true)
  const logos = gulfBadge()
  for (const s of [-1, 1]) {
    patch(gulf, 'Gulf • sill', logos, 23, 14, (u, v) => {
      let t = mix(0.092, 0.92, v)
      const x = -0.158 + 0.21 * (s > 0 ? u : 1 - u)
      for (let i = 0; i < 5; i++) {
        const r = (x + 1.259 - 0.42 * t) / (2.013 - 0.293 * t),
          b = Math.sin(PI * r)
        t =
          1 -
          (0.485 - 0.043 * b + 0.033 * r - (0.204 + 0.146 * v)) /
            (0.203 + 0.052 * (1 - r) + 0.073 * b)
      }
      const turn = (x - (-1.259 + 0.42 * t)) / (2.013 - 0.293 * t)
      const q = Math.sin(PI * turn)
      const z =
        0.423 +
        0.061 * turn +
        0.041 * (1 - q) +
        (0.35 - 0.134 * turn) * (1 - t) ** 2 +
        0.106 * q * (1 - t) ** 4
      const y =
        0.485 - 0.043 * q + 0.033 * turn - (1 - t) * (0.203 + 0.052 * (1 - turn) + 0.073 * q)
      return V(x, y, s * (z + 0.004))
    })
    for (const [from, to, mat] of [
      [0, 0.142, f.orange],
      [0.154, 0.171, f.paint],
    ] as const) {
      patch(bridge, 'Gulf stripe', mat, 32, 10, (u, v) =>
        field(u, mix(from, to, v), s).add(V(0, 0.0024, 0)),
      )
      patch(engine, 'Deck stripe', mat, 73, 10, (u, v) =>
        bubble(mix(BOW, AFT, u), mix(from, to, v), s).add(V(0, 0.003, 0)),
      )
      patch(brow, 'Visor edging', mat, 43, 5, (u, v) =>
        bubble(mix(SCUTTLE + 0.034, 0.25, u), 0.931 + 0.28 * mix(from, to, v), s).add(
          V(0, 0.001, s * 0.003),
        ),
      )
    }
  }
  const ids = (['plain', 'gulf', 'noir'] as const).map((style) => {
    const root = group(nose, 'Race ID • ' + style, true)
    const badge = getRacingNumber(style)
    patch(root, 'Number', badge, 34, 27, (u, v) => {
      const a = u - 0.5,
        b = v - 0.5
      return field(0.533 + 0.589 * b + 0.19 * a, 0.358 + 0.418 * a - 0.137 * b, 1).add(
        V(0, 0.004, 0),
      )
    })
    return { style, root }
  })
  return (mode: Style) => {
    for (const obj of [gulf, bridge, engine, brow]) obj.visible = mode === 'gulf'
    for (const n of ids) n.root.visible = n.style === mode
  }
}
