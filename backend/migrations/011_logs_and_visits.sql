-- Debug log shown in the admin. The backend keeps the last 14 days, at most about 5000 rows.
-- created_at is UTC epoch milliseconds, so neither the server nor the database time zone matters.
CREATE TABLE IF NOT EXISTS app_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    created_at BIGINT NOT NULL,
    level VARCHAR(10) NOT NULL,
    context VARCHAR(60) NOT NULL,
    message VARCHAR(1000) NOT NULL,
    stack TEXT NULL,
    KEY idx_app_logs_level (level, id),
    KEY idx_app_logs_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One counter per day in Belgrade time. Nothing about the visitor is stored.
CREATE TABLE IF NOT EXISTS visit_days (
    day CHAR(10) NOT NULL PRIMARY KEY,
    visitors INT NOT NULL DEFAULT 0,
    new_visitors INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
