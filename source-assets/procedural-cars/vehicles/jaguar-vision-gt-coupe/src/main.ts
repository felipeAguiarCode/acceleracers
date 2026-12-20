import { Group, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ViewerContext } from '../../../shared/types';

export const meta = { lights: false };
const skins = ['original', 'british', 'heritage'] as const;
const corners = ['FL', 'FR', 'RL', 'RR'];
const paintNames = ['Satin Silver', 'British Racing Green', 'Heritage • royal purple'];
let library: Map<string, Group> | undefined;
let loading: Promise<void> | undefined;

export function prepare() {
  if (library) return Promise.resolve();
  loading ??= (async () => {
    const url = new URL('assets/cars/jaguar-vision-gt-coupe.glb.gz', document.baseURI);
    const response = await fetch(url);
    if (!response.ok || !response.body) throw Error('Jaguar: arquivo de carro indisponível');
    const binary = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const { scenes } = await new GLTFLoader().parseAsync(binary, '');
    library = new Map(scenes.map(scene => [scene.name, scene]));
  })().finally(() => { loading = undefined; });
  return loading;
}

export function release() { library = undefined; }

type Pose = { translation?: [number, number, number]; rotation?: [number, number, number, number]; scale?: [number, number, number] };

function animate(node: Object3D) {
  const authored = node.userData.showroomPose as Pose;
  const position = node.position.clone();
  const target = authored.translation ? new Vector3(...authored.translation) : position;
  const rotation = node.quaternion.clone();
  const turned = authored.rotation ? new Quaternion(...authored.rotation) : rotation;
  const scale = node.scale.clone();
  const scaled = authored.scale ? new Vector3(...authored.scale) : scale;
  return (amount: number) => {
    node.position.lerpVectors(position, target, amount);
    node.quaternion.slerpQuaternions(rotation, turned, amount);
    node.scale.lerpVectors(scale, scaled, amount);
  };
}

function makeSkin(template: Group, paintName: string) {
  const body = template.clone(true);
  const materials = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  const cloneMaterial = (material: MeshStandardMaterial) => {
    let copy = materials.get(material);
    if (!copy) { copy = material.clone(); materials.set(material, copy); }
    return copy;
  };
  body.traverse(object => {
    if (typeof object.userData.name === 'string') object.name = object.userData.name;
    if (!(object instanceof Mesh)) return;
    object.material = Array.isArray(object.material) ? object.material.map(cloneMaterial) : cloneMaterial(object.material);
  });
  const style = [...materials.values()];
  const paint = style.find(material => material.name === paintName)!;
  const wheels = corners.map(corner => {
    const hub = body.getObjectByName('Hub_' + corner)!;
    const wheel = hub.getObjectByName('Wheel_' + corner)!;
    hub.removeFromParent();
    wheel.removeFromParent();
    wheel.name = corner + ' · tire and rim';
    hub.name = corner + ' · caliper';
    return { hub, wheel, position: hub.position.clone(), rotation: hub.quaternion.clone() };
  });
  const moving = (names: string[]) => names.map(name => animate(body.getObjectByName(name)!));
  const windows = ['CanopyGlass_L', 'CanopyGlass_R'].map(name => {
    const glass = body.getObjectByName(name)!;
    const high = glass.position.y;
    return (amount: number) => { glass.position.y = high - .245 * amount; glass.visible = amount < .996; };
  });
  return { body, paint, wheels, glass: windows,
    doors: moving(['Canopy']), hood: moving(['FrontCover']), trunk: moving(['RearCover']),
    spoiler: moving(['ActiveSpoiler']), intakes: moving(['Blade_L', 'Blade_R', 'Ram_L', 'Ram_R']),
    beams: style.filter(material => material.name === 'Matrix • emitter'),
    positionLights: style.filter(material => material.name === 'Daylight • phosphor'),
    tails: style.filter(material => material.name === 'Rear • laser ribbon' || material.name === 'Rear • micro LED'),
  };
}

export default function jaguar() {
  return {
    id: 'jaguar-vision-gt-coupe',
    paints: [{ label: 'Satin Silver', swatch: '#bfc3cb' }],
    build(viewer: ViewerContext) {
      const car = new Group();
      const styles = skins.map((skin, index) => {
        const scene = library?.get(skin);
        if (!scene) throw Error('Jaguar: skin indisponível ' + skin);
        return makeSkin(scene, paintNames[index]);
      });
      let active = styles[0];
      let low = false, high = false, day = false, brake = false;
      const parts = ['doors', 'hood', 'trunk', 'spoiler', 'intakes', 'glass'] as const;
      const amounts = { doors: 0, hood: 0, trunk: 0, spoiler: 0, intakes: 0, glass: 0 };
      const hubs = corners.map((corner, index) => {
        const hub = new Group();
        const spin = new Group();
        const fixed = new Group();
        hub.name = 'Hub_' + corner;
        spin.name = 'Wheel_' + corner;
        hub.position.copy(active.wheels[index].position);
        hub.quaternion.copy(active.wheels[index].rotation);
        hub.add(spin, fixed);
        car.add(hub);
        return { hub, spin, fixed };
      });

      function updateLights() {
        for (const mat of active.beams) mat.emissiveIntensity = high ? 6.1 : low ? 3.8 : .212;
        for (const mat of active.positionLights) mat.emissiveIntensity = low || high || day ? 2.51 : .24;
        for (const mat of active.tails) mat.emissiveIntensity = brake ? 5.1 : low || high || day ? 1.14 : .18;
      }

      function setSkin(skin: string) {
        car.remove(active.body);
        active = styles[Math.max(0, skins.findIndex(style => style === skin))];
        car.add(active.body);
        hubs.forEach(({ spin, fixed }, index) => {
          const { wheel, hub } = active.wheels[index];
          hub.position.set(0, 0, 0);
          hub.quaternion.identity();
          spin.clear().add(wheel);
          fixed.clear().add(hub);
        });
        for (const part of parts) active[part].forEach(apply => apply(amounts[part]));
        updateLights();
        return 0;
      }

      setSkin('original');
      const setupParts = parts.map(part => ({
        button: part === 'glass' ? 'windows' : part,
        key: '', duration: part === 'glass' ? 430 : 880,
        set(amount: number) { amounts[part] = amount; active[part].forEach(apply => apply(amount)); },
      }));
      return {
        car, paint: active.paint, parts: setupParts, setSkin,
        rig: { steer(steer: number) { hubs.slice(0, 2).forEach(({ hub }) => { hub.rotation.y = steer * .29; }); } },
        lights(on: boolean, braking: boolean) { low = on; brake = braking; updateLights(); },
        lampModes: () => ({ low, high, fog: false }),
        actions: [
          { button: 'display', run() {
            const planes = ['doors', 'hood', 'trunk', 'spoiler', 'intakes'];
            const open = !planes.every(part => viewer.isOpen(part));
            planes.forEach(part => viewer.setPart(part, open));
          } },
          { button: 'highBeams', run() { high = !high; updateLights(); } },
          { button: 'dayLights', run() { day = !day; updateLights(); } },
        ],
      };
    },
  };
}
