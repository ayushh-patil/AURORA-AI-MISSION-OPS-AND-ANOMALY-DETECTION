"""
Quaternion mathematics for spacecraft attitude dynamics.

Quaternion convention: scalar-first [q0, q1, q2, q3] where q0 is the scalar part.
This matches the ASTRA architecture specification.

All operations are pure functions operating on Python lists for zero dependencies.
"""
from __future__ import annotations

import math
from typing import List, Tuple


class QuaternionMath:
    """Static helpers for unit quaternion attitude representation."""

    @staticmethod
    def norm(q: List[float]) -> float:
        """Return the Euclidean norm of quaternion q."""
        return math.sqrt(q[0]**2 + q[1]**2 + q[2]**2 + q[3]**2)

    @staticmethod
    def normalize(q: List[float]) -> List[float]:
        """Return the unit quaternion (same orientation, ||q||=1)."""
        n = QuaternionMath.norm(q)
        if n < 1e-12:
            return [1.0, 0.0, 0.0, 0.0]
        return [qi / n for qi in q]

    @staticmethod
    def multiply(p: List[float], q: List[float]) -> List[float]:
        """
        Hamilton product of two quaternions p ⊗ q.

        p = [p0, p1, p2, p3], q = [q0, q1, q2, q3]
        Result represents the composition: first apply q, then apply p.
        """
        p0, p1, p2, p3 = p
        q0, q1, q2, q3 = q
        return [
            p0*q0 - p1*q1 - p2*q2 - p3*q3,
            p0*q1 + p1*q0 + p2*q3 - p3*q2,
            p0*q2 - p1*q3 + p2*q0 + p3*q1,
            p0*q3 + p1*q2 - p2*q1 + p3*q0,
        ]

    @staticmethod
    def conjugate(q: List[float]) -> List[float]:
        """Return the conjugate (inverse for unit quaternions) q* = [q0, -q1, -q2, -q3]."""
        return [q[0], -q[1], -q[2], -q[3]]

    @staticmethod
    def integrate(
        q: List[float],
        omega: List[float],
        dt: float
    ) -> List[float]:
        """
        Propagate attitude quaternion forward by dt seconds given body angular velocity ω.

        Uses first-order quaternion kinematic equation:
            q̇ = 0.5 * q ⊗ Ω_quat
        where Ω_quat = [0, ωx, ωy, ωz] (pure quaternion).

        This is the exact solution for constant ω over dt, implemented as:
            Δq = [cos(|ω|dt/2), sin(|ω|dt/2) * ω/|ω|]
            q_new = q ⊗ Δq

        Returns:
            New unit quaternion after rotation.
        """
        wx, wy, wz = omega
        omega_mag = math.sqrt(wx**2 + wy**2 + wz**2)

        if omega_mag < 1e-12:
            return QuaternionMath.normalize(q)

        # Rotation angle over dt
        half_angle = 0.5 * omega_mag * dt
        s = math.sin(half_angle) / omega_mag

        delta_q = [
            math.cos(half_angle),
            wx * s,
            wy * s,
            wz * s,
        ]

        q_new = QuaternionMath.multiply(q, delta_q)
        return QuaternionMath.normalize(q_new)

    @staticmethod
    def attitude_error_deg(q_current: List[float], q_target: List[float]) -> float:
        """
        Compute the angular attitude error between current and target quaternion.

        Error quaternion: q_err = q_target* ⊗ q_current
        Error angle: 2 * arccos(|q_err[0]|)

        Returns:
            Attitude error magnitude in degrees.
        """
        q_target_conj = QuaternionMath.conjugate(q_target)
        q_err = QuaternionMath.multiply(q_target_conj, q_current)
        q_err = QuaternionMath.normalize(q_err)
        # Clamp scalar part to [-1, 1] for numerical safety
        cos_half = max(-1.0, min(1.0, abs(q_err[0])))
        return 2.0 * math.degrees(math.acos(cos_half))

    @staticmethod
    def to_rotation_matrix(q: List[float]) -> List[List[float]]:
        """
        Convert unit quaternion to 3x3 rotation matrix (body → inertial).

        Returns list of 3 rows, each a list of 3 floats.
        """
        q0, q1, q2, q3 = QuaternionMath.normalize(q)
        return [
            [1 - 2*(q2**2 + q3**2),  2*(q1*q2 - q0*q3),    2*(q1*q3 + q0*q2)   ],
            [2*(q1*q2 + q0*q3),      1 - 2*(q1**2 + q3**2), 2*(q2*q3 - q0*q1)   ],
            [2*(q1*q3 - q0*q2),      2*(q2*q3 + q0*q1),     1 - 2*(q1**2 + q2**2)],
        ]

    @staticmethod
    def rotate_vector(q: List[float], v: List[float]) -> List[float]:
        """
        Rotate vector v by quaternion q.

        v_rotated = q ⊗ [0, v] ⊗ q*
        Returns the rotated 3-vector.
        """
        v_quat = [0.0, v[0], v[1], v[2]]
        q_conj = QuaternionMath.conjugate(q)
        rotated = QuaternionMath.multiply(
            QuaternionMath.multiply(q, v_quat),
            q_conj
        )
        return [rotated[1], rotated[2], rotated[3]]
