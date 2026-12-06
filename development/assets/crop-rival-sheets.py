"""Cut the rival expression sheets (R213) into one portrait per expression.

source-assets/rivals/spritesheet - <Name>.png (the project owner's art, magenta background)
  -> source-assets/rivals/<Name>/<NN>-<expression>.png   transparent square portrait, sheet resolution
  -> dist/assets/faces/<rival-id>/<expression>.webp        256 px, what the game loads
  -> dist/assets/faces/index.json                          "sets": the expressions of each rival

usage: python development/assets/crop-rival-sheets.py [--only=<rival-id>,...] [--montage=<file.jpg>]
Needs Pillow and numpy. Every sheet is the project owner's own art (see dist/assets/CREDITS.txt).
"""
import json
import os
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SHEETS = os.path.join(ROOT, 'source-assets', 'rivals')
OUT = os.path.join(ROOT, 'dist', 'assets', 'faces')
KEY = np.array([250.0, 3.0, 252.0])
WEB_SIZE = 256

STANDARD = ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'strain', 'surprised', 'panic', 'defeated', 'scoff', 'angry', 'signature']


def grid(cols, rows, width, height):
    """Even grid: a list of rows, each a list of (x0, y0, x1, y1)."""
    xs = [round(width * i / cols) for i in range(cols + 1)]
    ys = [round(height * j / rows) for j in range(rows + 1)]
    return [[(xs[i], ys[j], xs[i + 1], ys[j + 1]) for i in range(cols)] for j in range(rows)]


def rows_of(bounds_y, counts, width):
    """Rows with their own heights and cell counts."""
    out = []
    for (y0, y1), count in zip(zip(bounds_y, bounds_y[1:]), counts):
        xs = [round(width * i / count) for i in range(count + 1)]
        out.append([(xs[i], y0, xs[i + 1], y1) for i in range(count)])
    return out


def explicit(rows):
    """Rows given as (y0, y1, [x0, x1, ...]) boundaries."""
    return lambda w, h: [[(xs[i], y0, xs[i + 1], y1) for i in range(len(xs) - 1)] for y0, y1, xs in rows]


def standard(*swap):
    """The usual 4 x 3 order with some cells renamed: swap = (index, name) pairs."""
    names = list(STANDARD)
    for index, name in swap:
        names[index] = name
    return names


# R340: the second batch's order: the sigh with a puff, then the chin up with the eyes closed; FOCUSED has a
# narrowed, head-down look where the others shout.
SECOND = ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'thinking', 'surprised', 'shout', 'scoff', 'smug', 'angry', 'signature']
FOCUSED = ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'thinking', 'surprised', 'focus', 'scoff', 'smug', 'angry', 'signature']

# id, sheet name, folder name, layout, expression names (reading order), options
SHEET_SPECS = [
    ('mercant-man', 'Mercant Man', 'Mercant Man', lambda w, h: rows_of([0, 271, 543, 814, h], [4, 4, 4, 4], w),
     ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'thinking', 'surprised', 'panic', 'focus', 'scoff', 'angry', 'signature', 'eat', 'drink', 'thumbs', 'content'], {}),
    ('mafuni', 'Mafuni', 'Mafuni', lambda w, h: grid(4, 3, w, h), standard((5, 'focus'), (8, 'sulk')), {'scrub': True}),
    ('rose-rivalz', 'Rose Rivalz', 'Rose Rivalz', lambda w, h: grid(4, 3, w, h), standard(), {}),
    ('miss-brah', 'Miss Brah', 'Miss Brah', lambda w, h: grid(4, 3, w, h), standard(), {}),
    ('nash-rash', 'Nash Rash', 'Nash Rash', lambda w, h: grid(4, 3, w, h), standard(), {}),
    ('angel-revenge', 'Angel Revenge', 'Angel Revenge', lambda w, h: grid(4, 3, w, h), standard(), {}),
    ('baddie-annie', 'baddie annie', 'Baddie Annie', lambda w, h: grid(4, 3, w, h), standard(), {}),
    ('mike-777', 'Mike 777', 'Mike 777', lambda w, h: grid(4, 3, w, h), standard(), {}),
    ('silver-eye', 'Silver Eye', 'Silver Eye', lambda w, h: grid(4, 3, w, h), standard(), {}),
    ('agent-wheel', 'Agent Wheel', 'Agent Wheel', lambda w, h: grid(4, 3, w, h), standard(), {}),
    ('agent-nitro', 'Agent Nitro', 'Agent Nitro', lambda w, h: rows_of([0, 361, 664, 875, h], [4, 4, 4, 4], w),
     ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'focus', 'surprised', 'panic', 'sulk', 'scoff', 'angry', 'signature', 'thinking', 'smug', 'strain', 'thumbs'], {}),
    ('trouble-double', 'Trouble & Double', 'Trouble & Double', lambda w, h: grid(4, 3, w, h), standard((8, 'sulk')), {}),
    ('no-name', 'No Name', 'No Name', lambda w, h: rows_of([0, 271, 543, 814, h], [4, 4, 4, 4], w),
     ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'thinking', 'surprised', 'panic', 'focus', 'scoff', 'angry', 'signature', 'drink', 'smug', 'thumbs', 'content'], {}),
    ('unknown-girl', 'Unknown Girl', 'Unknown Girl', lambda w, h: rows_of([0, 271, 543, 814, h], [4, 4, 4, 4], w),
     ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'thinking', 'surprised', 'panic', 'focus', 'scoff', 'angry', 'signature', 'drink', 'smug', 'thumbs', 'content'], {}),
    ('nana-f', 'Nana F.', 'Nana F', lambda w, h: grid(4, 3, w, h),
     ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'focus', 'surprised', 'panic', 'scoff', 'content', 'angry', 'signature'], {}),
    ('taichi-suzuki', 'Taichi Suzuki', 'Taichi Suzuki', lambda w, h: grid(4, 3, w, h),
     ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'thinking', 'surprised', 'shout', 'scoff', 'smug', 'angry', 'signature'], {}),
    ('paty-swan', 'Paty Swan', 'Paty Swan', lambda w, h: grid(4, 3, w, h),
     ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'thinking', 'surprised', 'shout', 'scoff', 'smug', 'angry', 'signature'], {}),
    ('akira-akimoto', 'Akira Akimoto', 'Akira Akimoto', lambda w, h: grid(4, 3, w, h), standard((5, 'focus'), (8, 'sulk')), {}),
    ('racer-v', 'Racer V', 'Racer V', lambda w, h: rows_of([0, 271, 543, 814, h], [4, 4, 4, 4], w),
     ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'thinking', 'surprised', 'shout', 'sulk', 'scoff', 'angry', 'smug', 'signature', 'shades', 'focus', 'thumbs'], {}),
    ('nameless-leader', 'Nameless Leader', 'Nameless Leader', lambda w, h: rows_of([0, 271, 543, 814, h], [4, 4, 4, 4], w),
     ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'thinking', 'surprised', 'defeated', 'focus', 'scoff', 'angry', 'signature', 'smoke', 'drink', 'thumbs', 'content'], {}),
    # R340: the second batch, all 4 x 3 on 1448 x 1086 (square cells).
    *[(rival_id, name, name, lambda w, h: grid(4, 3, w, h), names, options) for rival_id, name, names, options in [
        ('monster-mochi', 'Monster Mochi', SECOND, {}),
        ('straight-a', 'Straight A', SECOND, {}),
        ('golden-hour', 'Golden Hour', SECOND, {}),
        ('kid-scratch', 'Kid Scratch', SECOND, {}),
        ('bancho-blaze', 'Bancho Blaze', SECOND, {}),
        ('blue-chip', 'Blue Chip', SECOND, {}),
        ('aloha-tank', 'Aloha Tank', SECOND, {}),
        ('thunder-lily', 'Thunder Lily', SECOND, {}),
        ('riff-raider', 'Riff Raider', SECOND, {}),
        ('hush', 'Hush', FOCUSED, {}),
        # the real tuner's name and the maker's name in katakana printed on the cap come off (scrub_holes)
        ('slow-burn', 'Slow Burn', FOCUSED, {'scrub_cap': (0.12, 0.0, 0.8, 0.27), 'wisps': True}),
        ('gumshoe', 'Gumshoe', SECOND, {}),
        ('champagne', 'Champagne', SECOND, {}),
        ('requiem', 'Requiem', SECOND, {}),
        ('redline', 'Redline', SECOND, {}),
        ('hornet', 'Hornet', SECOND, {}),
        ('lady-knuckles', 'Lady Knuckles', SECOND, {}),
        ('tin-star', 'Tin Star', FOCUSED, {}),
        ('black-ledger', 'Black Ledger', SECOND, {}),
        ('gold-fang', 'Gold Fang', SECOND, {}),
        # the old don's last row: looking down first, then the sigh
        ('ivory-don', 'Ivory Don', ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'thinking', 'surprised', 'shout', 'sulk', 'scoff', 'angry', 'signature'], {}),
    ]],
]


def components(mask):
    """8-connected components of a boolean mask, found on row runs (fast enough in pure Python).
    Returns a list of dicts: area, runs [(y, x0, x1)], and whether it touches the left, right or top side."""
    h, w = mask.shape
    parent = []

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    runs = []
    previous = []
    for y in range(h):
        row = mask[y]
        if not row.any():
            previous = []
            continue
        padded = np.concatenate(([False], row, [False]))
        edges = np.flatnonzero(padded[1:] != padded[:-1])
        current = []
        for x0, x1 in zip(edges[::2], edges[1::2]):
            index = len(runs)
            runs.append((y, int(x0), int(x1)))
            parent.append(index)
            for other in previous:
                _, ox0, ox1 = runs[other]
                if ox0 <= x1 and ox1 >= x0:  # 8-connected: touching diagonally counts
                    a, b = find(index), find(other)
                    if a != b:
                        parent[max(a, b)] = min(a, b)
            current.append(index)
        previous = current
    groups = {}
    for index, run in enumerate(runs):
        groups.setdefault(find(index), []).append(run)
    out = []
    for group in groups.values():
        out.append({
            'runs': group,
            'area': sum(x1 - x0 for _, x0, x1 in group),
            'left': any(x0 == 0 for _, x0, _ in group),
            'right': any(x1 == w for _, _, x1 in group),
            'top': any(y == 0 for y, _, _ in group),
        })
    return out


def paint(shape, group):
    mask = np.zeros(shape, dtype=bool)
    for y, x0, x1 in group['runs']:
        mask[y, x0:x1] = True
    return mask


def dilate(mask, radius):
    out = mask.copy()
    for _ in range(radius):
        grown = out.copy()
        grown[1:, :] |= out[:-1, :]
        grown[:-1, :] |= out[1:, :]
        grown[:, 1:] |= out[:, :-1]
        grown[:, :-1] |= out[:, 1:]
        out = grown
    return out


def inpaint(rgb, mask, iterations=400):
    """Fill the masked pixels by diffusion from their neighbours."""
    out = rgb.astype(float).copy()
    known = ~mask
    if not mask.any():
        return out
    out[mask] = out[known].mean(axis=0) if known.any() else 0
    ys, xs = np.nonzero(mask)
    y0, y1 = max(0, ys.min() - 2), min(rgb.shape[0], ys.max() + 3)
    x0, x1 = max(0, xs.min() - 2), min(rgb.shape[1], xs.max() + 3)
    window = out[y0:y1, x0:x1]
    m = mask[y0:y1, x0:x1]
    for _ in range(iterations):
        padded = np.pad(window, ((1, 1), (1, 1), (0, 0)), mode='edge')
        mean = (padded[:-2, 1:-1] + padded[2:, 1:-1] + padded[1:-1, :-2] + padded[1:-1, 2:]) / 4
        window[m] = mean[m]
    out[y0:y1, x0:x1] = window
    return out


def scrub_patch(rgb, zone):
    """Remove the lettering inside the largest light patch in zone (x0, y0, x1, y1), keeping the patch itself."""
    x0, y0, x1, y1 = zone
    area = rgb[y0:y1, x0:x1].astype(int)
    hi, lo = area.max(axis=2), area.min(axis=2)
    cream = (area[..., 0] > 180) & (area[..., 1] > 170) & (area[..., 2] > 140) & (hi - lo < 50)
    groups = components(cream)
    if not groups:
        return rgb
    patch = paint(cream.shape, max(groups, key=lambda g: g['area']))
    # the patch's inside: between its leftmost and rightmost light pixel on each row and its top and bottom on each column
    inside = np.zeros_like(patch)
    rows = np.nonzero(patch.any(axis=1))[0]
    cols = np.nonzero(patch.any(axis=0))[0]
    row_span = np.zeros_like(patch)
    col_span = np.zeros_like(patch)
    for y in rows:
        xs = np.nonzero(patch[y])[0]
        row_span[y, xs.min() + 1:xs.max()] = True
    for x in cols:
        ys = np.nonzero(patch[:, x])[0]
        col_span[ys.min() + 1:ys.max(), x] = True
    inside = row_span & col_span
    luma = 0.3 * area[..., 0] + 0.59 * area[..., 1] + 0.11 * area[..., 2]
    letters = inside & ~patch & (luma < 175)
    letters = dilate(letters, 1) & inside
    out = rgb.astype(float).copy()
    out[y0:y1, x0:x1] = inpaint(out[y0:y1, x0:x1], letters)
    return out


def scrub_holes(rgb, zone):
    """Remove light lettering printed on a dark piece of clothing (R340: a real tuner's name and a car maker's in
    katakana on SLOW BURN's cap) inside zone (x0, y0, x1, y1): every light, unsaturated patch the dark cloth closes all
    around (it touches no side of the zone, so neither the background nor the face under the brim) is filled from the
    cloth around it. Coloured marks (the red anger sign) are not light-and-unsaturated and stay."""
    x0, y0, x1, y1 = zone
    area = rgb[y0:y1, x0:x1].astype(float)
    r, g, b = area[..., 0], area[..., 1], area[..., 2]
    luma = 0.3 * r + 0.59 * g + 0.11 * b
    magenta = (np.minimum(r, b) - g) > 60
    light = (luma >= 105) & ((r - b) < 105) & ~magenta
    holes = np.zeros(light.shape, dtype=bool)
    limit = 0.08 * light.size
    for group in components(light):
        if group['left'] or group['right'] or group['top'] or group['area'] > limit:
            continue
        if any(y == light.shape[0] - 1 for y, _, _ in group['runs']):
            continue
        holes |= paint(light.shape, group)
    holes = dilate(holes, 2) & ~magenta
    out = rgb.astype(float).copy()
    out[y0:y1, x0:x1] = inpaint(out[y0:y1, x0:x1], holes, iterations=600)
    return out


def sheet_key(image):
    """The sheet's own background colour: the median of the strongly magenta pixels on its outer frame."""
    a = image.astype(int)
    frame = np.concatenate([a[:3].reshape(-1, 3), a[-3:].reshape(-1, 3), a[:, :3].reshape(-1, 3), a[:, -3:].reshape(-1, 3)])
    strong = np.minimum(frame[:, 0], frame[:, 2]) - frame[:, 1] > 120
    return np.median(frame[strong], axis=0).astype(float) if strong.any() else np.array([250.0, 3.0, 252.0])


def key_out(cell, key, wisps=False):
    """RGBA from an RGB cell on the magenta key. The background is every strongly magenta region that holds pure key
    colour (the outside and the gaps between fingers or hair), with alpha from how magenta each pixel is, so edges
    blend; pinks inside the drawing (a hibiscus, a helmet's ears) are not connected to pure key colour and stay."""
    rgb = cell.astype(float)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    full = max(1.0, min(key[0], key[2]) - key[1])
    strength = np.clip((np.minimum(r, b) - g) / full, 0, 1)
    pure = np.sqrt(((rgb - key) ** 2).sum(axis=2)) < 45
    magenta = strength > 0.5
    background = np.zeros(magenta.shape, dtype=bool)
    for group in components(magenta):
        if any(pure[y, x0:x1].any() for y, x0, x1 in group['runs']):
            for y, x0, x1 in group['runs']:
                background[y, x0:x1] = True
    band = dilate(background, 2) & ~background & (strength > 0.12)
    if wisps:
        # R340: thin smoke over the key reads pink; every faintly magenta pixel joined to the background is see-through
        # by how magenta it is, so the smoke comes out white and half transparent.
        faint = strength > 0.1
        for group in components(faint):
            if any(background[y, x0:x1].any() for y, x0, x1 in group['runs']):
                for y, x0, x1 in group['runs']:
                    band[y, x0:x1] |= ~background[y, x0:x1]
    alpha = np.ones(r.shape)
    soft = background | band
    alpha[soft] = 1 - strength[soft]
    alpha[pure] = 0
    alpha[alpha < 0.04] = 0
    out = rgb.copy()
    blend = soft & (alpha > 0)
    a = alpha[blend][:, None]
    out[blend] = np.clip((rgb[blend] - (1 - a) * key) / a, 0, 255)
    return np.dstack([out, alpha * 255])


def clean(rgba):
    """Drop bits of the neighbouring portraits that leak in at the cell's sides or top."""
    opaque = rgba[..., 3] > 24
    groups = components(opaque)
    if not groups:
        return rgba
    largest = max(g['area'] for g in groups)
    out = rgba.copy()
    for group in groups:
        if (group['left'] or group['right'] or group['top']) and group['area'] < 0.12 * largest:
            out[paint(opaque.shape, group), 3] = 0
    return out


def portrait(rgba, anchor, side=None):
    """The cell as a square centred on the head: side = the cell's short side, or a fixed side for the whole sheet
    (a cell narrower than that is padded with transparency). A tall cell keeps its top (the head), a wide one its
    bottom (the shoulders), unless the sheet says otherwise."""
    h, w = rgba.shape[:2]
    side = min(h, side) if side else min(w, h)
    if anchor is None:
        anchor = 'top' if h > w else 'bottom'
    y0 = 0 if anchor == 'top' else h - side
    head = rgba[y0:y0 + int(side * 0.6), :, 3] > 128
    weights = head.sum(axis=0)
    centre = float((np.arange(w) * weights).sum() / weights.sum()) if weights.sum() else w / 2
    x0 = int(round(centre - side / 2)) if side > w else int(round(min(max(centre - side / 2, 0), w - side)))
    out = np.zeros((side, side, 4))
    sx0, sx1 = max(0, x0), min(w, x0 + side)
    out[:, sx0 - x0:sx1 - x0] = rgba[y0:y0 + side, sx0:sx1]
    return out


def main():
    only = None
    montage_path = None
    for arg in sys.argv[1:]:
        if arg.startswith('--only='):
            only = set(arg.split('=', 1)[1].split(','))
        elif arg.startswith('--montage='):
            montage_path = arg.split('=', 1)[1]
    index_path = os.path.join(OUT, 'index.json')
    index = json.load(open(index_path, encoding='utf-8')) if os.path.exists(index_path) else {}
    index.setdefault('faces', [])
    sets = index.get('sets', {})
    tiles = []
    for rival_id, sheet, folder, layout, names, options in SHEET_SPECS:
        if only and rival_id not in only:
            continue
        image = np.asarray(Image.open(os.path.join(SHEETS, f'spritesheet - {sheet}.png')).convert('RGB'))
        h, w = image.shape[:2]
        key = sheet_key(image)
        cells = [cell for row in layout(w, h) for cell in row]
        assert len(cells) == len(names), (rival_id, len(cells), len(names))
        assert len(set(names)) == len(names), rival_id
        source_dir = os.path.join(SHEETS, folder)
        web_dir = os.path.join(OUT, rival_id)
        os.makedirs(source_dir, exist_ok=True)
        os.makedirs(web_dir, exist_ok=True)
        for old in os.listdir(source_dir):
            if old.endswith('.png'):
                os.remove(os.path.join(source_dir, old))
        for old in os.listdir(web_dir):
            if old.endswith('.webp'):
                os.remove(os.path.join(web_dir, old))
        for number, ((x0, y0, x1, y1), name) in enumerate(zip(cells, names), start=1):
            cell = image[y0:y1, x0:x1].astype(float)
            if options.get('scrub'):
                cw, ch = x1 - x0, y1 - y0
                # the shop lettering on the shirt patch, and on the cap in the signature pose
                cell = scrub_patch(cell, (int(cw * 0.5), int(ch * 0.72), cw, ch))
                if name == 'signature':
                    cell = scrub_patch(cell, (int(cw * 0.15), 0, int(cw * 0.95), int(ch * 0.5)))
            if options.get('scrub_cap'):
                cw, ch = x1 - x0, y1 - y0
                fx0, fy0, fx1, fy1 = options['scrub_cap']
                cell = scrub_holes(cell, (int(cw * fx0), int(ch * fy0), int(cw * fx1), int(ch * fy1)))
            rgba = clean(key_out(cell, key, options.get('wisps', False)))
            square = portrait(rgba, options.get('anchor'), options.get('side'))
            picture = Image.fromarray(np.clip(square, 0, 255).astype(np.uint8), 'RGBA')
            picture.save(os.path.join(source_dir, f'{number:02d}-{name}.png'), optimize=True)
            picture.resize((WEB_SIZE, WEB_SIZE), Image.LANCZOS).save(os.path.join(web_dir, f'{name}.webp'), quality=88, method=4)
            tiles.append((rival_id, name, picture))
        sets[rival_id] = {'folder': rival_id, 'expressions': names}
        print(rival_id, len(names), 'expressions')
    known = {sheet for _, sheet, *_ in SHEET_SPECS}
    for name in sorted(os.listdir(SHEETS)):
        if name.startswith('spritesheet - ') and name.endswith('.png') and name[14:-4] not in known:
            print('WARNING: no layout for', name, '(add it to SHEET_SPECS)')
    index['sets'] = {key: sets[key] for key in sorted(sets)}
    json.dump(index, open(index_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    if montage_path and tiles:
        size, cols = 150, 16
        rows = (len(tiles) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * size, rows * (size + 14)), (40, 60, 120))
        draw = ImageDraw.Draw(sheet)
        for i, (rival_id, name, picture) in enumerate(tiles):
            x, y = (i % cols) * size, (i // cols) * (size + 14)
            sheet.paste(picture.resize((size, size), Image.LANCZOS), (x, y), picture.resize((size, size), Image.LANCZOS))
            draw.text((x + 2, y + size), f'{rival_id[:10]}:{name}', fill=(255, 255, 255))
        sheet.save(montage_path, quality=85)
        print('montage', montage_path)


if __name__ == '__main__':
    main()
