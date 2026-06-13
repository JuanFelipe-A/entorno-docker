CREATE TABLE IF NOT EXISTS stress_categories (
    id   SERIAL PRIMARY KEY,
    name VARCHAR(50)
);

INSERT INTO stress_categories (name)
SELECT 'categoria_' || g
FROM generate_series(1, 20) AS g
ON CONFLICT DO NOTHING;

ALTER TABLE stress_log ADD COLUMN IF NOT EXISTS category_id INTEGER;

UPDATE stress_log
SET category_id = (random() * 19 + 1)::int
WHERE category_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_stress_log_category ON stress_log(category_id);
