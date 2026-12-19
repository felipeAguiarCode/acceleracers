import * as T from 'three'
import { smooth } from './geometry'
import type { buildNsx } from './car'

type Nsx = ReturnType<typeof buildNsx>
// Sample the six hinges and the two telescopic stays, including piston travel.
// Restore all transforms before the renderer gets its next frame.
export function getDisplayAnimation(
  model: Nsx,
  root: T.Group,
  doors: number,
  lid: number,
  trunk: number,
  lights: number,
) {
  const hinges = [
    'Door_L',
    'Door_R',
    'EngineHatch',
    'Trunk',
    'PopUp_L',
    'PopUp_R',
    'Stay_L',
    'Stay_R',
  ]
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
      model.setPods(smooth(0.12, 0.7, t) - smooth(7.27, 7.88, t))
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
    model.setPods(lights)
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
    } else tracks.push(new T.QuaternionKeyframeTrack(id + '.quaternion', times, ch.quaternion))
  }
  return new T.AnimationClip('NSX Type S-Zero • 1997', 8, tracks).optimize()
}
