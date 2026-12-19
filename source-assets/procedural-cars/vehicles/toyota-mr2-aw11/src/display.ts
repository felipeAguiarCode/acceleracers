import * as T from 'three'
import { smooth } from './geometry'
import type { buildMR2 } from './car'

type MR2 = ReturnType<typeof buildMR2>
// Sample the viewer's own articulated parts and preserve the current pose.
export function getDisplayAnimation(
  model: MR2,
  root: T.Group,
  doors: number,
  lid: number,
  trunk: number,
  lights: number,
) {
  const channels = ['Door_L', 'Door_R', 'Engine_lid', 'Trunk', 'Pod_L', 'Pod_R'].map((name) => ({
    source: model.car.getObjectByName(name)!,
    target: root.getObjectByName(name)!,
    data: [] as number[],
  }))
  const times: number[] = []
  try {
    for (let i = 0; i <= 240; i++) {
      const t = i / 30
      times.push(t)
      model.setPods(smooth(0.12, 0.71, t) - smooth(7.27, 7.88, t))
      model.openDoors(smooth(0.7, 1.91, t) - smooth(6.16, 7.24, t))
      model.openHood(smooth(1.69, 2.67, t) - smooth(5.27, 6.09, t))
      model.openTrunk(smooth(2.37, 3.23, t) - smooth(4.71, 5.48, t))
      for (const item of channels) item.data.push(...item.source.quaternion.toArray())
    }
  } finally {
    model.setPods(lights)
    model.openDoors(doors)
    model.openHood(lid)
    model.openTrunk(trunk)
  }
  const tracks = channels.map(
    (item) => new T.QuaternionKeyframeTrack(item.target.uuid + '.quaternion', times, item.data),
  )
  return new T.AnimationClip('AW11 • Pop-up headlights and body panels', 8, tracks).optimize()
}
