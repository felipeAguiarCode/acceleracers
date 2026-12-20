import { FORJA_SOLAR } from '../tracks/forjaSolar';
import { addOrangeDeck, orangeDeckMaterials } from '../procedural/orangeTrack/deck';
import { addOrangeSupports, orangeSupportMaterials } from '../procedural/orangeTrack/supports';
import { addOrangeIslets } from '../procedural/orangeTrack/islets';
import { addOrangeGates } from '../procedural/orangeTrack/gates';
import { createWater, raceCentre, setWaterAtmosphere, type WorldTheme } from './common';

export const FORJA_SOLAR_THEME: WorldTheme = {
  models: [], lamps: { spacing: 0, layout: 'none' }, kerbs: false,
  roadPaint: false, guardrails: false, reflectors: false, shoulderMaterial: 'orangeShoulder',
  materials: () => ({ ...orangeDeckMaterials(), ...orangeSupportMaterials() }),
  background(root) {
    const { length } = FORJA_SOLAR.profile;
    const sea = createWater(root, raceCentre(length), 0);
    addOrangeIslets(root, length);
    return {
      update(elapsed) { sea.uniforms.time.value = elapsed; },
      setAtmosphere(atmosphere, glitter, rain) { setWaterAtmosphere(sea, atmosphere, glitter, rain); },
    };
  },
  chunk(chunk, materials) {
    addOrangeDeck(chunk, materials);
    addOrangeSupports(chunk, materials);
    addOrangeGates(chunk, materials, FORJA_SOLAR.profile.length);
  },
};
