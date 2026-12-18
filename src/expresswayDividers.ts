import type { CircuitConfig } from './circuits';
import type { RoadObstacle } from './obstacles';
import { createFlatSample } from './track';
import { createRoadClearance } from './world/clearance';

export const DIVIDER_MODEL = 'Expressway separation barrier';
const LENGTH = 72;
const WIDTH = .54;
const planned = new WeakMap<CircuitConfig, readonly RoadObstacle[]>();

/** Leave a whole lane on both sides of each divider. Keep the road and the physics chord aligned. */
export function expresswayDividers(circuit: CircuitConfig): readonly RoadObstacle[] {
  if (!/^(highway|underground|c1-inner|shiosai|wangan-|yokohane-|hanshin-|kasumi-|aonami-)/.test(circuit.id) || circuit.lanes.length < 3) return [];
  let obstacles = planned.get(circuit);
  if (!obstacles) {
    obstacles = planDividers(circuit);
    planned.set(circuit, obstacles);
  }
  return obstacles;
}

function planDividers(circuit: CircuitConfig): RoadObstacle[] {
  const track = circuit.track();
  const distances = [0.21, 0.48, 0.75];
  const dividers: RoadObstacle[] = [];
  const { length } = circuit.profile;
  const stacked = track.multilevel ? createRoadClearance(circuit.profile.roadHalfWidth, track, track.start, track.end) : null;
  const sample = createFlatSample();
  for (const [index, fraction] of distances.entries()) {
    const first = Math.round(length * fraction / 16) * 16;
    // Prefer an existing straight near the chosen quarter of the race, away from portals and checkpoints.
    for (let offset = 0; offset <= 480; offset += 16) {
      const centre = first + (index === 1 ? -offset : offset);
      const start = centre - LENGTH / 2;
      const end = centre + LENGTH / 2;
      if (start < 450 || end > length - 350 ||
          circuit.stages.some(stage => Math.abs(stage.start - centre) < 180) ||
          circuit.obstacles?.some(obstacle => obstacle.end > start - 110 && obstacle.start < end + 110) ||
          circuit.tunnels.some(tunnel => [tunnel.start, tunnel.end].some(portal => Math.abs(portal - centre) < 160))) continue;
      const heading = track.heading(centre);
      const stations = [start - 30, start, centre, end, end + 30];
      if (stations.some(station => Math.abs(track.heading(station) - heading) > .007 || Math.abs(track.grade(station)) > .055)) continue;
      const middle = Math.floor((circuit.lanes.length - 1) / 2);
      const lane = circuit.lanes.length >= 5 ? middle + (index % 2 ? -1 : 1) : index % 2;
      const lateral = (circuit.lanes[lane] + circuit.lanes[lane + 1]) / 2;
      if (circuit.lanes[lane + 1] - circuit.lanes[lane] < 3.1) continue;
      if (stacked && stations.some(station => {
        track.sampleInto(station, sample);
        const x = sample.x - Math.cos(sample.heading) * lateral;
        const z = sample.z + Math.sin(sample.heading) * lateral;
        return stacked.distance(x, z, [start - 170, end + 170]) < circuit.profile.roadHalfWidth + 2;
      })) continue;
      dividers.push({ start, end, lateral, halfWidth: WIDTH / 2, cars: 1, kind: 'divider', model: DIVIDER_MODEL });
      break;
    }
  }
  return dividers;
}
