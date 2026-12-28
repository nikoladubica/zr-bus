-- Pending "time to leave" alerts. A row is deleted as soon as its alert is sent, cancelled or expired.
-- Times are UTC epoch milliseconds, so neither the server nor the database time zone matters.
CREATE TABLE IF NOT EXISTS push_reminders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    endpoint_hash CHAR(64) NOT NULL,
    endpoint VARCHAR(1024) NOT NULL,
    p256dh VARCHAR(128) NOT NULL,
    auth VARCHAR(64) NOT NULL,
    tag VARCHAR(191) NOT NULL,
    title VARCHAR(120) NOT NULL,
    body VARCHAR(300) NOT NULL,
    url VARCHAR(500) NOT NULL,
    high_alert TINYINT(1) NOT NULL DEFAULT 0,
    fire_at BIGINT NOT NULL,
    expires_at BIGINT NOT NULL,
    UNIQUE KEY uq_push_reminders_endpoint_tag (endpoint_hash, tag),
    KEY idx_push_reminders_fire_at (fire_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
