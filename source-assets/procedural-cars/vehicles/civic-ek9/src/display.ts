import * as T from 'three'
import { smooth } from './geometry'
import type { buildCivic } from './car'

type Civic = ReturnType<typeof buildCivic>
// Sample the four hinges and the hood prop and the two tailgate struts.
// Restore all transforms before the renderer gets its next frame.
export function getDisplayAnimation(
  model: Civic,
  root: T.Group,
  doors: number,
  lid: number,
  trunk: number,
) {
  const hinges = ['Door_L', 'Door_R', 'Hood', 'Trunk', 'FrontStay', 'RearStay_L', 'RearStay_R']
  const rams = ['RearRam_L', 'RearRam_R']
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
    } else {
      if (ch.source.name === 'FrontStay')
        tracks.push(new T.VectorKeyframeTrack(id + '.position', times, ch.position))
      tracks.push(new T.QuaternionKeyframeTrack(id + '.quaternion', times, ch.quaternion))
    }
  }
  return new T.AnimationClip('Honda Civic Type R EK9', 8, tracks).optimize()
}
