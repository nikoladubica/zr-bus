-- Two-factor sign-in for the admin. Run it before deploying the backend that needs it: sign-in reads this table.
-- To turn two-factor off for someone who lost both the phone and the recovery codes, delete their row here.
CREATE TABLE IF NOT EXISTS user_security (
    user_id INT NOT NULL PRIMARY KEY,
    totp_secret VARCHAR(255) NULL,
    totp_enabled TINYINT(1) NOT NULL DEFAULT 0,
    totp_last_step INT UNSIGNED NOT NULL DEFAULT 0,
    tokens_valid_from INT UNSIGNED NOT NULL DEFAULT 0,
    CONSTRAINT fk_user_security_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_recovery_codes (
    user_id INT NOT NULL,
    code_hash CHAR(64) NOT NULL,
    PRIMARY KEY (user_id, code_hash),
    CONSTRAINT fk_user_recovery_codes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
