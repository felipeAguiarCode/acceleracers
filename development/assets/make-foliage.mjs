// Bark and season colours come from the GLBs. These seamless tiles supply the layers
// of cast shade, branch structure and light along the tips of each type of foliage.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const tile = 512;
let seed = 8713;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 0x100000000;
}
const grey = n => {
  const v = Math.min(255, Math.max(0, Math.round(n)));
  return `rgb(${v},${v},${v})`;
};
function broadleaf(light) {
  const marks = ['<path d="M-32 4 Q-4 4 31 -4" fill="none" stroke="#899187" stroke-width="1.8"/>'];
  for (let i = 0; i < 9; i++) {
    const len = 10 + random() * 18, w = len * (.23 + .15 * random());
    const tone = light + (random() - .4) * 29, angle = (i % 2 ? -1 : 1) * (25 + 32 * random());
    marks.push(`<g transform="translate(${-31 + i * 7} ${4 - i}) rotate(${angle})">
      <path fill="${grey(tone - 18)}" d="M0 0 Q${len*.32} ${-w*1.25} ${len} -1 Q${len*.49} ${w*1.29} 0 0"/>
      <path fill="${grey(tone + 16)}" d="M1 0 Q${len*.30} ${-w*1.06} ${len} -1 Q${len*.57} -2 1 0"/>
      <path fill="none" stroke="${grey(tone + 32)}" opacity=".75" stroke-width=".85" d="M1 0 Q${len*.46} -1.8 ${len*.87} -1.3"/>
    </g>`);
  }
  return marks.join('');
}
function frond(light, needles) {
  const count = needles ? 20 : 14, span = needles ? 63 : 85;
  const marks = [`<path d="M-30 3 Q5 5 ${span-30} -5" fill="none" stroke="${grey(light-33)}" stroke-width="2.2"/>`];
  for (let i = 0; i < count; i++) for (const sign of [-1, 1]) {
    const t = (i + random()*.3) / count;
    const x = -30 + t * span, y = 3 - 8 * t * t;
    const len = (needles ? 14 : 28) * (.50 + .70 * Math.sin(Math.PI * (t*.86 + .10))) * (.77 + random() * .39);
    const dy = sign * len, dx = len * (needles ? .75 : .55) + 5 * t;
    const w = needles ? 1.7 : 4.3;
    marks.push(`<path fill="${grey(light + (random()-.46)*39)}"
      d="M${x} ${y} q${dx*.34} ${dy*.67} ${dx} ${dy} q${-dx*.45} ${dy*-.12} ${-dx+w} ${-dy} Z"/>`);
  }
  return marks.join('');
}
for (const [style, file] of [['broadleaf','foliage_clusters'],['needles','cedar_sprays'],['fronds','palm_fronds']]) {
  const defs = [], art = [];
  // Larger, cooler pockets of shade underneath smaller, brighter sprays at the surface.
  for (const [layer, count, brightness, size] of [[0,85,157,1.55],[1,105,193,1.05],[2,86,217,.80]]) {
    for (let i = 0; i < count; i++) {
      const x = random() * tile, y = random() * tile, scale = size * (.7 + random()*.55);
      const angle = style === 'fronds' ? 30 * Math.sin(y/tile * 2*Math.PI) + 30 * random() : 360 * random();
      const light = brightness + (random()-.45)*36, id = 's'+layer+'_'+i;
      defs.push(`<g id="${id}">${style === 'broadleaf' ? broadleaf(light) : frond(light, style === 'needles')}</g>`);
      for (const dx of [-tile,0,tile]) for (const dy of [-tile,0,tile]) {
        const cx = x + dx, cy = y + dy, reach = 82 * scale;
        if (cx < -reach || cy < -reach || cx > tile+reach || cy > tile+reach) continue;
        art.push(`<use href="#${id}" xlink:href="#${id}" transform="translate(${cx} ${cy}) rotate(${angle}) scale(${scale})"/>`);
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${tile}" height="${tile}">
    <defs>${defs.join('')}</defs><rect width="100%" height="100%" fill="#9aa69e"/>${art.join('')}</svg>`;
  await sharp(Buffer.from(svg)).webp({quality:92}).toFile(fileURLToPath(new URL('../../dist/assets/environment/'+file+'.webp',import.meta.url)));
}
const ridges = [], wood = [];
for (let i = 0; i < 162; i++) {
  const x = random()*tile, y = random()*tile, length = 24 + random()*87, w = 2 + random()*8, bend=(random()-.5)*20;
  const id='b'+i;
  ridges.push(`<g id="${id}"><path fill="${grey(100+random()*50)}" d="M0 0 q${w} ${length*.3} ${bend} ${length} q${-w*1.3} ${-length*.28} ${-bend} ${-length}"/>
    <path fill="none" stroke="${grey(191+random()*44)}" stroke-width="${1+random()*2}" d="M-1 2 Q${w-1} ${length*.31} ${bend-2} ${length*.87}"/></g>`);
  for(const dx of [-tile,0,tile]) for(const dy of [-tile,0,tile]){
    if(x+dx < -20 || x+dx > tile+20 || y+dy < -length || y+dy > tile+3)continue;
    wood.push(`<use xlink:href="#${id}" transform="translate(${x+dx} ${y+dy})"/>`);
  }
}
const bark = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${tile}" height="${tile}">
  <defs>${ridges.join('')}</defs><rect width="100%" height="100%" fill="#b7b1a8"/>${wood.join('')}</svg>`;
await sharp(Buffer.from(bark)).webp({quality:90}).toFile(fileURLToPath(new URL('../../dist/assets/environment/forest_bark.webp',import.meta.url)));
