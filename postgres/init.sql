CREATE TABLE IF NOT EXISTS stress_log (
    id         BIGSERIAL PRIMARY KEY,
    value      INTEGER,
    payload    TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stress_log_created ON stress_log (created_at);
CREATE INDEX IF NOT EXISTS idx_stress_log_value   ON stress_log (value);

CREATE TABLE IF NOT EXISTS stress_runs (
    id          BIGSERIAL PRIMARY KEY,
    run_type    VARCHAR(20),
    total       INTEGER,
    success     INTEGER,
    failed      INTEGER,
    avg_latency INTEGER,
    total_time  INTEGER,
    executed_at TIMESTAMPTZ DEFAULT NOW()
);
