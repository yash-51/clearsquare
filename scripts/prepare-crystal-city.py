"""Rebuild this one PDF fixture from shared vector-stroke centre lines.

Run with Python + pdfplumber. No CAD conversion or georeferencing is performed.
The fixed path indices are guarded by the source SHA-256; a new source needs review.
Adjacent PDF triangle pairs form thick strokes. Their centres define shared edges;
joins differing by <= 0.12 PDF points are represented by one shared node.
"""
import argparse
import hashlib
import json
from pathlib import Path
import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'src/fixtures/source-plans/crystal-city-phase-iii.pdf'
OUTPUT = ROOT / 'src/fixtures/crystal-city-geometry.json'
EXPECTED_SHA = '16a624159edfca0cc83155d237f7944a0a07028aa15c5d48711fa54e4600b811'
source_sha = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
if source_sha != EXPECTED_SHA:
    raise ValueError('Source changed. Review vector paths before rebuilding this fixture.')
with pdfplumber.open(SOURCE) as pdf:
    curves = pdf.pages[0].curves


def point(p):
    return [round(p[0], 6), round(p[1], 6)]


def middle(a, b):
    return point([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])


def stroke(index):
    a, b = curves[index]['pts'], curves[index + 1]['pts']
    return [middle(a[0], a[1]), middle(a[2], b[2])]


def chain(indices):
    result = []
    for index in indices:
        a, b = stroke(index)
        if not result:
            result.append(a)
        elif max(abs(a[d] - result[-1][d]) for d in [0, 1]) > .12:
            raise ValueError(f'Disconnected stroke at {index}')
        result.append(b)
    return sorted(result, key=lambda p: p[1])


def intersect(a, b):
    (x, y), (x2, y2) = a
    (u, v), (u2, v2) = b
    dx, dy, du, dv = x2-x, y2-y, u2-u, v2-v
    denominator = dx*dv-dy*du
    if abs(denominator) < 1e-10:
        raise ValueError('Parallel edges')
    t = ((u-x)*dv-(v-y)*du)/denominator
    return point([x+t*dx, y+t*dy])


def meeting(cut, path):
    # Allow small extension of the end stroke to meet a thick perpendicular stroke.
    path = sorted(path, key=lambda p: p[1])
    candidates = []
    for a, b in zip(path, path[1:]):
        p = intersect(cut, [a, b])
        distance = max(a[1]-p[1], p[1]-b[1], 0)
        candidates.append((distance, p))
    distance, p = min(candidates, key=lambda x: x[0])
    if distance > 2:
        raise ValueError('Cut does not meet source edge')
    return p


def section(path, start, end):
    return [start] + [p for p in sorted(path, key=lambda p: p[1]) if start[1] < p[1] < end[1]] + [end]


def join(*parts):
    result = []
    for part in parts:
        for p in part:
            if not result or result[-1] != p:
                result.append(p)
    if result[-1] == result[0]:
        result.pop()
    return result


north = stroke(272)
west = chain(range(114, 174, 2))
east = chain(range(174, 236, 2))
west_lower = chain(range(405, 427, 2))
west_outer = chain([*range(0, 98, 2), 1055])
verticals = [stroke(i) for i in [439, 437, 435, 433, 431, 429]]
upper_bottom = [stroke(i) for i in [397, 399, 401]]
lower_top, lower_bottom = stroke(403), stroke(1057)
# Shared intersections are computed once per column, then reused by both neighbours.
parcels = {}
sides = {}
bottoms = {}


def column(name, left, right, cuts, labels):
    left_nodes = [meeting(c, left) for c in cuts]
    right_nodes = [meeting(c, right) for c in cuts]
    all_left, all_right = [], []
    for i, label in enumerate(labels):
        l = section(left, left_nodes[i], left_nodes[i+1])
        r = section(right, right_nodes[i], right_nodes[i+1])
        parcels[str(label)] = join([l[0]], r, list(reversed(l)))
        all_left = join(all_left, l)
        all_right = join(all_right, r)
    sides[name] = (all_left, all_right)
    bottoms[name] = [left_nodes[-1], right_nodes[-1]]


column('west', west, verticals[0], [north, *[stroke(i) for i in [574,576,578,580]], upper_bottom[0]], [138,137,136,135,134])
column('inner-west', verticals[0], verticals[1], [north, *[stroke(i) for i in range(236,260,4)], upper_bottom[0]], [127,128,129,130,131,132,133])
column('middle-west', verticals[2], verticals[3], [north, *[stroke(i) for i in range(238,260,4)], upper_bottom[1]], [126,125,124,123,122,121,120])
column('middle-east', verticals[3], verticals[4], [north, *[stroke(i) for i in range(238,260,4)], upper_bottom[1]], [113,114,115,116,117,118,119])
column('east', verticals[5], east, [*[stroke(i) for i in range(260,272,2)], upper_bottom[2]], [112,111,110,109,108,107])
column('112A', verticals[5], stroke(4664), [north, stroke(260)], ['112A'])
column('group', west_lower, stroke(582), [lower_top, lower_bottom], ['101–105'])
column('amenity', stroke(582), stroke(584), [lower_top, lower_bottom], ['amenity'])
column('106', stroke(584), east, [lower_top, lower_bottom], [106])
amenity = parcels.pop('amenity')
# Include every adjacent parcel node along the roads: no independent straight-edge fits.
road_north = join(*[bottoms[k] for k in ['west','inner-west','middle-west','middle-east','east']])
road_south = [sides[k][0][0] for k in ['group','amenity','106']] + [sides['106'][1][0]]
access_east = join(sides['west'][0], sides['group'][0], section(west_lower, sides['group'][0][-1], west_lower[-1]))
access_west = section(west_outer, meeting([[0, access_east[0][1]],[2000, access_east[0][1]]], west_outer), meeting([[0,access_east[-1][1]],[2000,access_east[-1][1]]], west_outer))
roads = [
    join(access_east, list(reversed(access_west))),
    join(sides['inner-west'][1], list(reversed(sides['middle-west'][0]))),
    join(sides['middle-east'][1], list(reversed(join(sides['112A'][0], sides['east'][0]))))
]
roads.append(join(road_north, section(east, road_north[-1], road_south[-1])[1:], list(reversed(road_south))))
outline = join([sides['west'][0][0]], section(east, meeting(north,east), sides['106'][1][-1]), [sides['group'][0][-1]], list(reversed(sides['group'][0])), list(reversed(sides['west'][0])))
# Subdivision points from differently spaced parcel rows must also appear on their
# neighbour's shared edge. This only resolves rounding of the same source line;
# it is not polygon clipping or a relaxed overlap rule (2e-6 PDF points).
all_rings = [*parcels.values(), *roads, amenity, outline]
vertices = {tuple(p) for ring in all_rings for p in ring}

def node_ring(ring):
    result = []
    for a, b in zip(ring, ring[1:] + ring[:1]):
        dx, dy = b[0]-a[0], b[1]-a[1]
        length2 = dx*dx+dy*dy
        candidates = []
        for p in vertices:
            t = ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length2
            distance = abs((p[0]-a[0])*dy-(p[1]-a[1])*dx)/(length2**.5)
            if 0 < t < 1 and distance < .000002 and p != tuple(a) and p != tuple(b):
                candidates.append((t, list(p)))
        result.extend([a] + [p for _, p in sorted(candidates)])
    return result

parcels = {k: node_ring(v) for k, v in parcels.items()}
roads = [node_ring(r) for r in roads]
amenity, outline = node_ring(amenity), node_ring(outline)
result = {'source_sha256': source_sha, 'method': 'Shared PDF vector stroke centres; local display geometry, not survey alignment.', 'plots': parcels, 'roads': roads, 'amenity': amenity, 'outline': outline}
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true', help='Check reproducibility and GEOS topology without writing')
args = parser.parse_args()
serialized = json.dumps(result, indent=2, ensure_ascii=False)+'\n'
if args.check:
    if json.loads(OUTPUT.read_text()) != result:
        raise ValueError('Committed geometry differs from the source reconstruction')
    from shapely.geometry import Polygon
    from shapely.validation import explain_validity
    shapes = {key: Polygon(ring) for key, ring in parcels.items()}
    road_shapes = [Polygon(ring) for ring in roads]
    for name, shape in [*shapes.items(), *enumerate(road_shapes), ('amenity', Polygon(amenity)), ('display outline', Polygon(outline))]:
        if not shape.is_valid or shape.area <= 0:
            raise ValueError(f'{name}: {explain_validity(shape)}')
    for key, a in shapes.items():
        for other, b in shapes.items():
            if key < other and a.relate_pattern(b, 'T********'):
                raise ValueError(f'Parcel intersection: {key} / {other}')
        for index, road in enumerate(road_shapes):
            if a.relate_pattern(road, 'T********'):
                raise ValueError(f'Road intersection: {key} / {index+1}')
    print('Source reconstruction matches; 35 parcels, four roads, zero parcel/road or parcel/parcel interior intersections.')
else:
    OUTPUT.write_text(serialized)
    print(f'Wrote {len(parcels)} parcels and {len(roads)} roads to {OUTPUT}')
