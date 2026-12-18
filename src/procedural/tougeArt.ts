/**
 * Tsukimi Touge art (R244): the textures and small procedural meshes of a Japanese mountain road, all drawn here
 * (original, no downloaded images): the slope protection of the cuttings (a concrete crib frame on the hairpin
 * face, sprayed concrete with weep holes, a rockfall net over mossy rock in the birch forest, diagonal masonry by
 * the lake), the U-ditch along the cut, rubber marks at the hairpins, road signs (speed limit, falling rocks, deer),
 * snow poles, curve mirrors, the numbered hairpin boards and the wooden marker at the summit.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture, hash } from '../world/common';
import { sharpTexture } from '../render/sharpTextures';

/** Slope protection drawn on a cutting, by stretch of the pass. */
export type FaceKind = 'shotcrete' | 'crib' | 'net' | 'masonry';

/** Mottled concrete or rock: per-pixel noise around a base colour. */
function mottle(ctx: CanvasRenderingContext2D, size: number, base: [number, number, number], spread: number, seed: number): void {
  const pixels = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const x = i % size, y = Math.floor(i / size);
    // Two octaves of blotches and a fine grain, so it reads as weathered at any distance.
    const blot = Math.sin(x / 13 + seed) * Math.cos(y / 17 + seed * 0.7) * 0.5 + Math.sin((x + y) / 29 + seed * 1.3) * 0.5;
    const v = blot * spread + (hash(i * 0.37 + seed) - 0.5) * spread * 0.9;
    pixels.data[i * 4] = base[0] + v;
    pixels.data[i * 4 + 1] = base[1] + v;
    pixels.data[i * 4 + 2] = base[2] + v;
    pixels.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
}

/** One tile of a slope face (repeats along the road and up the cut). */
export function faceTexture(kind: FaceKind): THREE.CanvasTexture {
  const size = 256;
  const texture = canvasTexture(size, size, ctx => {
    if (kind === 'crib') {
      // Concrete crib frame (a square grid of beams) with grass and moss growing in the cells.
      mottle(ctx, size, [64, 88, 50], 18, 3);
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = `rgba(${90 + hash(i) * 40}, ${120 + hash(i * 3) * 40}, 60, 0.35)`;
        ctx.fillRect(hash(i * 7) * size, hash(i * 11) * size, 2, 6 + hash(i * 13) * 10);
      }
      const beam = 24;
      for (const at of [0, size / 2]) {
        for (const vertical of [false, true]) {
          const draw = (x: number, y: number, w: number, h: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(vertical ? y : x, vertical ? x : y, vertical ? h : w, vertical ? w : h); };
          draw(0, at - beam / 2, size, beam, '#b6b2a5');
          draw(0, at - beam / 2, size, 4, '#d6d2c4');
          draw(0, at + beam / 2 - 5, size, 5, '#7e7a6f');
        }
      }
      // Wrap the beams that sit on the tile edge.
      ctx.fillStyle = '#b6b2a5';
      ctx.fillRect(0, size - beam / 2, size, beam / 2);
      ctx.fillRect(size - beam / 2, 0, beam / 2, size);
      // Nodes where the beams cross (anchor heads), and rust and rain streaks below them.
      for (const x of [0, size / 2, size]) for (const y of [0, size / 2, size]) {
        ctx.fillStyle = '#9a968a';
        ctx.fillRect(x - 15, y - 15, 30, 30);
        ctx.fillStyle = '#5b574f';
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(70, 60, 45, 0.25)';
        ctx.fillRect(x - 3, y + 6, 6, 40);
      }
    } else if (kind === 'masonry') {
      // Diagonal stone blocks (the lakeside retaining walls) with dark mortar.
      ctx.fillStyle = '#3c3b37';
      ctx.fillRect(0, 0, size, size);
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate(Math.PI / 4);
      const block = size / Math.SQRT2 / 3;
      for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
        const n = hash(i * 17.3 + j * 5.1 + 2);
        const tone = 128 + n * 46;
        ctx.fillStyle = `rgb(${tone + 6}, ${tone + 2}, ${tone - 8})`;
        ctx.fillRect(i * block + 3, j * block + 3, block - 6, block - 6);
        ctx.fillStyle = 'rgba(255, 255, 240, 0.12)';
        ctx.fillRect(i * block + 3, j * block + 3, block - 6, 4);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.fillRect(i * block + 3, j * block + block - 9, block - 6, 6);
      }
      ctx.restore();
      // Moss along the bottom of the tile and a few stains.
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(60, ${85 + hash(i) * 30}, 40, ${0.25 + hash(i * 3) * 0.3})`;
        ctx.beginPath(); ctx.arc(hash(i * 5) * size, size - hash(i * 7) * 40, 4 + hash(i * 9) * 9, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // Sprayed concrete (or, under the net, mossy rock) with weep holes and the stains they leave.
      mottle(ctx, size, kind === 'net' ? [88, 96, 80] : [138, 138, 130], kind === 'net' ? 26 : 16, kind === 'net' ? 9 : 5);
      if (kind === 'net') {
        for (let i = 0; i < 90; i++) {
          ctx.fillStyle = `rgba(${50 + hash(i) * 30}, ${90 + hash(i * 3) * 50}, 45, ${0.3 + hash(i * 5) * 0.35})`;
          ctx.beginPath(); ctx.ellipse(hash(i * 7) * size, hash(i * 11) * size, 6 + hash(i * 13) * 16, 4 + hash(i * 17) * 9, hash(i) * 3, 0, Math.PI * 2); ctx.fill();
        }
      }
      for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
        const x = 64 + col * 128 + (row % 2) * 30, y = 64 + row * 128;
        const stain = ctx.createLinearGradient(0, y, 0, y + 70);
        stain.addColorStop(0, 'rgba(40, 38, 32, 0.45)');
        stain.addColorStop(1, 'rgba(40, 38, 32, 0)');
        ctx.fillStyle = stain;
        ctx.fillRect(x - 5, y, 10, 70);
        ctx.fillStyle = '#1f1e1b';
        ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#6a6860';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (kind === 'net') {
        // Rockfall net: steel wire in diamonds, with the anchor ropes.
        ctx.strokeStyle = 'rgba(205, 210, 205, 0.75)';
        ctx.lineWidth = 2;
        for (let i = -size; i <= size * 2; i += 32) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + size, size); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(i, size); ctx.lineTo(i + size, 0); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(225, 228, 222, 0.9)';
        ctx.lineWidth = 4;
        for (const y of [2, size / 2]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke(); }
      }
    }
  }, true);
  // R330: the cut faces run along the road at a grazing angle (16× on the high quality).
  return sharpTexture(texture);
}

/** The concrete U-ditch along the foot of the cutting (u across, v along the road). */
export function gutterTexture(): THREE.CanvasTexture {
  const texture = canvasTexture(64, 128, ctx => {
    ctx.fillStyle = '#a9a69b';
    ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = '#1b1c1a';
    ctx.fillRect(14, 0, 36, 128);
    ctx.fillStyle = '#2c2e2a';
    ctx.fillRect(20, 0, 24, 128);
    ctx.fillStyle = '#7f7c72';
    for (const x of [12, 50]) ctx.fillRect(x, 0, 2, 128);
    // Joints every slab.
    ctx.fillStyle = '#5f5d55';
    ctx.fillRect(0, 0, 64, 3);
  }, true);
  return texture;
}

/** Soft dark streak for the rubber laid down at the hairpins (alpha: soft edges across, uneven along). */
export function skidTexture(): THREE.CanvasTexture {
  const texture = canvasTexture(32, 256, ctx => {
    const pixels = ctx.createImageData(32, 256);
    for (let y = 0; y < 256; y++) {
      const along = 0.55 + 0.45 * Math.sin(y / 19) * Math.sin(y / 7 + 1.3);
      for (let x = 0; x < 32; x++) {
        const across = Math.sin((x + 0.5) / 32 * Math.PI) ** 1.4;
        const grain = 0.75 + hash(x * 31 + y * 7) * 0.25;
        const i = (y * 32 + x) * 4;
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 8;
        pixels.data[i + 3] = Math.round(255 * across * along * grain);
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }, true);
  return texture;
}

/** Japanese-style regulatory speed limit: red ring, white disc, blue numerals. */
export function speedLimitTexture(limit: number): THREE.CanvasTexture {
  return canvasTexture(128, 128, ctx => {
    ctx.fillStyle = '#d8231f';
    ctx.beginPath(); ctx.arc(64, 64, 62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(64, 64, 47, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d3f9a';
    ctx.font = 'bold 54px "Arial Narrow", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(limit), 64, 68);
  });
}

/** Yellow diamond warning (black border) with a falling-rocks or a deer pictogram. */
export function cautionTexture(kind: 'rocks' | 'deer'): THREE.CanvasTexture {
  return canvasTexture(128, 128, ctx => {
    ctx.translate(64, 64);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#111';
    ctx.fillRect(-44, -44, 88, 88);
    ctx.fillStyle = '#ffd400';
    ctx.fillRect(-39, -39, 78, 78);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#111';
    if (kind === 'rocks') {
      // A cliff on the left and rocks tumbling off it.
      ctx.beginPath(); ctx.moveTo(-34, 26); ctx.lineTo(-34, -22); ctx.lineTo(-14, -30); ctx.lineTo(-10, 26); ctx.closePath(); ctx.fill();
      for (const [x, y, r] of [[4, -12, 7], [16, 4, 6], [10, 20, 8], [26, 18, 5]] as const) {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + x; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85); }
        ctx.fill();
      }
      ctx.fillRect(-36, 26, 72, 4);
    } else {
      // A leaping deer, drawn as a silhouette.
      ctx.beginPath();
      ctx.moveTo(-26, 4); ctx.lineTo(-10, -2); ctx.lineTo(12, -2); ctx.lineTo(20, -12); ctx.lineTo(24, -20); ctx.lineTo(28, -18);
      ctx.lineTo(26, -8); ctx.lineTo(18, 2); ctx.lineTo(22, 22); ctx.lineTo(17, 22); ctx.lineTo(12, 6); ctx.lineTo(-6, 8);
      ctx.lineTo(-18, 24); ctx.lineTo(-23, 22); ctx.lineTo(-16, 8); ctx.lineTo(-28, 10); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#111';
      ctx.beginPath(); ctx.moveTo(23, -19); ctx.lineTo(18, -30); ctx.moveTo(20, -26); ctx.lineTo(14, -28); ctx.moveTo(26, -19); ctx.lineTo(29, -30); ctx.stroke();
    }
  });
}

/** Snow pole (red/white bands) and the down-pointing arrow board at its top that shows the road edge in snow. */
export function snowPoleTexture(): THREE.CanvasTexture {
  return canvasTexture(8, 64, ctx => {
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#f4f1ea' : '#d32a22'; ctx.fillRect(0, i * 8, 8, 8); }
  });
}

export function arrowBoardTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 96, ctx => {
    ctx.fillStyle = '#f6f3ea';
    ctx.fillRect(0, 0, 64, 96);
    ctx.fillStyle = '#d32a22';
    for (let i = -2; i < 8; i++) { ctx.beginPath(); ctx.moveTo(0, i * 18); ctx.lineTo(64, i * 18 + 32); ctx.lineTo(64, i * 18 + 41); ctx.lineTo(0, i * 18 + 9); ctx.fill(); }
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#d32a22';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(32, 90); ctx.lineTo(6, 54); ctx.lineTo(22, 54); ctx.lineTo(22, 8); ctx.lineTo(42, 8); ctx.lineTo(42, 54); ctx.lineTo(58, 54); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
}

/** A convex road mirror: the night road and sky bent into a disc, with a highlight. */
export function mirrorTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, ctx => {
    const sky = ctx.createRadialGradient(52, 44, 6, 64, 64, 64);
    sky.addColorStop(0, '#c9c6ff');
    sky.addColorStop(0.35, '#5f4f9c');
    sky.addColorStop(0.75, '#1d1838');
    sky.addColorStop(1, '#0c0b18');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 128, 128);
    // The road curving through the bottom of the mirror, its lines bent by the glass.
    ctx.fillStyle = '#26252b';
    ctx.beginPath(); ctx.ellipse(64, 128, 70, 46, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e8c23a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(64, 130, 40, 40, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(64, 64, 50, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();
  });
}

/** Numbered board under each hairpin warning of Hairpin Alley ("2/5"). */
export function hairpinBoardTexture(index: number, total: number): THREE.CanvasTexture {
  return canvasTexture(192, 96, ctx => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 192, 96);
    ctx.fillStyle = '#123a8c';
    ctx.fillRect(5, 5, 182, 86);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 22px "Yu Gothic", "Meiryo", "Hiragino Sans", sans-serif';
    ctx.fillText('ヘアピン  HAIRPIN', 96, 24);
    ctx.font = 'bold 48px Arial, sans-serif';
    ctx.fillText(`${index}/${total}`, 96, 64);
  });
}

/** Wooden marker of the pass at the summit car park: the name, the height and the romanised name. */
export function passMarkerTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 256, ctx => {
    const wood = ctx.createLinearGradient(0, 0, 0, 256);
    wood.addColorStop(0, '#5a3a22');
    wood.addColorStop(1, '#3e2716');
    ctx.fillStyle = wood;
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = `rgba(20, 10, 4, ${0.15 + hash(i) * 0.2})`;
      ctx.lineWidth = 1 + hash(i * 3) * 2;
      ctx.beginPath(); ctx.moveTo(0, hash(i * 7) * 256); ctx.bezierCurveTo(170, hash(i * 9) * 256, 340, hash(i * 11) * 256, 512, hash(i * 13) * 256); ctx.stroke();
    }
    ctx.strokeStyle = '#2a1a0e';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 246);
    ctx.fillStyle = '#f3e7c9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 112px "Yu Mincho", "MS Mincho", "Hiragino Mincho ProN", serif';
    ctx.fillText('月見峠', 256, 98);
    ctx.font = 'bold 34px "Yu Gothic", "Meiryo", sans-serif';
    ctx.fillText('標高 1,032 m', 256, 182);
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText('TSUKIMI PASS · ALT. 1,032 m', 256, 222);
  });
}

/** A curve mirror: orange pole and rim (the disc is a separate mesh with the mirror texture). Faces +z. */
export function curveMirrorFrame(): THREE.BufferGeometry {
  const pole = new THREE.CylinderGeometry(0.05, 0.05, 3.1, 8).translate(0, 1.55, 0);
  const rim = new THREE.TorusGeometry(0.46, 0.05, 6, 24).translate(0, 3.25, 0.02);
  const back = new THREE.CylinderGeometry(0.46, 0.4, 0.08, 20).rotateX(Math.PI / 2).translate(0, 3.25, -0.03);
  const arm = new THREE.BoxGeometry(0.08, 0.4, 0.08).translate(0, 3.0, -0.05);
  const plate = new THREE.BoxGeometry(0.5, 0.22, 0.03).translate(0, 2.55, 0.02);
  const merged = mergeGeometries([pole, rim, back, arm, plate].map(g => g.toNonIndexed()));
  return merged ?? pole;
}

export function curveMirrorDisc(): THREE.BufferGeometry {
  return new THREE.CircleGeometry(0.43, 24).translate(0, 3.25, 0.03);
}
