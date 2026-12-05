"""Stage 4 - decision-level (late) fusion.

Combines the already-classified outputs of the vibration and vision channels.
A detection is CONFIRMED only when both agree within the same trigger window:
a lone vibration spike (speed breaker / expansion joint) has no visual pothole,
and a spurious visual hit (shadow / wet patch) has no vibration spike. This is
the project's core false-positive-rejection claim.
"""
from __future__ import annotations

from dataclasses import dataclass

from app import config
from app.detectors.base import VisionResult
from app.pipeline.imu_analysis import VibrationResult


@dataclass
class FusionResult:
    confirmed: bool
    reason: str
    vibration_confirmed: bool
    vision_confirmed: bool


def fuse(vib: VibrationResult, vis: VisionResult) -> FusionResult:
    vib_ok = vib.confirmed
    vis_ok = vis.detected

    if config.FUSION_REQUIRE_BOTH:
        confirmed = vib_ok and vis_ok
    else:
        confirmed = vib_ok or vis_ok

    if vib_ok and vis_ok:
        reason = "Confirmed: vibration spike and visual detection agree"
    elif vib_ok and not vis_ok:
        reason = "Rejected: vibration spike with no visual pothole (likely speed breaker / joint)"
    elif vis_ok and not vib_ok:
        reason = "Rejected: visual hit with no vibration spike (likely shadow / wet patch)"
    else:
        reason = "Rejected: neither channel confirmed"

    if not config.FUSION_REQUIRE_BOTH and confirmed and not (vib_ok and vis_ok):
        reason = "Unconfirmed single-channel detection kept (recall mode)"

    return FusionResult(
        confirmed=confirmed,
        reason=reason,
        vibration_confirmed=vib_ok,
        vision_confirmed=vis_ok,
    )
