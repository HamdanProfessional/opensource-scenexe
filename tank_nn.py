"""Small neural network that learns tank visuals and generates a new body.

The script:
1. Extracts tank-body sprites from the PNG images in attachments/ (skipping
   grey/white pixels and grey weapon parts).
2. Trains a small NumPy autoencoder (12x12 RGBA -> 8 latent -> 12x12 RGBA)
   on the sprites and their 8 symmetries.
3. Decodes a new body from a blended latent vector (50% circular icon body,
   50% golden triangle body), quantizes it to an 8x8 pixel-art hull and writes
   the learned body definition to neural/generated_body.json plus previews.

Usage: python tank_nn.py [--seed N] [--blend 0.5] [--epochs 260]
"""
import argparse
import glob
import hashlib
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent
N = 12
LATENT = 6
HIDDEN = 32


def unique_tank_images(folder):
    seen = {}
    out = []
    for path in sorted(glob.glob(str(Path(folder) / '*.png'))):
        name = os.path.basename(path)
        if name == 'ref-small.png':
            continue
        h = hashlib.sha256(Path(path).read_bytes()).hexdigest()
        if h in seen:
            continue
        seen[h] = path
        out.append(path)
    return out


def sprite_from_mask(arr, mask, pad=2):
    ys, xs = np.where(mask)
    if len(xs) == 0:
        return None
    x0, x1 = max(0, xs.min() - pad), min(arr.shape[1], xs.max() + pad + 1)
    y0, y1 = max(0, ys.min() - pad), min(arr.shape[0], ys.max() + pad + 1)
    crop = arr[y0:y1, x0:x1].astype(np.uint8).copy()
    m = mask[y0:y1, x0:x1]
    h, w = m.shape
    side = max(h, w)
    out = np.zeros((side, side, 4), dtype=np.uint8)
    oy = (side - h) // 2
    ox = (side - w) // 2
    out[oy:oy + h, ox:ox + w, :3] = crop
    out[oy:oy + h, ox:ox + w, 3] = m.astype(np.uint8) * 255
    out[~m if False else slice(None)]  # keep shape
    out[out[..., 3] == 0, :3] = 0
    return out


def blue_body_mask(arr):
    r = arr[..., 0].astype(int); g = arr[..., 1].astype(int); b = arr[..., 2].astype(int)
    mask = (b > 130) & (g > 95) & (g - r > 40) & (b - g > 5) & (b - r > 80)
    mask = ndimage.binary_closing(mask, iterations=1)
    mask = ndimage.binary_fill_holes(mask)
    return mask


def colored_body_mask(arr):
    mx = arr.max(axis=2).astype(int)
    mn = arr.min(axis=2).astype(int)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)
    black = mx <= 45
    colored = (sat >= 0.22) & (~black) & (mx > 45)
    mask = black | colored
    mask = ndimage.binary_closing(mask, iterations=1)
    mask = ndimage.binary_fill_holes(mask)
    return mask


def extract_sprites(folder):
    sprites = []
    for path in unique_tank_images(folder):
        im = Image.open(path).convert('RGB')
        arr = np.array(im)
        edge = np.concatenate([arr[0], arr[-1], arr[:, 0], arr[:, -1]]).mean()
        masks = []
        if edge > 140:
            masks.append(('shape', colored_body_mask(arr)))
        else:
            masks.append(('blue', blue_body_mask(arr)))
        for kind, mask in masks:
            lab, n = ndimage.label(mask, structure=np.ones((3, 3)))
            if n == 0:
                continue
            sizes = ndimage.sum(mask, lab, range(1, n + 1))
            for i, size in enumerate(sizes, start=1):
                if size < 120:
                    continue
                comp = lab == i
                if kind == 'shape' and size < 500:
                    continue
                ys, xs = np.where(comp)
                bw = xs.max() - xs.min() + 1
                bh = ys.max() - ys.min() + 1
                fill_ratio = size / float(bw * bh)
                aspect = bw / float(bh)
                if kind == 'blue' and (fill_ratio < 0.62 or aspect < 0.78 or aspect > 1.28):
                    continue
                sp = sprite_from_mask(arr, comp)
                if sp is not None:
                    sprites.append((os.path.basename(path), kind, sp))
    return sprites


def to_grid(sprite, n=N):
    im = Image.fromarray(sprite, 'RGBA').resize((n, n), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255.0
    # premultiply RGB into transparent areas, keep alpha channel separate
    a[..., :3] *= a[..., 3:4] > 0.02
    return a


def augment(grid):
    # keep orientation so shape (triangle vs circle) survives training
    return [grid, grid[:, ::-1].copy()]


def init_model(rng):
    params = {}
    dims = [(N * N * 4, HIDDEN), (HIDDEN, LATENT), (LATENT, HIDDEN), (HIDDEN, N * N * 4)]
    for i, (a, b) in enumerate(dims):
        scale = np.sqrt(2.0 / a)
        params[f'W{i}'] = (rng.standard_normal((a, b)) * scale).astype(np.float32)
        params[f'b{i}'] = np.zeros(b, dtype=np.float32)
    return params


def forward(params, x):
    z1 = np.tanh(x @ params['W0'] + params['b0'])
    z = np.tanh(z1 @ params['W1'] + params['b1'])
    h = np.tanh(z @ params['W2'] + params['b2'])
    out = 1.0 / (1.0 + np.exp(-(h @ params['W3'] + params['b3'])))
    return z, out


def train_autoencoder(x_all, weights, epochs, rng, lr=0.004, batch=32):
    params = init_model(rng)
    m = {k: np.zeros_like(v) for k, v in params.items()}
    v = {k: np.zeros_like(v) for k, v in params.items()}
    step = 0
    n = len(x_all)
    losses = []
    for ep in range(epochs):
        idx = rng.permutation(n)
        ep_loss = 0.0
        for start in range(0, n, batch):
            b = idx[start:start + batch]
            x = x_all[b]
            w = weights[b][:, None]
            x_in = np.clip(x + rng.standard_normal(x.shape).astype(np.float32) * 0.03, 0, 1)
            # forward, keeping activations
            z1 = np.tanh(x_in @ params['W0'] + params['b0'])
            z = np.tanh(z1 @ params['W1'] + params['b1'])
            h = np.tanh(z @ params['W2'] + params['b2'])
            logits = h @ params['W3'] + params['b3']
            out = 1.0 / (1.0 + np.exp(-logits))
            diff = ((out - x) * w) / (len(b) * x.shape[1] * w.mean())
            loss = float(np.mean((out - x) ** 2 * w) / w.mean())
            ep_loss += loss * len(b)
            # backward
            g_out = diff * out * (1 - out)
            grads = {}
            grads['W3'] = h.T @ g_out
            grads['b3'] = g_out.sum(axis=0)
            g_h = g_out @ params['W3'].T
            g_pre_h = g_h * (1 - h * h)
            grads['W2'] = z.T @ g_pre_h
            grads['b2'] = g_pre_h.sum(axis=0)
            g_z = g_pre_h @ params['W2'].T
            g_pre_z = g_z * (1 - z * z)
            grads['W1'] = z1.T @ g_pre_z
            grads['b1'] = g_pre_z.sum(axis=0)
            g_z1 = g_pre_z @ params['W1'].T
            g_pre_z1 = g_z1 * (1 - z1 * z1)
            grads['W0'] = x_in.T @ g_pre_z1
            grads['b0'] = g_pre_z1.sum(axis=0)
            step += 1
            for k in params:
                m[k] = 0.9 * m[k] + 0.1 * grads[k]
                v[k] = 0.999 * v[k] + 0.001 * (grads[k] ** 2)
                mh = m[k] / (1 - 0.9 ** step)
                vh = v[k] / (1 - 0.999 ** step)
                decay = 1e-4 * params[k] if k.startswith('W') else 0
                params[k] -= lr * (mh / (np.sqrt(vh) + 1e-8) + decay)
        losses.append(ep_loss / n)
    return params, losses


def encode(params, x):
    z1 = np.tanh(x @ params['W0'] + params['b0'])
    return np.tanh(z1 @ params['W1'] + params['b1'])


def decode(params, z):
    h = np.tanh(z @ params['W2'] + params['b2'])
    out = 1.0 / (1.0 + np.exp(-(h @ params['W3'] + params['b3'])))
    return out


def sprite_sheet(sprites, path):
    cell = 80
    cols = 8
    rows = max(1, (len(sprites) + cols - 1) // cols)
    out = Image.new('RGB', (cols * cell, rows * cell), (20, 25, 38))
    d = ImageDraw.Draw(out)
    for i, (fname, kind, sp) in enumerate(sprites):
        x = (i % cols) * cell; y = (i // cols) * cell
        im = Image.fromarray(sp, 'RGBA').resize((cell - 16, cell - 16), Image.NEAREST)
        out.paste(im, (x + 8, y + 8), im)
    out.save(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seed', type=int, default=7)
    ap.add_argument('--blend', type=float, default=0.5)
    ap.add_argument('--epochs', type=int, default=260)
    args = ap.parse_args()
    rng = np.random.default_rng(args.seed)
    os.makedirs(ROOT / 'neural', exist_ok=True)

    sprites = extract_sprites(ROOT / 'attachments')
    print(f'extracted {len(sprites)} sprites')
    by_kind = {}
    for fname, kind, sp in sprites:
        by_kind[kind] = by_kind.get(kind, 0) + 1
    print('kinds:', by_kind)
    sprite_sheet(sprites, ROOT / 'neural' / 'training_sprites.png')

    grids = []
    labels = []
    for fname, kind, sp in sprites:
        g = to_grid(sp)
        for aug in augment(g):
            grids.append(aug.reshape(-1))
            labels.append(kind)
    X = np.stack(grids).astype(np.float32)
    labels = np.array(labels)
    counts = {k: int((labels == k).sum()) for k in set(labels)}
    weights = np.ones(len(X), dtype=np.float32)
    if 'shape' in counts and 'blue' in counts:
        weights[labels == 'shape'] = counts['blue'] / max(1, counts['shape'])
    print('training samples:', len(X), 'input dim:', X.shape[1], 'balanced weights:', counts)

    params, losses = train_autoencoder(X, weights, args.epochs, rng)
    print('final loss:', format(losses[-1], '.8f'))

    latents = encode(params, X)
    z_blue = latents[labels == 'blue'].mean(axis=0)
    z_shape = latents[labels == 'shape'].mean(axis=0) if np.any(labels == 'shape') else z_blue
    # save a strip of latent blends so the choice of blend can be inspected
    strip = Image.new('RGBA', (N * 16 * 6, N * 16), (20, 25, 38, 255))
    for j, lam in enumerate([0.0, 0.25, 0.5, 0.75, 1.0]):
        zz = (1 - lam) * z_blue + lam * z_shape
        dd = decode(params, zz[None, :])[0].reshape(N, N, 4)
        tile = Image.fromarray((np.clip(dd, 0, 1) * 255).astype(np.uint8), 'RGBA').resize((N * 16, N * 16), Image.NEAREST)
        strip.paste(tile, (j * N * 16, 0), tile)
    strip.resize((strip.width * 2, strip.height * 2), Image.NEAREST).save(ROOT / 'neural' / 'latent_blends.png')
    z = (1 - args.blend) * z_blue + args.blend * z_shape
    noise = rng.standard_normal(LATENT) * 0.08
    z = z + noise
    decoded = decode(params, z[None, :])[0].reshape(N, N, 4)
    decoded[..., 3] = np.clip(decoded[..., 3], 0, 1)
    dec_img = Image.fromarray((np.clip(decoded, 0, 1) * 255).astype(np.uint8), 'RGBA')
    dec_img.resize((N * 24, N * 24), Image.NEAREST).save(ROOT / 'neural' / 'decoded_body.png')

    # average query-grid symmetries to clean the generated sprite, then downsample
    g8 = np.asarray(dec_img.resize((8, 8), Image.LANCZOS)).astype(np.float32) / 255.0
    g8[:, :, :3] *= g8[:, :, 3:4] > 0.05
    sym = g8.copy()
    sym[:, :, :3] = (g8[:, :, :3] + g8[:, ::-1, :3]) / 2
    sym[:, :, 3] = (g8[:, :, 3] + g8[:, ::-1, 3]) / 2

    alpha = sym[..., 3]
    opaque = alpha >= 0.35
    # keep the largest connected component so the body is one coherent hull
    lab, nlab = ndimage.label(opaque, structure=np.ones((3, 3)))
    if nlab > 0:
        sizes = ndimage.sum(opaque, lab, range(1, nlab + 1))
        keep = lab == (int(np.argmax(sizes)) + 1)
        opaque = keep
    cells = []
    for y in range(8):
        for x in range(8):
            if opaque[y, x]:
                rgb = np.clip(sym[y, x, :3], 0, 1)
                cells.append((x, y, rgb))
    rgb_arr = np.array([c[2] for c in cells]) if cells else np.zeros((0, 3))
    # 4-color palette via simple deterministic k-means
    k = min(4, len(cells)) if cells else 0
    if k > 0:
        km = rgb_arr[rng.choice(len(rgb_arr), k, replace=False)]
        for _ in range(25):
            dist = ((rgb_arr[:, None, :] - km[None, :, :]) ** 2).sum(axis=2)
            which = dist.argmin(axis=1)
            for j in range(k):
                part = rgb_arr[which == j]
                if len(part):
                    km[j] = part.mean(axis=0)
        pal = [(int(round(c[0] * 255)), int(round(c[1] * 255)), int(round(c[2] * 255))) for c in km]
        which = ((rgb_arr[:, None, :] - km[None, :, :]) ** 2).sum(axis=2).argmin(axis=1)
    else:
        pal, which = [], []

    # Build merged horizontal runs of equal palette cells as tankData paths
    cell_size = 0.26
    origin = -4 * cell_size
    runs = []
    idx = 0
    cmap = {}
    for x, y, _ in cells:
        cmap[(x, y)] = which[idx]; idx += 1
    for y in range(8):
        x = 0
        while x < 8:
            key = (x, y)
            if key not in cmap:
                x += 1; continue
            color = cmap[key]
            x2 = x + 1
            while x2 < 8 and cmap.get((x2, y)) == color:
                x2 += 1
            x0 = origin + x * cell_size
            y0 = origin + y * cell_size
            w = (x2 - x) * cell_size
            r, g, b = pal[color]
            runs.append({
                'paths': [[[round(x0, 3), round(y0, 3)], [round(x0 + w + 0.006, 3), round(y0, 3)],
                           [round(x0 + w + 0.006, 3), round(y0 + cell_size + 0.006, 3)],
                           [round(x0, 3), round(y0 + cell_size + 0.006, 3)]]],
                'color': {'r': r, 'g': g, 'b': b},
                'noStroke': True,
            })
            x = x2

    # Learned metrics to balanced stats
    coverage = float(opaque.mean())
    total = max(1, len(cells))
    warm = sum(1 for (x, y, rgb) in cells if rgb[0] > rgb[2] + 0.15) / total
    cool = sum(1 for (x, y, rgb) in cells if rgb[2] > rgb[0] + 0.15) / total
    pad = np.pad(opaque.astype(np.int32), 1, mode='constant')
    perim = int(np.abs(np.diff(pad, axis=0)).sum() + np.abs(np.diff(pad, axis=1)).sum())
    roundness = min(1.0, (4 * np.pi * float(opaque.sum())) / max(1.0, float(perim * perim)))
    clamp = lambda v, a, b: max(a, min(b, float(v)))
    stats = {
        'movementSpeed': round(clamp(1.02 + 0.15 * cool - 0.08 * warm, 0.95, 1.15), 2),
        'maxHealth': round(clamp(1.3 + 0.55 * coverage + 0.25 * roundness, 1.3, 1.85), 2),
        'bodyDamage': round(clamp(1.6 + 0.6 * warm + 0.4 * (1 - roundness), 1.4, 2.0), 2),
        'cameraSizeMultiplier': 1.06,
    }
    bright = max(pal, key=lambda c: sum(c)) if pal else (120, 160, 210)
    body = {
        'movementSpeed': stats['movementSpeed'],
        'maxHealth': stats['maxHealth'],
        'bodyDamage': stats['bodyDamage'],
        'cameraSizeMultiplier': stats['cameraSizeMultiplier'],
        'sides': 1,
        'color': {'r': bright[0], 'g': bright[1], 'b': bright[2]},
        'turrets': [],
        'auras': [],
        'visualElements': runs,
    }
    result = {
        'name': 'synapse',
        'generated_from': 'tank_nn.py',
        'seed': args.seed,
        'blend': args.blend,
        'latent': [round(float(v), 4) for v in z],
        'final_loss': round(losses[-1], 8),
        'sprite_counts': by_kind,
        'palette': [{'r': c[0], 'g': c[1], 'b': c[2]} for c in pal],
        'metrics': {'coverage': round(coverage, 4), 'warm': round(warm, 4), 'cool': round(cool, 4), 'roundness': round(roundness, 4)},
        'stats': stats,
        'body': body,
    }
    (ROOT / 'neural' / 'generated_body.json').write_text(json.dumps(result, indent=2))
    (ROOT / 'neural' / 'tankData_synapse.js').write_text(
        "_(bodies, {\n  'synapse': " + json.dumps(body, separators=(',', ':')) + ",\n})\n"
    )
    print('generated palette:', pal)
    print('cells:', len(cells), 'runs:', len(runs), 'metrics:', result['metrics'])
    print('stats:', stats)
    print('wrote neural/generated_body.json, neural/tankData_synapse.js, neural/decoded_body.png')


if __name__ == '__main__':
    main()
