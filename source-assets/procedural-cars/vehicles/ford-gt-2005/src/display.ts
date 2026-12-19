import * as T from 'three'
import { smooth } from './geometry'
import type { buildGt } from './car'

type FordGt = ReturnType<typeof buildGt>
// Sample the four hinges and the two telescopic stays, including piston travel.
// Restore all transforms before the renderer gets its next frame.
export function getDisplayAnimation(
  model: FordGt,
  root: T.Group,
  doors: number,
  lid: number,
  trunk: number,
) {
  const hinges = ['Door_L', 'Door_R', 'Clamshell', 'FrontHood', 'Stay_L', 'Stay_R']
  const rams = ['Ram_L', 'Ram_R']
  const channels = [...hinges, ...rams].map((name) => ({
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
      model.openDoors(smooth(0.7, 1.91, t) - smooth(6.16, 7.24, t))
      model.openHood(smooth(1.69, 2.67, t) - smooth(5.27, 6.09, t))
      model.openTrunk(smooth(2.37, 3.23, t) - smooth(4.71, 5.48, t))
      for (const ch of channels) {
        ch.quaternion.push(...ch.source.quaternion.toArray())
        ch.position.push(...ch.source.position.toArray())
        ch.scale.push(...ch.source.scale.toArray())
      }
    }
  } finally {
    model.openDoors(doors)
    model.openHood(lid)
    model.openTrunk(trunk)
  }
  const tracks: T.KeyframeTrack[] = []
  for (const ch of channels) {
    const id = ch.target.uuid
    if (rams.includes(ch.source.name)) {
      tracks.push(
        new T.VectorKeyframeTrack(id + '.scale', times, ch.scale),
        new T.VectorKeyframeTrack(id + '.position', times, ch.position),
      )
    } else if (ch.source.name.startsWith('Door_')) {
      tracks.push(
        new T.VectorKeyframeTrack(id + '.position', times, ch.position),
        new T.QuaternionKeyframeTrack(id + '.quaternion', times, ch.quaternion),
      )
    } else tracks.push(new T.QuaternionKeyframeTrack(id + '.quaternion', times, ch.quaternion))
  }
  return new T.AnimationClip('Ford GT • 2005', 8, tracks).optimize()
}
