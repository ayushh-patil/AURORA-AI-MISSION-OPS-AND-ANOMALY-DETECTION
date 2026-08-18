# ASTRA Database Architecture

The database layer utilizes PostgreSQL to persist time-series spacecraft telemetry logs, ML anomaly detections, FDIR action recommendations, and audit logs.

## Tables
- `telemetry_logs`: High-frequency telemetry metrics indexed by timestamp and subsystem.
- `anomalies`: Anomaly detections flagged by ML or threshold evaluation engine.
- `fdir_actions`: Candidate and executed recovery plans with safety validation scores.
- `audit_trail`: Immutable audit trail of commands and system state transitions.
