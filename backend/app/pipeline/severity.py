"""Stage 6 - three-factor severity scoring.

Combines vibration magnitude (physical-impact proxy), detection confidence
(model certainty) and repetition count (how often the defect is observed) into a
0-100 severity index, banded exactly as the dashboard expects:

    score <= 30  Low | <= 60  Medium | <= 80  High | else  Critical
"""
from __future__ import annotations

import math

from app import config

Severity = str  # "Low" | "Medium" | "High" | "Critical"


def severity_from_score(score: float) -> Severity:
    if score <= 30:
        return "Low"
    if score <= 60:
        return "Medium"
    if score <= 80:
        return "High"
    return "Critical"


def repetition_factor(passes: int) -> float:
    """Saturating repetition weight in [0,1]: 1 pass is small, many passes -> ~1."""
    return 1.0 - math.exp(-max(0, passes) / config.SEV_REPETITION_K)


def score_record(vibration_magnitude: float, confidence: float, passes: int) -> dict:
    """Return the severity score (0-100), band, and the contributing factors."""
    vib = _clip01(vibration_magnitude)
    conf = _clip01(confidence)
    rep = repetition_factor(passes)

    raw = (
        config.SEV_W_VIBRATION * vib
        + config.SEV_W_CONFIDENCE * conf
        + config.SEV_W_REPETITION * rep
    )
    score = int(round(_clip01(raw) * 100))
    return {
        "score": score,
        "severity": severity_from_score(score),
        "factors": {
            "vibration": round(vib, 4),
            "confidence": round(conf, 4),
            "repetition": round(rep, 4),
        },
    }


def _clip01(x: float) -> float:
    return 0.0 if x < 0 else 1.0 if x > 1 else x
