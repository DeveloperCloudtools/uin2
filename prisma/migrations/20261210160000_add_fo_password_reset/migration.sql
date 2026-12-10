ALTER TABLE `Users_FO`
  ADD COLUMN `password_reset_code_hash` VARCHAR(64) NULL,
  ADD COLUMN `password_reset_expires_at` DATETIME(0) NULL,
  ADD COLUMN `password_reset_attempts` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `password_reset_requested_at` DATETIME(0) NULL;
