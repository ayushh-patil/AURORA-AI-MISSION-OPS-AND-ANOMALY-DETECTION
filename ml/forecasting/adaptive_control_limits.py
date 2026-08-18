"""
Adaptive & Phase-Aware Statistical Process Control (SPC) Limits for Spacecraft Telemetry.

Overcomes the static 3-sigma limitation identified in IEEE Access 2026:
Static Shewhart limits (UCL = mu + 3*sigma, LCL = mu - 3*sigma) cause high false-alarm rates
during natural orbital thermal cycles and eclipse transitions.

ASTRA Dynamic Conformal Limits adaptively modulate bounds:
  UCL(t) = mu(t) + k * sigma(t) * PhaseMultiplier(t)
  LCL(t) = mu(t) - k * sigma(t) * PhaseMultiplier(t)
"""
from __future__ import annotations

import math
from typing import Dict, Any, List, Tuple, Optional
import numpy as np


class AdaptiveControlLimits:
    """
    Dynamic Statistical Process Control evaluator with orbital phase awareness.
    """

    def __init__(self, k_sigma: float = 3.0, window_size: int = 24) -> None:
        self.k_sigma = k_sigma
        self.window_size = window_size

    def compute_static_limits(self, history: np.ndarray) -> Tuple[float, float, float]:
        """Traditional Shewhart 3-sigma limits (as in IEEE 2026 paper)."""
        if len(history) == 0:
            return 0.0, 1.0, -1.0
        mean = float(np.mean(history))
        std = float(np.std(history))
        std = max(std, 1e-4)
        ucl = mean + self.k_sigma * std
        lcl = mean - self.k_sigma * std
        return mean, ucl, lcl

    def compute_dynamic_envelope(
        self,
        forecast_values: np.ndarray,
        history: np.ndarray,
        in_eclipse_mask: Optional[np.ndarray] = None
    ) -> Dict[str, np.ndarray]:
        """
        Computes dynamic, phase-adaptive upper and lower control envelopes for forecasted series.
        """
        history_std = float(np.std(history)) if len(history) > 0 else 0.05
        history_std = max(history_std, 1e-4)

        n_steps = len(forecast_values)
        if in_eclipse_mask is None:
            # Synthetic 24-step orbital cycle (e.g. 35% eclipse, 65% sunlit)
            t = np.linspace(0, 2 * np.pi, n_steps)
            phase_modulation = 1.0 + 0.35 * np.cos(t)
        else:
            phase_modulation = np.where(in_eclipse_mask, 1.4, 1.0)

        # Dynamic uncertainty expands gently as forecast horizon increases
        horizon_expansion = np.linspace(1.0, 1.35, n_steps)

        dynamic_margin = self.k_sigma * history_std * phase_modulation * horizon_expansion
        dynamic_ucl = forecast_values + dynamic_margin
        dynamic_lcl = forecast_values - dynamic_margin

        # Static limits for comparison
        mean, static_ucl_val, static_lcl_val = self.compute_static_limits(history)
        static_ucl = np.full(n_steps, static_ucl_val)
        static_lcl = np.full(n_steps, static_lcl_val)

        return {
            "forecast": forecast_values,
            "dynamic_ucl": dynamic_ucl,
            "dynamic_lcl": dynamic_lcl,
            "static_ucl": static_ucl,
            "static_lcl": static_lcl,
            "baseline_mean": mean,
        }
