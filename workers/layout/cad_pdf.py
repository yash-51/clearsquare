"""Recover vector faces from common CAD PDF exports with outlined lettering."""

from collections import defaultdict
from itertools import combinations
from math import dist

from shapely import LineString, Point, STRtree, get_parts, polygonize, union_all


PRIMARY_INKS = {(1, 0, 0), (0, 1, 0), (0, 0, 1)}
ROAD_INK = (1, 0, 0)


def midpoint(a, b):
    return ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)


def stroke_centres(curves):
    """CAD plots commonly paint thick straight strokes as adjacent filled triangles."""
    edges = defaultdict(list)
    for curve in curves:
        ink = curve["stroking_color"]
        if ink not in PRIMARY_INKS or not curve.get("fill") or len(curve["pts"]) != 4:
            continue
        points = list(dict.fromkeys(curve["pts"]))
        if len(points) != 3 or points[0] != curve["pts"][-1]:
            continue
        for a, b in combinations(points, 2):
            if dist(a, b) >= 8:
                edges[ink, tuple(sorted((a, b)))].append(next(p for p in points if p not in (a, b)))
    strokes = []
    for (ink, (a, b)), opposite in edges.items():
        if len(opposite) != 2:
            continue
        c, d = opposite
        pairs = min([((a, c), (b, d)), ((a, d), (b, c))],
                    key=lambda pairs: sum(dist(*pair) for pair in pairs))
        if max(dist(*pair) for pair in pairs) <= 3 and c != d:
            start, end = (midpoint(*pair) for pair in pairs)
            if dist(start, end) >= 8:
                strokes.append((ink, start, end))
    return strokes


def extend(a, b, tolerance):
    length = dist(a, b)
    dx, dy = ((b[i] - a[i]) * tolerance / length for i in (0, 1))
    return LineString([(a[0] - dx, a[1] - dy), (b[0] + dx, b[1] + dy)])


def hatch_ends(page, strokes):
    """Close a missing road end only where a row of hatch endpoints marks that edge."""
    lines = [LineString([a, b]) for _, a, b in strokes]
    index = STRtree(lines)
    loose_ends = []
    for i, (ink, a, b) in enumerate(strokes):
        if ink != ROAD_INK or dist(a, b) < 25:
            continue
        for end, other in ((a, b), (b, a)):
            neighbours = index.query(Point(end), predicate="dwithin", distance=5)
            if all(j == i for j in neighbours):
                loose_ends.append((end, other))
    ends = [Point(point) for line in page.lines for point in line["pts"]]
    if len(loose_ends) > 20 or not ends:
        return []
    hatch_index = STRtree(ends)
    closures = []
    for (a, side_a), (b, side_b) in combinations(loose_ends, 2):
        length = dist(a, b)
        if not 8 < length < 65:
            continue
        dx, dy = (b[0] - a[0]) / length, (b[1] - a[1]) / length
        directions = [((side[0] - end[0]) / dist(side, end), (side[1] - end[1]) / dist(side, end))
                      for end, side in ((a, side_a), (b, side_b))]
        if any(abs(vx * dx + vy * dy) > 0.3 for vx, vy in directions):
            continue
        if sum(u * v for u, v in zip(*directions)) < 0.95:
            continue
        cap = LineString([a, b])
        hits = [cap.project(ends[i]) / length for i in hatch_index.query(cap, predicate="dwithin", distance=2)]
        # Require hatch marks spread over the gap, rather than a few lines at an intersection.
        if len({int(position * 8) for position in hits if 0.05 < position < 0.95}) >= 6:
            closures.append((a, b))
    if len(closures) != len({point for pair in closures for point in pair}) / 2:
        return []
    return closures


def outlined_cad_faces(page):
    strokes = stroke_centres(page.curves)
    if not 8 <= len(strokes) <= 1200 or len({ink for ink, _, _ in strokes}) < 2:
        return [], 0
    closures = hatch_ends(page, strokes)
    edges = [extend(a, b, 5) for _, a, b in strokes]
    edges.extend(extend(a, b, 5) for a, b in closures)
    faces = polygonize(get_parts(union_all(edges, grid_size=0.01))).geoms
    return [face for face in faces if face.area >= 20 and not face.interiors], len(closures)
