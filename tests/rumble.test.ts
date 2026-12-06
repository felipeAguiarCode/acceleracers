import test from 'node:test';
import assert from 'node:assert/strict';
import { PULSES, RUMBLE, continuousRumble, createRumble, type RumbleFrame } from '../src/rumble';

function fakePad() {
  const effects: { type: string; strong: number; weak: number; duration: number }[] = [];
  let resets = 0;
  const pad = {
    connected: true,
    vibrationActuator: {
      playEffect: async (type: string, params: Record<string, number>) => { effects.push({ type, strong: params.strongMagnitude, weak: params.weakMagnitude, duration: params.duration }); return 'complete'; },
      reset: async () => { resets++; return 'complete'; },
    },
  } as unknown as Gamepad;
  return { pad, effects, resets: () => resets };
}

const cruise: RumbleFrame = { active: true, speedKmh: 120, drifting: false, slip: 0, scraping: false, offRoad: false };

test('continuous vibration: each action has its own level, high speed only buzzes from ~250 km/h', () => {
  assert.deepEqual(continuousRumble({ ...cruise, active: false }), { strong: 0, weak: 0 });
  assert.equal(continuousRumble(cruise).weak, 0, 'nothing on a plain cruise');
  const drift = continuousRumble({ ...cruise, drifting: true, slip: 0.7 });
  const scrape = continuousRumble({ ...cruise, scraping: true });
  const fast = continuousRumble({ ...cruise, speedKmh: 330 });
  assert.ok(drift.weak > 0.2 && drift.strong < 0.25, 'drift: light');
  assert.ok(scrape.strong > drift.strong && scrape.weak > drift.weak, 'rail scrape grinds harder than a drift');
  assert.ok(fast.weak > 0.1 && fast.strong < 0.05, 'high speed: a fine buzz');
  assert.equal(continuousRumble({ ...cruise, speedKmh: 240 }).weak, 0, 'no buzz below 250 km/h');
  assert.ok(continuousRumble({ ...cruise, twoWheel: 1, twoWheelScrape: 1 }).strong > continuousRumble({ ...cruise, twoWheel: 1 }).strong);
});

test('pulses: a crash shakes far harder than a shift; the setting scales everything; off sends nothing', () => {
  assert.ok(PULSES.crash.strong > PULSES.shift.strong * 3);
  const { pad, effects } = fakePad();
  const rumble = createRumble(() => pad);
  rumble.setLevel(3);
  rumble.pulse('crash', 1);
  rumble.update(1 / 60, cruise);
  const crash = effects.at(-1)!;
  assert.equal(crash.type, 'dual-rumble');
  assert.ok(crash.strong > 0.9);
  rumble.update(0.5, cruise); // pulse over
  rumble.setLevel(1);
  rumble.pulse('crash', 1);
  rumble.update(1 / 60, cruise);
  assert.ok(Math.abs(effects.at(-1)!.strong - crash.strong * RUMBLE.levels[1]) < 0.05, 'weak setting');
  rumble.update(0.5, cruise);
  rumble.setLevel(0);
  const before = effects.length;
  rumble.pulse('crash', 1);
  rumble.update(1 / 60, { ...cruise, scraping: true });
  assert.equal(effects.length, before, 'off: no vibration at all');
});

test('vibration stops outside a race and survives pads without an actuator', () => {
  const { pad, effects, resets } = fakePad();
  const rumble = createRumble(() => pad);
  rumble.setLevel(2);
  rumble.update(1 / 60, { ...cruise, scraping: true });
  assert.ok(effects.length > 0);
  rumble.update(1 / 60, { ...cruise, active: false });
  assert.equal(resets(), 1, 'stopped when the race pauses');
  const bare = createRumble(() => ({ connected: true } as unknown as Gamepad));
  bare.setLevel(3);
  bare.pulse('crash');
  assert.doesNotThrow(() => bare.update(1 / 60, cruise));
  const none = createRumble(() => null);
  assert.doesNotThrow(() => { none.pulse('shift'); none.update(1 / 60, cruise); });
});
