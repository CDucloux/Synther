"""Jazz Bass vue de face (pouces, y vers le haut depuis le bas du corps), inclinée de 45 degrés et mise à l'échelle dans 24 x 24.

Produit les tracés de l'icône `bass` de src/components/Icon.svelte :
    python3 tools/jazz_bass_icon.py pickups knobs pegs neck2 pad=1.2
"""
import json, math, sys

BODY = [(1.15, 15.6), (1.9, 16.3), (2.9, 17.3), (3.9, 17.2), (4.7, 15.9), (5.2, 13.8), (4.9, 11.7),
        (5.5, 9.1), (6.6, 5.8), (6.2, 2.4), (3.8, 0.3), (0, -0.2), (-3.9, 0.3), (-6.4, 2.6),
        (-6.8, 6.4), (-5.9, 9.7), (-5.3, 12.0), (-5.8, 14.8), (-5.5, 17.6), (-4.4, 19.6),
        (-3.1, 19.9), (-2.1, 18.7), (-1.15, 16.4)]
HEAD = [(0.75, 38.0), (1.0, 41.5), (1.15, 44.6), (0.6, 46.2), (-0.8, 46.5), (-2.0, 45.6), (-2.5, 43.6),
        (-1.9, 41.0), (-1.2, 39.2), (-0.75, 38.2)]
NECK = [[(1.25, 16.0), (0.75, 38.0)], [(-1.25, 16.0), (-0.75, 38.0)]]
NECK1 = [[(0, 16.0), (0, 38.0)]]
PICKUPS = [[(-1.8, 10.8), (1.8, 10.8)], [(-1.8, 6.8), (1.8, 6.8)]]
BRIDGE = [[(-1.5, 3.4), (1.5, 3.4)]]
KNOBS = [(2.7, 3.1), (3.7, 4.6), (4.7, 6.1)]
PEGS = [[(-2.3, y), (-3.2, y)] for y in (39.8, 41.6, 43.4, 45.2)]

def catmull(points):
    """Courbe lisse passant par les points (Catmull-Rom vers Bézier)."""
    out = []
    pts = [points[0]] + points + [points[-1]]
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        out.append((c1, c2, p2))
    return out

def build(opts):
    shapes = [('curve', BODY), ('curve', HEAD)]
    shapes += [('line', l) for l in (NECK if 'neck2' in opts else NECK1)]
    if 'pickups' in opts: shapes += [('line', l) for l in PICKUPS]
    if 'bridge' in opts: shapes += [('line', l) for l in BRIDGE]
    if 'knobs' in opts: shapes += [('dot', [k]) for k in KNOBS]
    if 'pegs' in opts: shapes += [('line', l) for l in PEGS]
    ang = math.radians(45)
    def rot(p):
        x, y = p[0], -p[1]
        return (x * math.cos(ang) - y * math.sin(ang), x * math.sin(ang) + y * math.cos(ang))
    allp = [rot(p) for _, pts in shapes for p in pts]
    xs, ys = [p[0] for p in allp], [p[1] for p in allp]
    pad = float(opts.get('pad', 1.6))
    s = (24 - 2 * pad) / max(max(xs) - min(xs), max(ys) - min(ys))
    ox = 12 - s * (max(xs) + min(xs)) / 2
    oy = 12 - s * (max(ys) + min(ys)) / 2
    def T(p):
        x, y = rot(p)
        return f'{ox + s * x:.2f} {oy + s * y:.2f}'
    paths = []
    for kind, pts in shapes:
        if kind == 'curve':
            d = 'M' + T(pts[0]) + ''.join(f' C{T(a)} {T(b)} {T(c)}' for a, b, c in catmull(pts))
        elif kind == 'line':
            d = 'M' + T(pts[0]) + ' L' + T(pts[1])
        else:
            d = 'M' + T(pts[0]) + ' h0'
        paths.append(d)
    return paths

opts = dict(a.split('=') if '=' in a else (a, True) for a in sys.argv[1:])
print(json.dumps(build(opts)))
