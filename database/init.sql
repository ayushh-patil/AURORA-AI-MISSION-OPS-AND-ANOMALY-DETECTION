-- ASTRA Database Initialization Schema
-- PostgreSQL 16+

CREATE TABLE IF NOT EXISTS telemetry_logs (
    id BIGSERIAL PRIMARY KEY,
    timestamp DOUBLE PRECISION NOT NULL,
    sequence_id BIGINT NOT NULL,
    subsystem VARCHAR(50) NOT NULL,
    metric_name VARCHAR(100) NOT NULL,
    metric_value DOUBLE PRECISION NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_telemetry_timestamp ON telemetry_logs (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_telemetry_subsystem ON telemetry_logs (subsystem);

CREATE TABLE IF NOT EXISTS anomalies (
    id VARCHAR(100) PRIMARY KEY,
    timestamp DOUBLE PRECISION NOT NULL,
    subsystem VARCHAR(50) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    description TEXT NOT NULL,
    root_cause_attribution JSONB,
    resolved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS fdir_actions (
    id VARCHAR(100) PRIMARY KEY,
    anomaly_id VARCHAR(100) REFERENCES anomalies(id),
    proposed_sequence JSONB NOT NULL,
    safety_score DOUBLE PRECISION NOT NULL,
    requires_human_approval BOOLEAN DEFAULT TRUE,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    operator_id VARCHAR(100),
    executed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_trail (
    id BIGSERIAL PRIMARY KEY,
    timestamp DOUBLE PRECISION NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    source VARCHAR(50) NOT NULL,
    details JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
