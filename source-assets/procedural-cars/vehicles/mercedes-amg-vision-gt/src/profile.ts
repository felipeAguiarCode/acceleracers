import { V, mix, bell, smooth, spline, clamp } from './geometry'

// Longitudinal stations. The shoulder and the centre of the bonnet have independent crowns.
const stations = [
  // x       centre  y530  crest   hip     width   skirt
  [-2.028, 0.669, 0.69, 0.75, 0.648, 0.98, 0.936],
  [-1.91, 0.694, 0.706, 0.805, 0.767, 0.991, 0.952],
  [-1.79, 0.719, 0.729, 0.857, 0.831, 1.001, 0.96],
  [-1.59, 0.748, 0.757, 0.899, 0.872, 1.007, 0.963],
  [-1.399, 0.763, 0.758, 0.889, 0.854, 1.004, 0.957],
  [-1.2, 0.775, 0.761, 0.834, 0.773, 0.978, 0.95],
  [-1.014, 0.782, 0.766, 0.798, 0.745, 0.932, 0.924],
  [-0.749, 0.787, 0.769, 0.789, 0.738, 0.902, 0.903],
  [-0.38, 0.786, 0.773, 0.786, 0.736, 0.895, 0.904],
  [0, 0.789, 0.778, 0.795, 0.753, 0.898, 0.91],
  [0.45, 0.811, 0.785, 0.811, 0.766, 0.914, 0.922],
  [0.655, 0.823, 0.799, 0.834, 0.789, 0.949, 0.945],
  [0.91, 0.837, 0.834, 0.891, 0.845, 0.984, 0.965],
  [1.15, 0.843, 0.859, 0.931, 0.892, 1.011, 0.971],
  [1.32, 0.845, 0.867, 0.939, 0.904, 1.014, 0.973],
  [1.53, 0.839, 0.833, 0.895, 0.847, 1.004, 0.968],
  [1.68, 0.824, 0.799, 0.823, 0.769, 0.991, 0.953],
  [1.785, 0.803, 0.773, 0.775, 0.709, 0.97, 0.91],
]
export const FRONT = -2.028,
  REAR = 1.785
function controls(x: number) {
  const y = spline(stations, x),
    mid = spline(stations, x, 2),
    crest = spline(stations, x, 3)
  const hip = spline(stations, x, 4),
    width = spline(stations, x, 5),
    skirt = spline(stations, x, 6)
  const swell = clamp(bell(x, -1.58, 0.352) + bell(x, 1.315, 0.384))
  const waist = smooth(-1.42, -0.953, x) * smooth(1.11, 0.62, x)
  const back = smooth(1.46, 1.785, x)
  const ridge = 0.305 + 0.019 * smooth(-1.33, -0.831, x) - 0.02 * smooth(0.548, 0.913, x)
  return [
    [0, y, 0],
    [0.17, mix(y, mid, 0.335), 0.28],
    [0.269, mix(y, mid, 0.764), 0.443],
    [0.32, mid, 0.53],
    [0.38, mix(mid, crest, 0.392), 0.658],
    [0.422, mix(mid, crest, 0.888), 0.744],
    [0.45, crest, 0.785 + swell * 0.056 - waist * 0.021],
    [
      0.473,
      mix(crest, hip, 0.26),
      mix(0.785 + swell * 0.056 - waist * 0.021, width - 0.056 + 0.024 * swell, 0.57),
    ],
    [0.5, hip, width - 0.056 + 0.024 * swell],
    [0.539, mix(hip, 0.491 + 0.08 * back, 0.21 - 0.145 * swell), width - 0.014 + 0.009 * swell],
    [0.57, mix(hip, 0.491 + 0.08 * back, 0.519 - 0.31 * swell), width - 0.002],
    [0.6, mix(hip, 0.47 + 0.08 * back, 0.975 - 0.378 * swell), width],
    [0.662, 0.399 + 0.017 * back, width - 0.013 - 0.011 * waist + 0.015 * swell],
    [0.71, 0.349 + 0.027 * back, width - 0.024 - 0.036 * waist + 0.019 * swell],
    [
      0.75,
      ridge - 0.029 + 0.043 * back,
      width - 0.038 - 0.055 * waist + 0.032 * swell - 0.02 * back,
    ],
    [0.773, 0.239, width - 0.039 - 0.05 * waist + 0.026 * swell - 0.012 * back],
    [0.798, 0.198, width - 0.03 - 0.004 * waist + 0.017 * swell],
    [0.82, 0.172, mix(skirt, width, 0.66) - 0.006],
    [0.85, 0.135, skirt + 0.023 + 0.01 * back],
    [0.89, 0.111, skirt + 0.023],
    [0.93, 0.096, skirt + 0.016],
    [1, 0.085, skirt],
  ]
}
let last = Number.NaN
let row: number[][] = []
function getRow(x: number) {
  if (x !== last) {
    last = x
    row = controls(x)
  }
  return row
}
export function section(x: number, t: number, s: number) {
  const r = getRow(x)
  return V(x, spline(r, t, 1), s * spline(r, t, 2))
}
export function lineT(x: number, z: number) {
  const r = getRow(x)
  let a = 0,
    b = 0.6
  for (let i = 0; i < 18; i++) {
    const c = (a + b) / 2
    if (spline(r, c, 2) > Math.abs(z)) b = c
    else a = c
  }
  return (a + b) / 2
}
export function sideT(x: number, y: number) {
  const r = getRow(x)
  let a = 0.45,
    b = 1
  for (let i = 0; i < 18; i++) {
    const c = (a + b) / 2
    if (spline(r, c, 1) > y) a = c
    else b = c
  }
  return (a + b) / 2
}
export const top = (x: number, z: number) => section(x, lineT(x, z), z < 0 ? -1 : 1)
