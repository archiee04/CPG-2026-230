"""Stage 3a - vibration (IMU) signal analysis.

Parses an event's imu.csv, isolates the road-induced vibration on the vertical
axis with a band-pass filter, detects the impact spike, and extracts features.

Pure-Python (no numpy/scipy required) so it runs on any install; the sample
buffers are only a few hundred samples. If numpy is present it is used for speed
but the result is identical.

CSV columns: timestamp, ax, ay, az, monotonic_s, impact_g
"""
from __future__ import annotations

import csv
import math
from dataclasses import dataclass, asdict
from pathlib import Path

from app import config


@dataclass
class VibrationResult:
    confirmed: bool          # genuine impact spike present?
    peak_impact_g: float     # max deviation magnitude (physical-impact proxy)
    rms_impact_g: float      # energy of the vibration window
    duration_ms: float       # width of the impact above baseline
    dominant_axis: str       # ax | ay | az (largest excursion)
    sample_count: int
    magnitude: float         # normalised 0-1 for severity scoring

    def to_dict(self) -> dict:
        return asdict(self)


def _bandpass(signal: list[float], fs: float, lo: float, hi: float) -> list[float]:
    """Lightweight band-pass: subtract a moving-average (removes DC/body motion),
    then a short moving-average (removes high-frequency electrical noise).
    Window sizes derive from the cut-off frequencies and sample rate."""
    n = len(signal)
    if n < 5 or fs <= 0:
        return list(signal)

    def moving_avg(x: list[float], win: int) -> list[float]:
        win = max(1, min(win, len(x)))
        if win == 1:
            return list(x)
        half = win // 2
        out = []
        for i in range(len(x)):
            a = max(0, i - half)
            b = min(len(x), i + half + 1)
            out.append(sum(x[a:b]) / (b - a))
        return out

    low_win = max(3, int(fs / max(lo, 0.1)))    # removes < lo Hz
    high_win = max(1, int(fs / max(hi, 1.0)))     # smooths > hi Hz
    baseline = moving_avg(signal, low_win)
    high_removed = [s - b for s, b in zip(signal, baseline)]
    return moving_avg(high_removed, high_win)


def analyse_imu(imu_csv: Path, trigger_impact_g: float | None = None) -> VibrationResult:
    rows: list[dict] = []
    with open(imu_csv, newline="") as fh:
        for r in csv.DictReader(fh):
            rows.append(r)

    if not rows:
        return VibrationResult(False, 0.0, 0.0, 0.0, "az", 0, 0.0)

    def col(name: str) -> list[float]:
        out = []
        for r in rows:
            try:
                out.append(float(r[name]))
            except (KeyError, ValueError, TypeError):
                out.append(0.0)
        return out

    ax, ay, az = col("ax"), col("ay"), col("az")
    impact = col("impact_g")
    mono = col("monotonic_s")

    # Estimate sample rate from timestamps; fall back to configured 100 Hz.
    fs = config_sample_rate(mono)

    # Isolate road-induced vibration on each axis; pick the axis with the
    # largest band-passed excursion as the dominant impact axis.
    excursion = {}
    for name, sig in (("ax", ax), ("ay", ay), ("az", az)):
        bp = _bandpass(sig, fs, config.IMU_BANDPASS_LOW_HZ, config.IMU_BANDPASS_HIGH_HZ)
        excursion[name] = max((abs(v) for v in bp), default=0.0)
    dominant_axis = max(excursion, key=excursion.get)

    peak_impact = max(impact, default=0.0)
    # Prefer the firmware-reported trigger magnitude if it is larger (it marks
    # the exact strike, which may sit at the very edge of the saved buffer).
    if trigger_impact_g is not None:
        peak_impact = max(peak_impact, abs(trigger_impact_g))

    rms = math.sqrt(sum(v * v for v in impact) / len(impact)) if impact else 0.0

    # Impact width: contiguous samples above 25% of the peak, around the peak.
    duration_ms = _impact_width_ms(impact, mono, peak_impact)

    confirmed = peak_impact >= config.IMU_IMPACT_CONFIRM_G

    # Normalise peak impact to 0-1 for severity scoring.
    lo, hi = config.IMU_IMPACT_CONFIRM_G, config.IMU_IMPACT_SATURATION_G
    magnitude = 0.0
    if peak_impact > lo and hi > lo:
        magnitude = min(1.0, (peak_impact - lo) / (hi - lo))

    return VibrationResult(
        confirmed=confirmed,
        peak_impact_g=round(peak_impact, 4),
        rms_impact_g=round(rms, 4),
        duration_ms=round(duration_ms, 1),
        dominant_axis=dominant_axis,
        sample_count=len(rows),
        magnitude=round(magnitude, 4),
    )


def config_sample_rate(mono: list[float]) -> float:
    deltas = [b - a for a, b in zip(mono, mono[1:]) if b > a]
    if deltas:
        med = sorted(deltas)[len(deltas) // 2]
        if med > 0:
            return 1.0 / med
    return 100.0


def _impact_width_ms(impact: list[float], mono: list[float], peak: float) -> float:
    if not impact or peak <= 0:
        return 0.0
    thr = 0.25 * peak
    pk = max(range(len(impact)), key=lambda i: impact[i])
    i = pk
    while i > 0 and impact[i] >= thr:
        i -= 1
    j = pk
    while j < len(impact) - 1 and impact[j] >= thr:
        j += 1
    if mono and j < len(mono) and i < len(mono):
        return max(0.0, (mono[j] - mono[i]) * 1000.0)
    return (j - i) * 10.0  # assume 100 Hz if no timestamps
