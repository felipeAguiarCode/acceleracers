import { MeshStandardMaterial, type AnimationClip, type Group } from 'three';
import type { Paint, Part, ViewerContext } from '../shared/types';

type Finish = Paint & { finish: number; metal: number };
type Rig = {
  car: Group;
  finish?: { paint: MeshStandardMaterial };
  setPaint(rgb: number, metal: number, style?: string): void;
  setLivery?(on: boolean): void;
  setSportWheels(on: boolean): void;
  setWindows(amount: number): void;
  openDoors(amount: number): void;
  openHood(amount: number): void;
  openTrunk(amount: number): void;
  openPods?(amount: number): void;
  setPods?(amount: number): void;
  setPop?(amount: number): void;
  setRoof?(amount: number): void;
  setWing?(on: boolean): void;
  setScreen?(installed: boolean): void;
  lights(low: boolean, brake: boolean, high: boolean, fog: boolean): void;
  steer(input: number): void;
  setDisplay(rpm: number): void;
};

export function standaloneSpec<R extends Rig>(
  id: string, build: () => R,
  display: (model: R, root: Group, doors: number, hood: number, trunk: number, pods: number) => AnimationClip,
  beep: () => void, palette: Finish[],
) {
  return {
    id,
    paints: palette,
    build(viewer: ViewerContext) {
      const rig = build();
      let style = 'plain';
      let low = false;
      let brake = false;
      let high = false;
      let fog = false;
      let displayMode = 0;
      const applyLights = () => rig.lights(low || high, brake, high, fog);
      if (rig.setRoof) rig.setWindows(1);
      rig.setPop?.(1);
      const parts: Part[] = [
        { button: 'doors', key: 'd', duration: 900, set: rig.openDoors },
        { button: 'hood', key: 'o', duration: 850, set: amount => {
          rig.openHood(amount);
          if (amount === 0) viewer.setPart('engineScreen', false);
        } },
        { button: 'trunk', key: 'k', duration: 850, set: rig.openTrunk },
        { button: 'windows', key: 'g', duration: 520, initial: !!rig.setRoof, set: rig.setWindows },
        { button: 'rims', key: '', duration: 0, set: amount => rig.setSportWheels(!!amount) },
      ];
      const popUp = rig.openPods ?? rig.setPods ?? rig.setPop;
      if (popUp) parts.push({ button: 'pods', key: 'h', duration: rig.setPop ? 490 : 530, initial: !!rig.setPop, set: popUp, followLights: true, darkWhenClosed: true });
      if (rig.setRoof) parts.push({
        button: 'roof', key: 'j', duration: 1780, set: rig.setRoof,
        press: () => {
          const closed = !viewer.isOpen('roof');
          viewer.setPart('roof', closed);
          viewer.setPart('windows', !closed);
        },
      });
      if (rig.setWing) parts.push({ button: 'wing', key: 'j', duration: 0, initial: true, set: amount => rig.setWing!(!!amount) });
      if (rig.setScreen) parts.push({ button: 'engineScreen', key: 'u', duration: 0, set: amount => rig.setScreen!(!amount),
        press: () => {
          const remove = !viewer.isOpen('engineScreen');
          if (remove) viewer.setPart('hood', true);
          viewer.setPart('engineScreen', remove);
        },
      });
      let paint = rig.finish?.paint;
      if (!paint) rig.car.traverse(node => {
        const material = (node as { material?: unknown }).material;
        if (!paint && material instanceof MeshStandardMaterial && material.name === 'paint') paint = material;
      });
      paint ??= new MeshStandardMaterial();

      return {
        car: rig.car, paint, parts,
        rig: { steer: rig.steer, setDisplay: (rpm: number) => rig.setDisplay(displayMode && rpm <= 1000 ? 4200 : rpm) },
        lights(on: boolean, braking: boolean) { low = on; brake = braking; applyLights(); },
        lampModes: () => ({ low, high, fog: fog && !rig.setRoof && id !== 'ruf-scr-2025' }),
        actions: [
          { button: 'horn', run: beep },
          ...(id === 'nsx-na2-s-zero' ? [] : [
            { button: 'highBeams', run: () => { high = !high; if (high && popUp) viewer.setPart('pods', true); applyLights(); } },
            { button: rig.setRoof || id === 'ruf-scr-2025' ? 'dayLights' : 'fogLights', run: () => { fog = !fog; applyLights(); } },
          ]),
        ],
        controls: [{ id: 'dashboard', showOn: [], states: ['Normal', 'Giro do motor'], set: (state: number) => { displayMode = state; } }],
        setPaint(index: number) {
          const finish = palette[index];
          if (finish) rig.setPaint(finish.finish, finish.metal, style);
        },
        setSkin(skin: string) {
          const street = skin === 'original';
          style = rig.setLivery || street ? 'plain' : skin;
          rig.setLivery?.(!street);
          const sport = !street && (id !== 'ford-gt-2005');
          viewer.setPart('rims', sport);
          if (rig.setRoof && skin === 'spoon') {
            viewer.setPart('roof', true);
            viewer.setPart('windows', false);
          }
          if (id === 'nsx-na2-s-zero') {
            viewer.setPart('windows', !street);
            viewer.setPart('pods', !street);
          }
          high = false;
          fog = id === 'celica-st205' && !street;
          low = (id === 'celica-st205' || id === 'nsx-na2-s-zero') && !street;
          applyLights();
          return skin === 'stripes' ? 1 : rig.setLivery && !street ? 2 : 0;
        },
        animations(root: Group) {
          const amount = (part: string) => viewer.amount(part);
          return [display(rig, root, amount('doors'), amount('hood'), amount('trunk'), amount('pods'))];
        },
      };
    },
  };
}
