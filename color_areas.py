"""Measure color areas in an image, skipping white/grey pixels, and compare images.

Usage:
    python color_areas.py IMAGE
    python color_areas.py REFERENCE.png MADE.png

Pixels are grouped into: black, bright gold, dark gold, bright red, dark red and
other saturated colors. White, grey and other low-saturation pixels are skipped.
The script also prints the most common exact RGB colors and can save a
classification map (when passed --map NAME) for visual checking.
"""
import colorsys
import os
import sys
from collections import Counter

from PIL import Image

BUCKETS = ['black', 'gold_bright', 'gold_dark', 'red_bright', 'red_dark', 'other']
BUCKET_COLORS = {
    'black': (0, 0, 0),
    'gold_bright': (245, 201, 75),
    'gold_dark': (140, 112, 25),
    'red_bright': (230, 95, 95),
    'red_dark': (110, 25, 25),
    'other': (80, 200, 255),
}


def classify(r, g, b):
    mx = max(r, g, b)
    mn = min(r, g, b)
    if mx <= 45:
        return 'black'
    sat = (mx - mn) / mx if mx else 0
    if sat < 0.22:
        return None  # white/grey/background: skip
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    hue = h * 360
    if 20 <= hue <= 70 and s >= 0.25:
        return 'gold_bright' if v >= 0.65 else 'gold_dark'
    if (hue <= 20 or hue >= 340) and s >= 0.25:
        return 'red_bright' if v >= 0.5 else 'red_dark'
    return 'other'


def analyze(path, map_path=None):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    pixels = list(im.getdata())
    buckets = Counter()
    exact = Counter()
    skipped = 0
    for r, g, b in pixels:
        bucket = classify(r, g, b)
        if bucket is None:
            skipped += 1
            continue
        buckets[bucket] += 1
        exact[(r, g, b)] += 1
    kept = sum(buckets.values())
    if map_path:
        out = Image.new('RGB', (w, h), (195, 198, 204))
        op = out.load()
        i = 0
        for y in range(h):
            for x in range(w):
                bucket = classify(*pixels[i])
                i += 1
                if bucket is not None:
                    op[x, y] = BUCKET_COLORS[bucket]
        out.save(map_path)
    return {
        'path': path, 'size': (w, h), 'kept': kept, 'skipped': skipped,
        'buckets': buckets, 'exact': exact,
    }


def print_report(res, top=12):
    kept = res['kept'] or 1
    print(f"Image: {res['path']}  ({res['size'][0]}x{res['size'][1]})")
    print(f"Kept (non white/grey): {res['kept']} px  | skipped white/grey: {res['skipped']} px")
    print("Color areas:")
    for name in BUCKETS:
        n = res['buckets'][name]
        if not n:
            continue
        print(f"  {name:<12} {n:>8} px  {n / kept * 100:6.2f}%")
    print(f"Top exact RGB colors:")
    for (r, g, b), n in res['exact'].most_common(top):
        print(f"  #{r:02x}{g:02x}{b:02x} ({r},{g},{b}): {n:>7} px  {n / kept * 100:5.2f}%")
    print()


def compare(a, b):
    ka = a['kept'] or 1
    kb = b['kept'] or 1
    print("Comparison (share of non white/grey pixels):")
    print(f"  {'bucket':<12} {'reference':>11} {'made':>11} {'diff':>8}")
    for name in BUCKETS:
        pa = a['buckets'][name] / ka * 100
        pb = b['buckets'][name] / kb * 100
        print(f"  {name:<12} {pa:10.2f}% {pb:10.2f}% {pb - pa:+7.2f}%")
    print()


def main(argv):
    map_name = None
    args = []
    i = 0
    while i < len(argv):
        if argv[i] == '--map' and i + 1 < len(argv):
            map_name = argv[i + 1]
            i += 2
            continue
        args.append(argv[i])
        i += 1
    if not args:
        print(__doc__)
        return 1
    results = []
    for arg in args:
        res = analyze(arg, map_name.replace('%s', os.path.splitext(os.path.basename(arg))[0]) if map_name else None)
        results.append(res)
        print_report(res)
    if len(results) >= 2:
        for i in range(1, len(results)):
            print(f"Reference: {results[0]['path']}  vs  {results[i]['path']}")
            compare(results[0], results[i])
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
