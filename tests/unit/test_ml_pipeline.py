"""
Unit tests for the ASTRA Machine Learning (ML) Pipeline.

Tests:
  1. Synthetic data generation from Digital Twin (11 fault categories)
  2. Time-ordered data splitting (zero temporal leakage)
  3. Preprocessing scaling and sliding window tensor creation
  4. Engineering threshold detector
  5. Statistical z-score & EWMA detector
  6. Isolation Forest anomaly detector
  7. PyTorch LSTM Autoencoder training & reconstruction MSE detection
  8. Multi-class fault classifier
  9. Remaining Useful Life (RUL) estimator
 10. Evaluation metrics (Precision, Recall, F1, FPR, Latency) & report generator
"""
import pytest
import numpy as np
import pandas as pd

from ml.data.generator import DigitalTwinDatasetGenerator, FAULT_CATEGORIES
from ml.data.dataset import TimeOrderedDatasetSplitter, NUMERICAL_FEATURES
from ml.preprocessing.scaler import TelemetryScaler, SlidingWindowGenerator
from ml.anomaly_detection.threshold import ThresholdAnomalyDetector
from ml.anomaly_detection.statistical import StatisticalAnomalyDetector
from ml.anomaly_detection.isolation_forest import IsolationForestAnomalyDetector
from ml.anomaly_detection.lstm_autoencoder import LSTMAutoencoderDetector
from ml.classification.fault_classifier import FaultClassifier
from ml.predictive_maintenance.rul_estimator import RemainingUsefulLifeEstimator
from ml.evaluation.metrics import compute_evaluation_metrics
from ml.evaluation.reporter import EvaluationReporter


# ---------------------------------------------------------------------------
# 1. Dataset Generation Tests
# ---------------------------------------------------------------------------

def test_dataset_generator_single_scenario():
    gen = DigitalTwinDatasetGenerator(tick_dt_s=1.0)
    records = gen.generate_scenario("POWER_FAULT", duration_steps=30)

    assert len(records) == 30
    assert "ground_truth_label" in records[0]
    # First 10 steps should be NORMAL, remaining POWER_FAULT
    assert records[0]["ground_truth_label"] == "NORMAL"
    assert records[20]["ground_truth_label"] == "POWER_FAULT"


def test_dataset_generator_all_classes():
    gen = DigitalTwinDatasetGenerator(tick_dt_s=1.0)
    df = gen.generate_full_dataset(steps_per_class=10)

    assert len(df) == 11 * 10
    labels = df["ground_truth_label"].unique()
    for cat in FAULT_CATEGORIES:
        assert cat in labels, f"Missing category {cat} in generated dataset"


# ---------------------------------------------------------------------------
# 2. Time-Ordered Splitting Tests
# ---------------------------------------------------------------------------

def test_time_ordered_splitter_no_leakage():
    gen = DigitalTwinDatasetGenerator(tick_dt_s=1.0)
    df = gen.generate_full_dataset(steps_per_class=20)

    splitter = TimeOrderedDatasetSplitter(train_ratio=0.6, val_ratio=0.2, test_ratio=0.2)
    df_train, df_val, df_test = splitter.split(df)

    assert len(df_train) + len(df_val) + len(df_test) == len(df)
    assert df_train["step"].max() < df_val["step"].min()
    assert df_val["step"].max() < df_test["step"].min()


# ---------------------------------------------------------------------------
# 3. Scaler & Sliding Window Tests
# ---------------------------------------------------------------------------

def test_telemetry_scaler():
    X = np.array([[10.0, 20.0], [20.0, 40.0], [30.0, 60.0]], dtype=np.float32)
    scaler = TelemetryScaler()
    X_scaled = scaler.fit_transform(X)

    assert np.allclose(np.mean(X_scaled, axis=0), 0.0, atol=1e-5)
    assert np.allclose(np.std(X_scaled, axis=0), 1.0, atol=1e-5)


def test_sliding_window_generator():
    X = np.arange(100, dtype=np.float32).reshape(50, 2)
    y = np.zeros(50, dtype=int)
    y[25:35] = 1

    gen = SlidingWindowGenerator(window_size=10, step_size=1)
    X_win, y_win = gen.create_windows(X, y)

    assert X_win.shape == (41, 10, 2)
    assert y_win.shape == (41,)
    # Check that windows spanning index 25 are marked as anomaly
    assert y_win[20] == 1  # window 20..29 contains 25..29 (anomaly)


# ---------------------------------------------------------------------------
# 4. Threshold Detector Tests
# ---------------------------------------------------------------------------

def test_threshold_detector():
    detector = ThresholdAnomalyDetector()

    # Normal sample
    sample_normal = {"timestamp_numeric": 1.0, "battery_voltage": 28.0, "electronics_temperature": 25.0}
    res_normal = detector.detect(sample_normal)
    assert res_normal.is_anomaly is False

    # Anomalous sample (temperature out of hardware limit 55°C)
    sample_anom = {"timestamp_numeric": 2.0, "battery_voltage": 28.0, "electronics_temperature": 75.0}
    res_anom = detector.detect(sample_anom)
    assert res_anom.is_anomaly is True
    assert "electronics_temperature" in res_anom.affected_parameters


# ---------------------------------------------------------------------------
# 5. Statistical Detector Tests
# ---------------------------------------------------------------------------

def test_statistical_detector():
    detector = StatisticalAnomalyDetector(z_threshold=3.0, window_size=10)

    # Normal training samples
    normal_samples = [{"sim_time_s": float(i), "battery_voltage": 28.0 + np.random.normal(0, 0.1)} for i in range(50)]
    detector.fit(normal_samples)

    # Test spike anomaly
    spike_sample = {"sim_time_s": 51.0, "battery_voltage": 45.0}  # Large jump from 28V
    res = detector.detect(spike_sample)
    assert res.is_anomaly is True
    assert "battery_voltage" in res.affected_parameters


# ---------------------------------------------------------------------------
# 6. Isolation Forest Detector Tests
# ---------------------------------------------------------------------------

def test_isolation_forest_detector():
    gen = DigitalTwinDatasetGenerator(tick_dt_s=1.0)
    df = gen.generate_full_dataset(steps_per_class=15)

    splitter = TimeOrderedDatasetSplitter(0.6, 0.2, 0.2)
    df_train, _, df_test = splitter.split(df)

    detector = IsolationForestAnomalyDetector(contamination=0.1)
    detector.fit(df_train)

    sample = df_test.iloc[0].to_dict()
    res = detector.detect(sample)
    assert 0.0 <= res.anomaly_score <= 1.0
    assert isinstance(res.is_anomaly, bool)


# ---------------------------------------------------------------------------
# 7. PyTorch LSTM Autoencoder Tests
# ---------------------------------------------------------------------------

def test_lstm_autoencoder_detector():
    gen = DigitalTwinDatasetGenerator(tick_dt_s=1.0)
    # Generate normal training sequence
    records_normal = gen.generate_scenario("NORMAL", duration_steps=50)

    detector = LSTMAutoencoderDetector(window_size=10, hidden_dim=16, epochs=3, batch_size=8)
    detector.fit(records_normal)

    # Test single detect inference
    sample = records_normal[-1]
    res = detector.detect(sample)

    assert "reconstruction_mse" in res.evidence or "status" in res.evidence
    assert 0.0 <= res.anomaly_score <= 1.0


# ---------------------------------------------------------------------------
# 8. Fault Classifier Tests
# ---------------------------------------------------------------------------

def test_fault_classifier():
    gen = DigitalTwinDatasetGenerator(tick_dt_s=1.0)
    df = gen.generate_full_dataset(steps_per_class=15)

    clf = FaultClassifier(n_estimators=10)
    clf.fit(df)

    sample = df.iloc[0].to_dict()
    result = clf.classify(sample)

    assert "predicted_category" in result
    assert result["predicted_category"] in FAULT_CATEGORIES
    assert 0.0 <= result["confidence"] <= 1.0


# ---------------------------------------------------------------------------
# 9. RUL Estimator Tests
# ---------------------------------------------------------------------------

def test_rul_estimator():
    estimator = RemainingUsefulLifeEstimator()
    history = [
        {"rw_deck_temperature": 30.0 + i * 0.1, "battery_soc": 85.0 - i * 0.05}
        for i in range(20)
    ]
    rul_dict = estimator.estimate_rul(history)

    assert "rw_bearing_rul_hours" in rul_dict
    assert "battery_rul_orbits" in rul_dict
    assert rul_dict["rw_bearing_rul_hours"] >= 0.0


# ---------------------------------------------------------------------------
# 10. Evaluation Metrics & Reporter Tests
# ---------------------------------------------------------------------------

def test_evaluation_metrics_and_reporter():
    y_true = np.array([0, 0, 0, 1, 1, 1, 1])
    y_pred = np.array([0, 0, 1, 1, 1, 0, 1])

    metrics = compute_evaluation_metrics(
        y_true, y_pred, fault_onset_idx=3, detector_name="TestDetector"
    )

    assert metrics.precision > 0.0
    assert metrics.recall > 0.0
    assert metrics.f1_score > 0.0
    assert metrics.detector_name == "TestDetector"

    reporter = EvaluationReporter()
    reporter.add_result(metrics)
    report_md = reporter.generate_markdown_report()

    assert "# ASTRA ML Anomaly Detection Benchmark Report" in report_md
    assert "TestDetector" in report_md
