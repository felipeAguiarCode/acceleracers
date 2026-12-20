import * as T from 'three'
import { mat, oval, patch, PI, spline, sweep, V } from './geometry'
import { label } from './surfaces'

// Two distinct Mazda marks. The lettering is a set of drawn contours on a
// transparent base so that the paint is visible through the counters.
export function mazdaType() {
  const shapes = [
    'M0 100 7 1H199Q250 1 250 38L248 100H197L198 39Q198 30 182 30H157L152 100H101L106 30H57L52 100Z',
    'M260 1H385Q429 1 429 32V77L575 1H719Q798 1 798 51Q798 100 721 100H608V23L456 100H297Q248 100 248 70Q248 40 295 40H377Q377 27 359 27H258Z M377 62H314C295 62 295 75 314 75H377Z M661 26V74H706Q741 74 741 50Q741 26 706 26Z',
    'M442 0H551L497 25H442Z M590 100H472L527 74H589Z',
    'M802 1H917Q963 1 969 35L976 100H848Q792 100 792 68Q792 39 838 39H916Q916 27 899 27H804Z M919 62H862C843 62 843 75 862 75H920Z',
  ]
  return label('Mazda • wordmark', 2048, 256, (c) => {
    c.translate(48, 28)
    c.scale(2, 2)
    c.fillStyle = '#fff'
    for (const shape of shapes) c.fill(new Path2D(shape), 'evenodd')
  })
}

export function mazdaCrest(parent: T.Object3D, x: number, y: number) {
  const polished = mat(0xd6dfec, 0.81, 0.16)
  polished.name = 'Mazda • silver'
  const black = mat(0x050508, 0.44, 0.255)
  oval(parent, 'Grille • enamel', black, V(x + 0.007, y, 0), 0.011, 0.045, 0.057, 36)
  const arc = (a: number) => {
    const sin = Math.sin(a),
      cos = Math.cos(a)
    return V(x, y + 0.0437 * sin * (1 + 0.093 * cos * cos), 0.054 * cos * (1 + 0.142 * sin * sin))
  }
  const ring = (u: number, v: number) => {
    const p = arc(u * 2 * PI),
      a = 2 * PI * v
    const outward = p
      .clone()
      .sub(V(x, y, 0))
      .normalize()
    return p
      .addScaledVector(outward, 0.0038 * Math.cos(a))
      .add(V(0.0046 * Math.sin(a) - 0.005, 0, 0))
  }
  patch(parent, 'Mazda • oval', polished, 58, 10, ring)
  const shape = [
    [0, -0.009],
    [0.22, 0.001],
    [0.46, 0.011],
    [0.8, 0.02],
    [1, 0.027],
  ]
  for (const s of [-1, 1]) {
    const ribbon = (u: number, v: number) => {
      const lower = spline(shape, u, 1) - 0.015 * (1 - u * 0.78)
      const d = 0.015 * (1 - u * 0.78) * v
      return V(x - 0.0056 - 0.004 * Math.sin(v * PI), y + lower + d, s * u * 0.047)
    }
    patch(parent, 'Mazda • wing', polished, 24, 7, ribbon)
    sweep(parent, 'Mazda • fold', polished, 0.0012, (t) => ribbon(t, 1), 24)
    sweep(parent, 'Mazda • inner edge', black, 0.0013, (t) => ribbon(t, 0), 24)
  }
}
