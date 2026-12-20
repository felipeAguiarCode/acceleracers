import * as T from 'three'
import { smooth } from './geometry'
import type { buildCharger } from './car'

type Charger = ReturnType<typeof buildCharger>
// Sample the four hinges and the articulated hood arms and the concealed headlights.
// Restore all transforms before the renderer gets its next frame.
export function getDisplayAnimation(
  model: Charger,
  root: T.Group,
  doors: number,
  lid: number,
  trunk: number,
  lamps: number,
) {
  const hinges = ['Door_L', 'Door_R', 'Hood', 'Trunk']
  const arms = ['Hinge_L_front', 'Hinge_R_front', 'Hinge_L_rear', 'Hinge_R_rear']
  const masks = ['Headlamp_L', 'Headlamp_R'].filter((name) => root.getObjectByName(name)?.visible)
  const channels = [...hinges, ...arms, ...masks].map((name) => ({
    source: model.car.getObjectByName(name)!,
    target: root.getObjectByName(name)!,
    quaternion: [] as number[],
    position: [] as number[],
    scale: [] as number[],
  }))
  const times: number[] = []
  try {
    for (let i = 0; i <= 240; i++) {
      const t = i / 30
      times.push(t)
      model.popUp(smooth(0.4, 1.12, t) - smooth(6.89, 7.63, t))
      model.openDoors(smooth(0.18, 1.47, t) - smooth(6.46, 7.85, t))
      model.openHood(smooth(1.69, 2.67, t) - smooth(5.27, 6.09, t))
      model.openTrunk(smooth(2.37, 3.23, t) - smooth(4.71, 5.48, t))
      for (const ch of channels) {
        ch.quaternion.push(...ch.source.quaternion.toArray())
        ch.position.push(...ch.source.position.toArray())
        ch.scale.push(...ch.source.scale.toArray())
      }
    }
  } finally {
    model.popUp(lamps)
    model.openDoors(doors)
    model.openHood(lid)
    model.openTrunk(trunk)
  }
  const tracks: T.KeyframeTrack[] = []
  for (const ch of channels) {
    const id = ch.target.uuid
    tracks.push(new T.QuaternionKeyframeTrack(id + '.quaternion', times, ch.quaternion))
    if (arms.includes(ch.source.name))
      tracks.push(new T.VectorKeyframeTrack(id + '.scale', times, ch.scale))
    if (!hinges.includes(ch.source.name))
      tracks.push(new T.VectorKeyframeTrack(id + '.position', times, ch.position))
  }
  return new T.AnimationClip('Dodge Charger R/T', 8, tracks).optimize()
}
