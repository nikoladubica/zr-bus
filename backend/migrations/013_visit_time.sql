-- Time on screen, added up per day in Belgrade time. Nothing about the visitor is stored.
-- Each visit is in exactly one group, by its length. Safe to run twice.
ALTER TABLE visit_days
    ADD COLUMN IF NOT EXISTS time_seconds INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS visits_under_30s INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS visits_under_2m INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS visits_under_10m INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS visits_longer INT NOT NULL DEFAULT 0;
