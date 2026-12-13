import sharp from 'sharp';

/** Fictional Rosso Coast plates, baked once with the car. */
export async function registrationPlate(doc, beetle) {
  const paper = beetle ? '#d7aa56' : '#d9dbd5';
  const header = beetle ? '' : '<rect x="6" y="5" width="244" height="14" fill="#264867"/>';
  const text = beetle ? 'RSC 1300' : 'RCM 0100';
  const art = Buffer.from(`<svg width="256" height="80" xmlns="http://www.w3.org/2000/svg">
    <rect width="256" height="80" rx="6" fill="${paper}"/><rect x="3" y="3" width="250" height="74" rx="5" fill="none" stroke="#3e4344" stroke-width="3"/>
    ${header}<text x="128" y="${beetle ? 57 : 62}" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="48" fill="#242b31">${text}</text></svg>`);
  const texture = doc
    .createTexture('registration_plate')
    .setImage(await sharp(art).png().toBuffer())
    .setMimeType('image/png');
  return doc
    .createMaterial('registration_plate')
    .setBaseColorTexture(texture)
    .setMetallicFactor(0.08)
    .setRoughnessFactor(0.55);
}
