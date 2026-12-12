// Inspect the actual requests while opening the title, garage and track selector in a cold profile.
import assert from 'node:assert/strict';

export default async function menuLoad(game) {
  await game.waitFor(state => state.assetsReady, 90000);
  const assets = () => game.evaluate(`(() => {
    const resources = performance.getEntriesByType('resource');
    const paths = resources.map(entry => new URL(entry.name).pathname);
    return { elapsedMs: Math.round(performance.now()),
      bytes: resources.reduce((n,entry) => n+entry.encodedBodySize,0),
      vehicles: paths.filter(p=>/\\/assets\\/(?:models|mdk)\\/.*\\.glb$/.test(p)),
      photos: paths.filter(p=>p.includes('/assets/ui/circuits/')),
      portraits: paths.filter(p=>p.includes('/assets/ui/vehicles/')) };
  })()`);
  const title = await assets();
  console.log('title', title);
  assert.equal(title.vehicles.length,0);
  assert.equal(title.photos.length,0);
  assert.equal(title.portraits.length,0);
  await game.debug('menus','car');
  await game.waitFor(state => state.renderer.memory.hiResCars > 0, 90000);
  await game.sleep(1000);
  assert.ok(await game.evaluate(`Array.from(document.querySelectorAll('.cab-strip-card.selected img')).some(i=>i.naturalWidth>0)`));
  const car = await assets();
  assert.ok(car.vehicles.length >= 1 && car.vehicles.length <= 2);
  assert.ok(!car.vehicles.some(p=>p.includes('traffic-') || p.endsWith('-lod.glb')));
  assert.ok(car.portraits.length > 0 && car.portraits.length < 24);
  await game.debug('menus','track');
  await game.sleep(1300);
  const track = await assets();
  assert.ok(track.photos.length > 0 && track.photos.length <= 5);
  assert.ok(!track.photos.some(p=>p.includes('/time/')));
  console.log('garage',car.vehicles,car.portraits.length,'portraits; track selector',track.photos.length,'photos');
}
