"""Convert a supported private drawing to a reviewable ClearSquare draft."""

import json
import re
import sys
from collections import defaultdict
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path

from shapely import LineString, Point, Polygon, STRtree, polygonize, union_all


class NeedsReview(ValueError):
    """The source cannot be interpreted safely by this importer."""


@dataclass
class Shape:
    polygon: Polygon
    layer: str = ""


@dataclass
class Label:
    text: str
    point: Point
    confidence: float = 1
    axis: str = ""
    ink: str = ""


PLOT_LABEL = re.compile(r"(?<![\w.,])(?:(?:PLOT|PARCEL)(?:\s+NO\.?)?\s*[:#.-]?\s*)?"
                        r"([A-Z]?\d{1,5}[A-Z]?(?:\s*[-–]\s*\d{1,5}[A-Z]?)?)(?![\w.,])", re.I)
AREA = re.compile(r"(?<![\d,.])((?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3}|\d+)(?:\.\d+)?)\s*"
                  r"(?:sq\.?\s*(ft|feet|yd|yards?|m|metres?|meters?)\b|(ft|yd|m)[²2])", re.I)
DIMENSIONS = re.compile(r"(\d+(?:\.\d+)?\s*(?:ft|m|yd)?\s*[x×]\s*\d+(?:\.\d+)?\s*(?:ft|m|yd)\b)", re.I)
ROAD = re.compile(r"\b(?:roads?|streets?|lanes?|carriageways?)\b", re.I)
AMENITY = re.compile(r"\b(?:parks?|gardens?|playgrounds?|amenit(?:y|ies)|open spaces?)\b", re.I)
BOUNDARY = re.compile(r"\bboundar(?:y|ies)\b", re.I)
PLOT_LAYER = re.compile(r"\b(?:plots?|parcels?|lots?)\b", re.I)
AREA_UNITS = {"ft": "sq_ft", "feet": "sq_ft", "yd": "sq_yd", "yard": "sq_yd",
              "yards": "sq_yd", "m": "sq_m", "metre": "sq_m", "metres": "sq_m",
              "meter": "sq_m", "meters": "sq_m"}
OCR_NUMBER = re.compile(r"(?:(?:plot|parcel)\s*#?\s*)?([A-Z]?\d{1,5}[A-Z]?)", re.I)
OCR_R_AREA = re.compile(r"\d{1,4}(?:\.\d{0,3})?\s*R", re.I)
OCR_EDGE = re.compile(r"""(\d{1,3})\s*(?:['′’](?:\s*[-–]?\s*(\d{1,2})\s*["″”'′’]?)?|[-–]\s*(\d{1,2})\s*["″”])""")
OCR_ROAD_WIDTH = re.compile(r"""\b(\d{1,3})\s*(?:FT|FEET|['′])\s*(?:WIDE\s*)?ROAD\b""", re.I)


def add_shape(shapes, points, layer=""):
    if not 3 <= len(points) <= 1000:
        return
    polygon = Polygon([(round(x, 6), round(y, 6)) for x, y in points])
    if polygon.is_valid and polygon.area > 0 and not polygon.interiors:
        shapes.append(Shape(polygon, layer))


def dxf_geometry(path):
    import ezdxf

    drawing = ezdxf.readfile(path)
    # Normalize model-space coordinates to metres when the drawing declares its units.
    scale = {1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 7: 1000, 10: 0.9144}.get(drawing.units)
    if scale is None:
        raise NeedsReview("DXF units are missing or unsupported. Set the drawing units and re-export.")
    shapes, labels = [], []
    model = drawing.modelspace()
    if len(model) > 40000:
        raise NeedsReview("Export the relevant phase only. This drawing contains too many objects.")
    for entity in model:
        if entity.dxf.get("paperspace", 0):
            continue
        layer = re.sub(r"[_-]", " ", entity.dxf.layer)
        kind = entity.dxftype()
        if kind == "LWPOLYLINE" and entity.closed and not entity.has_arc:
            points = [(p.x * scale, p.y * scale) for p in entity.vertices_in_wcs()]
            add_shape(shapes, points, layer)
        elif kind == "POLYLINE" and entity.is_closed and entity.is_2d_polyline:
            if any(v.dxf.get("bulge", 0) for v in entity.vertices):
                continue
            points = [(p.x * scale, p.y * scale) for p in entity.points_in_wcs()]
            add_shape(shapes, points, layer)
        elif kind in {"TEXT", "MTEXT"}:
            text = entity.plain_text()
            position = entity.dxf.insert if kind == "MTEXT" else entity.get_placement()[1]
            labels.append(Label(text, Point(position.x * scale, position.y * scale)))
    return shapes, labels, "metres", "up", []


def pdf_geometry(path):
    import pdfplumber
    from cad_pdf import outlined_cad_faces
    from ocr import read_plan

    notes = []
    with pdfplumber.open(path) as pdf:
        if len(pdf.pages) != 1:
            raise NeedsReview("Export the layout as a single vector PDF page.")
        page = pdf.pages[0]
        shapes, segments = [], []
        if len(page.lines) + len(page.curves) + len(page.rects) > 10000 or len(page.chars) > 50000:
            raise NeedsReview("This PDF is too complex. Export a simplified vector PDF or DXF.")
        words = page.extract_words()
        faces, closures = outlined_cad_faces(page) if not words else ([], 0)
        if faces:
            bounds = union_all(faces).bounds
            notes.append("CAD stroke centres were joined to recover closed faces. Check them against the PDF.")
            if closures:
                notes.append(f"{closures} road end inferred from hatch marks. Confirm its extent.")
            labels = [Label(r.text, Point(r.x, r.y), r.confidence, r.axis, r.ink)
                      for r in read_plan(path, bounds, faces)]
            if not labels:
                raise NeedsReview("OCR could not recover readable layout labels from this PDF.")
            return [Shape(face) for face in faces], labels, "pdf_points", "down", notes
        for rect in page.rects:
            add_shape(shapes, [(rect["x0"], rect["top"]), (rect["x1"], rect["top"]),
                               (rect["x1"], rect["bottom"]), (rect["x0"], rect["bottom"])])
        for curve in page.curves:
            points = []
            for command, *coordinates in curve.get("path", []):
                if command == "m":
                    if len(points) > 1:
                        segments.append(LineString(points))
                    points = [coordinates[0]]
                elif command == "l" and points:
                    points.append(coordinates[0])
                elif command == "h" and len(points) >= 3:
                    add_shape(shapes, points)
                    points = []
                else:
                    # Do not replace curves with straight segments.
                    points = []
            if len(points) > 1:
                segments.append(LineString(points))
        segments.extend(LineString([(line["x0"], line["top"]), (line["x1"], line["bottom"])])
                        for line in page.lines)
        if segments:
            noded = union_all(segments, grid_size=0.01)
            for polygon in polygonize(list(getattr(noded, "geoms", [noded]))).geoms:
                if not polygon.interiors:
                    add_shape(shapes, list(polygon.exterior.coords))
        labels = [Label(word["text"], Point((word["x0"] + word["x1"]) / 2,
                                             (word["top"] + word["bottom"]) / 2))
                  for word in words]
    if not labels and shapes:
        labels = [Label(r.text, Point(r.x, r.y), r.confidence, r.axis, r.ink) for r in read_plan(path)]
    if not labels:
        raise NeedsReview("No readable labels and usable vector outlines were recovered. Try a clearer vector export.")
    return shapes, labels, "pdf_points", "down", notes


def classify(text):
    for kind, pattern in (("boundary", BOUNDARY), ("road", ROAD), ("amenity", AMENITY)):
        if pattern.search(text):
            return kind
    return None


def stable_key(kind, label):
    return f"{kind}-{sha256(label.casefold().encode()).hexdigest()[:24]}"


def output_ring(polygon):
    return [[round(x, 6), round(y, 6)] for x, y in polygon.exterior.coords]


def ocr_plot_candidates(texts, prefer_magenta):
    candidates = set()
    for label in texts:
        minimum = 0.60 if label.ink == "magenta" else 0.86
        if label.confidence < minimum or (prefer_magenta and label.ink != "magenta"):
            continue
        text = OCR_R_AREA.sub(" ", label.text) if label.ink == "magenta" else label.text
        if label.ink == "magenta" and re.fullmatch(r"O\d", text):
            text = "0" + text[1]
        if match := OCR_NUMBER.fullmatch(text.strip()):
            candidates.add(match[1].upper())
    return candidates


def ocr_measurements(texts, polygon):
    """Keep recognized edge labels separate from reported or calculated plot area."""
    x0, y0, x1, y1 = polygon.bounds
    sides = defaultdict(set)
    for reading in texts:
        if reading.confidence < 0.73 or reading.ink:
            continue
        match = OCR_EDGE.fullmatch(reading.text.strip())
        if not match:
            continue
        inches = match[2] or match[3]
        if int(match[1]) <= 0 or (inches and int(inches) >= 12):
            continue
        x, y = reading.point.x, reading.point.y
        if reading.axis == "vertical":
            side = "Left" if x - x0 < x1 - x else "Right"
        else:
            side = "Top" if y - y0 < y1 - y else "Bottom"
        dimension = f"{match[1]}′" + (f"{inches}″" if inches else "")
        sides[side].add(dimension)
    return " · ".join(f"{side} {next(iter(sides[side]))}" for side in ("Top", "Right", "Bottom", "Left")
                      if len(sides[side]) == 1)


def prepare(path, original_name):
    adapter = {".pdf": pdf_geometry, ".dxf": dxf_geometry}[Path(original_name).suffix.lower()]
    shapes, labels, unit, y_axis, warnings = adapter(path)
    if not shapes or len(shapes) > 3000 or len(labels) > 10000:
        raise NeedsReview("No usable closed layout was found, or the drawing is too complex. Export one phase.")
    # Assign each label to the smallest enclosing shape so a site outline cannot swallow plot labels.
    indexed = STRtree([shape.polygon for shape in shapes])
    assigned = [[] for _ in shapes]
    for label in labels:
        candidates = indexed.query(label.point, predicate="covered_by")
        if len(candidates):
            smallest = min(candidates, key=lambda i: (shapes[i].polygon.area, i))
            assigned[smallest].append(label)

    plots, features, measurements = [], [], {}
    used_ocr = any(label.axis for label in labels)
    prefer_magenta = used_ocr and sum(label.ink == "magenta" and OCR_NUMBER.fullmatch(label.text) is not None
                                    for label in labels) >= 2
    if used_ocr:
        warnings.append("Labels and measurements were read by OCR. Compare them with the original.")
    used_labels, unlabelled = set(), 0
    for index, shape in enumerate(shapes):
        texts = assigned[index]
        joined = " ".join(label.text for label in texts)
        kind = classify(shape.layer) or (None if PLOT_LAYER.search(shape.layer) else classify(joined))
        if used_ocr and kind in {"boundary", "amenity"}:
            # A nearby legend cannot establish these features in an OCR-only draft.
            kind = None
        ring = output_ring(shape.polygon)
        if kind:
            widths = sorted({int(match[1]) for match in OCR_ROAD_WIDTH.finditer(joined)}) if used_ocr else []
            feature_label = "Road (" + ", ".join(str(width) for width in widths) + " ft)" if widths else kind.title()
            features.append({"key": f"{kind}-{index + 1}", "label": feature_label, "kind": kind, "ring": ring})
            continue
        # Remove measurements before reading plot IDs so 120 m² does not become plot 120.
        label_text = AREA.sub(" ", DIMENSIONS.sub(" ", joined))
        candidates = (ocr_plot_candidates(texts, prefer_magenta) if used_ocr else
                      {m[1].upper().replace(" ", "").replace("–", "-")
                       for m in PLOT_LABEL.finditer(label_text)})
        if len(candidates) != 1:
            if candidates or PLOT_LAYER.search(shape.layer):
                unlabelled += 1
            continue
        label = candidates.pop()
        if label in used_labels:
            raise NeedsReview(f"Plot label {label} matched more than one shape. Check the source labels.")
        used_labels.add(label)
        key = stable_key("plot", label)
        areas = {(m[1], AREA_UNITS[(m[2] or m[3]).lower()]) for m in AREA.finditer(joined)}
        area, area_unit = None, "sq_m"
        if len(areas) == 1:
            raw, area_unit = areas.pop()
            parsed_area = float(raw.replace(",", ""))
            if 0 < parsed_area <= 1e12:
                area = parsed_area
        dimensions = {match[1] for match in DIMENSIONS.finditer(joined)}
        if len(dimensions) == 1:
            measurements[key] = " ".join(dimensions.pop().split())
        if used_ocr and (edges := ocr_measurements(texts, shape.polygon)):
            measurements[key] = edges
        printed_r = {re.sub(r"\s+", "", label.text.upper()) for label in texts
                     if used_ocr and label.ink == "red" and label.confidence >= 0.62
                     and OCR_R_AREA.fullmatch(label.text.replace("O", "0"))}
        notes = []
        if len(printed_r) == 1:
            notes.append(f"OCR area label: {printed_r.pop().replace('O', '0')} (confirm value and unit).")
        if used_ocr and any(reading.ink == "magenta" and reading.confidence < 0.78 for reading in texts):
            notes.append("Confirm the plot number against the PDF.")
        plots.append({"key": key, "label": label, "kind": "group" if "-" in label else "plot",
                      "source_area": area, "area_unit": area_unit, "aliases": [], "note": " ".join(notes), "ring": ring})
    if not plots:
        raise NeedsReview("No labelled plot polygons were found. Use closed paths and place plot labels inside them.")
    if sum(f["kind"] == "boundary" for f in features) > 1:
        raise NeedsReview("More than one site boundary was found. Export the intended phase with one boundary.")
    if unlabelled:
        warnings.append(f"{unlabelled} plot candidates had ambiguous or missing labels.")
    if not any(f["kind"] == "road" for f in features):
        warnings.append("No closed road polygon could be identified. Compare roads with the source.")
    missing_areas = sum(p["source_area"] is None for p in plots)
    if missing_areas:
        warnings.append(f"{missing_areas} plots have no confirmed printed area.")
    if used_ocr:
        partial = sum(measurements.get(p["key"], "").count("′") < 4 for p in plots)
        if partial:
            warnings.append(f"Verify missing or uncertain edge measurements on {partial} plots.")
    if unit == "pdf_points":
        warnings.append("Set the scale during map placement. PDF page units are unscaled.")
    draft = {"format": "apexplot-layout-v1", "coordinates": "local", "unit": unit, "y_axis": y_axis,
             "title": Path(original_name).stem[:160].strip().ljust(2, "-"),
             "notes": "Automatically prepared. Compare labels, geometry and sizes with the source. " + " ".join(warnings),
             "plots": plots, "features": features}
    if (len(plots) > 500 or len(features) > 100
            or sum(len(item["ring"]) for item in plots + features) > 20000
            or len(json.dumps(draft).encode()) > 700000):
        raise NeedsReview("The draft exceeds the layout limits. Split the drawing by phase.")
    return {"draft": draft, "sizes": measurements,
            "feedback": " ".join(warnings) or "Compare the prepared draft with the source."}


if __name__ == "__main__":
    try:
        print(json.dumps(prepare(sys.argv[1], sys.argv[2]), allow_nan=False))
    except NeedsReview as error:
        print(json.dumps({"draft": None, "sizes": None, "feedback": str(error)}))
