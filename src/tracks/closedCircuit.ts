import type { Vector3 } from 'three';
import { createFlatSample, type FlatSample, type Track } from '../track';

export const RACE_LAPS = 3;
export const raceLap = (distance: number, lapLength: number) =>
  Math.min(RACE_LAPS, Math.max(1, Math.floor(distance / lapLength) + 1));

/** The table samples one lap at metre intervals and repeats its first point at the timing line. */
export function closedCircuit(points: Vector3[], height: (s: number, x: number, z: number) => number): Track {
  const length = points.length - 1;
  const wrap = (s: number) => ((s % length) + length) % length;
  const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const headings: number[] = [];
  for (let i = 0; i <= length; i++) {
    const a = points[wrap(i - 1)], b = points[wrap(i + 1)];
    const h = Math.atan2(b.x - a.x, b.z - a.z);
    headings.push(i ? headings[i - 1] + angle(h - headings[i - 1]) : h);
  }
  function heading(s: number): number {
    const u = wrap(s), i = Math.floor(u);
    return headings[i] + (headings[i + 1] - headings[i]) * (u - i)
      + Math.floor(s / length) * (headings[length] - headings[0]);
  }
  function coord(s: number, axis: 'x' | 'z'): number {
    const u = wrap(s), i = Math.floor(u);
    return points[i][axis] + (points[i + 1][axis] - points[i][axis]) * (u - i);
  }
  const elevation = (s: number) => height(wrap(s), coord(s, 'x'), coord(s, 'z'));
  const curvature = (s: number) => (heading(s - 1) - heading(s + 1)) / 2;
  const grade = (s: number) => (elevation(s + 1) - elevation(s - 1)) / 2;
  function sampleInto(s: number, out: FlatSample) {
    out.x = coord(s, 'x'); out.z = coord(s, 'z'); out.y = height(wrap(s), out.x, out.z);
    out.heading = heading(s); out.curvature = curvature(s); out.grade = grade(s);
    return out;
  }
  const scratch = createFlatSample();
  return {
    start: -300, end: length * RACE_LAPS + 800, step: 1, lapLength: length,
    heading, elevation, grade, curvature, sampleInto,
    project(x, z, hint) {
      // Warm-start on this driver's lap, including through the timing line or a reverse crossing.
      let distance = hint;
      for (let i = 0; i < 8; i++) {
        sampleInto(distance, scratch);
        const dx = x - scratch.x, dz = z - scratch.z;
        const correction = dx * Math.sin(scratch.heading) + dz * Math.cos(scratch.heading);
        if (Math.abs(correction) < 0.0001) break;
        distance += Math.max(-16, Math.min(16, correction));
      }
      sampleInto(distance, scratch);
      const lateral = -(x - scratch.x) * Math.cos(scratch.heading) + (z - scratch.z) * Math.sin(scratch.heading);
      return { distance, lateral, heading: scratch.heading, curvature: scratch.curvature };
    },
  };
}
