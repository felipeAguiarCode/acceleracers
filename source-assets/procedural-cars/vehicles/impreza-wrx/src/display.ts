import * as T from 'three'
import { smooth } from './geometry'
import type { buildWRX } from './car'

type Subaru = ReturnType<typeof buildWRX>
// Sample the six hinges and the four telescopic stays, including piston travel.
// Restore all transforms before the renderer gets its next frame.
export function getDisplayAnimation(
  model: Subaru,
  root: T.Group,
  doors: number,
  lid: number,
  trunk: number,
) {
  const hinges = [
    'Door_L',
    'Door_R',
    'RearDoor_L',
    'RearDoor_R',
    'Hood',
    'Trunk',
    'FrontStay_L',
    'FrontStay_R',
    'RearStay_L',
    'RearStay_R',
  ]
  const rams = ['FrontRam_L', 'FrontRam_R', 'RearRam_L', 'RearRam_R']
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
      tracks.push(new T.QuaternionKeyframeTrack(id + '.quaternion', times, ch.quaternion))
    }
  }
  return new T.AnimationClip('Impreza WRX STI • GDB', 8, tracks).optimize()
}
