"""Heuristic vision detector - a working placeholder for the YOLOv8 model.

It produces a deterministic, data-driven pseudo-confidence from image statistics
so the full pipeline (fusion -> severity -> storage -> dashboard) runs end-to-end
today, before trained weights exist. It is NOT a real pothole classifier; swap in
detectors/yolo.py once a .pt file is trained on the project's labelled dataset.

Signals combined per frame (all 0-1):
  * sharpness  - focus/edge energy (variance of a Laplacian-like kernel); a
                 crisp, in-focus road surface scores higher.
  * dark_blob  - presence of a localised dark region (potholes read as darker,
                 shadowed, irregular patches against the road).
  * texture    - mid-frequency roughness (broken asphalt is rougher than a clean
                 lane). Frames nearer the trigger instant are weighted slightly
                 higher, since the camera buffer is centred on the strike.
"""
from __future__ import annotations

import hashlib
from pathlib import Path

from app import config
from app.detectors.base import Detection, VisionResult

try:  # Pillow is the only third-party dependency of the heuristic.
    from PIL import Image, ImageFilter, ImageStat
    _HAVE_PIL = True
except Exception:  # pragma: no cover
    _HAVE_PIL = False


class HeuristicDetector:
    name = "heuristic"

    def detect(self, frames: list[Path]) -> VisionResult:
        if not frames:
            return VisionResult(False, 0.0, None, [], [], self.name, 0)

        scored: list[tuple[Path, float, list[float]]] = []
        n = len(frames)
        for idx, fp in enumerate(frames):
            # Centre-weight: frames near the middle of the buffer sit closest to
            # the impact instant.
            centre_w = 1.0 - 0.35 * abs((idx / max(1, n - 1)) - 0.5) * 2
            if _HAVE_PIL:
                conf, bbox = self._score_pil(fp)
            else:
                conf, bbox = self._score_fallback(fp)
            scored.append((fp, min(1.0, conf * centre_w), bbox))

        scored.sort(key=lambda t: t[1], reverse=True)
        best_fp, best_conf, best_bbox = scored[0]

        hits = [
            Detection(frame=fp.name, confidence=round(c, 4), bbox=b)
            for fp, c, b in scored
            if c >= config.VISION_CONFIDENCE_THRESHOLD
        ]
        return VisionResult(
            detected=best_conf >= config.VISION_CONFIDENCE_THRESHOLD,
            confidence=round(best_conf, 4),
            best_frame=best_fp.name,
            bbox=best_bbox,
            detections=hits,
            detector=self.name,
            frames_scored=n,
        )

    # -- scoring -----------------------------------------------------------
    def _score_pil(self, fp: Path) -> tuple[float, list[float]]:
        try:
            img = Image.open(fp).convert("L")
        except Exception:
            return self._score_fallback(fp)
        w, h = img.size
        small = img.resize((160, 120))

        # Sharpness: edge energy via FIND_EDGES, normalised.
        edges = small.filter(ImageFilter.FIND_EDGES)
        edge_mean = ImageStat.Stat(edges).mean[0] / 255.0
        sharpness = _sat(edge_mean * 3.2)

        # Texture: stddev of the greyscale (roughness of the surface).
        std = ImageStat.Stat(small).stddev[0] / 128.0
        texture = _sat(std)

        # Dark blob: fraction of notably dark pixels, concentrated in the lower
        # half (road surface, where a pothole would appear). Returns a coarse
        # bounding box around the darkest region.
        dark_frac, bbox = _dark_region(small)
        dark_blob = _sat(dark_frac * 4.0)

        conf = 0.45 * dark_blob + 0.30 * sharpness + 0.25 * texture
        # Keep it in a believable band so a real road frame reads as a plausible
        # (not perfect) detection.
        conf = 0.25 + 0.6 * conf
        return conf, bbox

    def _score_fallback(self, fp: Path) -> tuple[float, list[float]]:
        """No Pillow: derive a stable pseudo-confidence from file bytes so the
        pipeline still runs. Deterministic per file."""
        try:
            size = fp.stat().st_size
        except OSError:
            size = 0
        digest = hashlib.sha1(fp.name.encode()).digest()
        base = (digest[0] / 255.0) * 0.4 + 0.4
        # Larger JPEGs tend to carry more detail/texture.
        base += _sat(size / 60000.0) * 0.15
        return min(0.95, base), [0.35, 0.45, 0.3, 0.3]


def _sat(x: float) -> float:
    return 0.0 if x < 0 else 1.0 if x > 1 else x


def _dark_region(img) -> tuple[float, list[float]]:
    """Find the darkest concentrated region in the lower portion of the frame.
    Returns (dark_fraction, normalised_bbox[x,y,w,h])."""
    from PIL import Image  # local import; only called when PIL present

    w, h = img.size
    px = img.load()
    # Coarse 8x6 grid darkness map.
    gx, gy = 8, 6
    cell_w, cell_h = w // gx, h // gy
    darkest = None
    dark_cells = 0
    total_cells = gx * gy
    for cy in range(gy):
        for cx in range(gx):
            s = 0
            cnt = 0
            for yy in range(cy * cell_h, min((cy + 1) * cell_h, h)):
                for xx in range(cx * cell_w, min((cx + 1) * cell_w, w)):
                    s += px[xx, yy]
                    cnt += 1
            if cnt == 0:
                continue
            mean = s / cnt
            # weight lower-half cells (road surface)
            if mean < 70 and cy >= gy // 2:
                dark_cells += 1
            if darkest is None or mean < darkest[0]:
                darkest = (mean, cx, cy)
    frac = dark_cells / total_cells
    if darkest is None:
        return 0.0, [0.35, 0.5, 0.3, 0.3]
    _, cx, cy = darkest
    bx = max(0.0, (cx - 0.5) / gx)
    by = max(0.0, (cy - 0.5) / gy)
    bw = min(1.0 - bx, 2.0 / gx)
    bh = min(1.0 - by, 2.0 / gy)
    return frac, [round(bx, 3), round(by, 3), round(bw, 3), round(bh, 3)]
