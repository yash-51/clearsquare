"""Offline OCR for a rendered plan. Coordinates are returned in PDF page points."""

import os
import re
from dataclasses import dataclass


@dataclass
class Reading:
    text: str
    x: float
    y: float
    confidence: float
    axis: str
    ink: str = ""


EDGE_TEXT = re.compile(r"""(?:\d{1,3}['′’](?:[-–]?\d{1,2}["″”'′’]?)?|\d{1,3}[-–]\d{1,2}["″”])""")


def edge_windows(face):
    from shapely import LineString

    x0, y0, x1, y1 = face.bounds
    w, h = x1 - x0, y1 - y0
    x, y = (x0 + x1) / 2, (y0 + y1) / 2
    if min(w, h) < 20:
        return
    across = face.intersection(LineString([(x0 - 1, y), (x1 + 1, y)]))
    vertical = face.intersection(LineString([(x, y0 - 1), (x, y1 + 1)]))
    if across.geom_type != "LineString" or vertical.geom_type != "LineString":
        return
    actual_left, _, actual_right, _ = across.bounds
    _, actual_top, _, actual_bottom = vertical.bounds
    length_x, length_y = min(24, w * 0.34), min(24, h * 0.34)
    inset_x, inset_y = min(11, w * 0.20), min(11, h * 0.20)
    yield (x - length_x, actual_top + 1, x + length_x, actual_top + inset_y), "horizontal"
    yield (x - length_x, actual_bottom - inset_y, x + length_x, actual_bottom - 1), "horizontal"
    yield (actual_left + 1, y - length_y, actual_left + inset_x, y + length_y), "vertical"
    yield (actual_right - inset_x, y - length_y, actual_right - 1, y + length_y), "vertical"


def read_plan(path, bounds=None, faces=()):
    import numpy as np
    import pypdfium2
    import tesserocr
    from PIL import Image, ImageOps

    with pypdfium2.PdfDocument(path) as document:
        page = document[0]
        width, height = page.get_size()
        scale = min(4.5, 5200 / max(width, height))
        bitmap = page.render(scale=scale)
        try:
            image = bitmap.to_pil().convert("RGB")
        finally:
            bitmap.close()
    left = top = 0
    if bounds:
        x1, y1, x2, y2 = bounds
        left, top = max(0, int((x1 - 12) * scale)), max(0, int((y1 - 12) * scale))
        image = image.crop((left, top, min(image.width, int((x2 + 12) * scale)),
                            min(image.height, int((y2 + 12) * scale))))
    rgb = np.asarray(image)
    red, green, blue = (rgb[:, :, i].astype("int16") for i in range(3))
    inks = {"magenta": (red > 155) & (blue - green > 65) & (blue > 150),
            "red": (red > 155) & (red - blue > 85) & (red - green > 85)}
    options = {"path": os.environ["TESSDATA_PREFIX"]} if os.environ.get("TESSDATA_PREFIX") else {}
    readings = []
    with tesserocr.PyTessBaseAPI(lang="eng", psm=tesserocr.PSM.SPARSE_TEXT, **options) as engine:
        for rotation in (0, 90, 270):
            board = image if not rotation else image.rotate(rotation, expand=True)
            engine.SetImage(board)
            engine.SetSourceResolution(300)
            engine.Recognize()
            iterator = engine.GetIterator()
            if iterator is None:
                continue
            level = tesserocr.RIL.TEXTLINE
            for line in tesserocr.iterate_level(iterator, level):
                text = line.GetUTF8Text(level)
                box = line.BoundingBox(level)
                confidence = line.Confidence(level) / 100
                if not text or not box or confidence < 0.55:
                    continue
                x, y = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
                if rotation == 90:
                    x, y = image.width - y, x
                elif rotation == 270:
                    x, y = y, image.height - x
                axis = "horizontal" if rotation == 0 else "vertical"
                readings.append(Reading(text.strip(), (left + x) / scale, (top + y) / scale,
                                        confidence, axis))
        engine.SetPageSegMode(tesserocr.PSM.SINGLE_LINE)
        labelled_faces = []
        for face in faces:
            if face.area < 30 or len(readings) > 1000:
                continue
            x0, y0, x1, y1 = face.bounds
            inset_x, inset_y = (x1 - x0) * 0.17, (y1 - y0) * 0.15
            a = max(0, round((x0 + inset_x) * scale) - left)
            b = max(0, round((y0 + inset_y) * scale) - top)
            c = min(image.width, round((x1 - inset_x) * scale) - left)
            d = min(image.height, round((y1 - inset_y) * scale) - top)
            for ink, mask in inks.items():
                crop = mask[b:d, a:c]
                ys, xs = np.where(crop)
                if len(xs) < 20 or len(xs) > 12000:
                    continue
                x_min, x_max = xs.min(), xs.max() + 1
                y_min, y_max = ys.min(), ys.max() + 1
                if not 4 < x_max - x_min < 225 or not 8 < y_max - y_min < 100:
                    continue
                clean = Image.fromarray(np.where(crop[y_min:y_max, x_min:x_max], 0, 255).astype("uint8"))
                engine.SetVariable("tessedit_char_whitelist", "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ." if ink == "red"
                                   else "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ")
                engine.SetImage(ImageOps.expand(clean, border=14, fill=255))
                engine.SetSourceResolution(300)
                text = engine.GetUTF8Text().strip()
                score = engine.MeanTextConf() / 100
                if text and score >= 0.55:
                    readings.append(Reading(text, (left + a + (x_min + x_max) / 2) / scale,
                                            (top + b + (y_min + y_max) / 2) / scale,
                                            score, "horizontal", ink))
                    if ink == "magenta" and re.fullmatch(r"[A-Z]?\d+[A-Z]?", text):
                        labelled_faces.append(face)
        # Close crops recover dimensions missed by page OCR, particularly rotated side labels.
        black = (red < 125) & (green < 125) & (blue < 125)
        engine.SetVariable("tessedit_char_whitelist", "0123456789'\"-")
        for face in labelled_faces[:80]:
            for (x0, y0, x1, y1), axis in edge_windows(face):
                a, b = max(0, int(x0 * scale) - left), max(0, int(y0 * scale) - top)
                c, d = int(x1 * scale) - left, int(y1 * scale) - top
                crop = black[b:d, a:c]
                if not crop.size or np.count_nonzero(crop) < 20:
                    continue
                raw = Image.fromarray(np.where(crop, 0, 255).astype("uint8"))
                for rotation in ((0,) if axis == "horizontal" else (90, 270)):
                    engine.SetImage(ImageOps.expand(raw.rotate(rotation, expand=True), border=12, fill=255))
                    engine.SetSourceResolution(300)
                    compact = "".join(engine.GetUTF8Text().split())
                    score = engine.MeanTextConf() / 100
                    if score >= 0.76 and EDGE_TEXT.fullmatch(compact):
                        readings.append(Reading(compact, (left + (a + c) / 2) / scale,
                                                (top + (b + d) / 2) / scale, score, axis))
                        break
    return readings
