-- Extensões: código estável e quantidade por propriedade
ALTER TABLE `Extensions`
    ADD COLUMN `code` VARCHAR(50) NULL,
    ADD UNIQUE INDEX `extension_code_UNIQUE`(`code`);

ALTER TABLE `PropertyExtensions`
    ADD COLUMN `quantity` INTEGER NULL;

-- Extensão Kiosk (reaproveita uma já criada com esse nome)
UPDATE `Extensions` SET `code` = 'kiosk' WHERE `name` = 'Kiosk' AND `code` IS NULL;

INSERT INTO `Extensions` (`name`, `code`, `is_active`)
SELECT 'Kiosk', 'kiosk', true FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `Extensions` WHERE `code` = 'kiosk');

-- Kiosks
CREATE TABLE `Kiosks` (
    `kiosk_id` INTEGER NOT NULL AUTO_INCREMENT,
    `property_id` INTEGER NOT NULL,
    `kiosk_tag` VARCHAR(120) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `ip_address` VARCHAR(45) NULL,
    `pms_type` VARCHAR(50) NOT NULL DEFAULT 'none',
    `lock_type` VARCHAR(50) NOT NULL DEFAULT 'none',
    `operating_system` VARCHAR(50) NOT NULL DEFAULT 'windows',
    `operation_mode` ENUM('localhost', 'online') NOT NULL DEFAULT 'localhost',
    `pin_hash` VARCHAR(255) NOT NULL,
    `api_key_hash` CHAR(64) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `last_seen_at` DATETIME(0) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `kiosk_tag_UNIQUE`(`kiosk_tag`),
    INDEX `Kiosks_property_id`(`property_id`),
    PRIMARY KEY (`kiosk_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `KioskPeripherals` (
    `kiosk_id` INTEGER NOT NULL,
    `peripheral_type` VARCHAR(50) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,

    PRIMARY KEY (`kiosk_id`, `peripheral_type`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `KioskFeatures` (
    `kiosk_id` INTEGER NOT NULL,
    `feature_key` VARCHAR(50) NOT NULL,

    PRIMARY KEY (`kiosk_id`, `feature_key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Kiosks`
    ADD CONSTRAINT `Kiosks_ibfk_1`
    FOREIGN KEY (`property_id`) REFERENCES `properties`(`property_id`)
    ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE `KioskPeripherals`
    ADD CONSTRAINT `KioskPeripherals_ibfk_1`
    FOREIGN KEY (`kiosk_id`) REFERENCES `Kiosks`(`kiosk_id`)
    ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE `KioskFeatures`
    ADD CONSTRAINT `KioskFeatures_ibfk_1`
    FOREIGN KEY (`kiosk_id`) REFERENCES `Kiosks`(`kiosk_id`)
    ON DELETE CASCADE ON UPDATE NO ACTION;

-- Permissão do backoffice
INSERT IGNORE INTO `Permissions` (`permission_key`, `name`, `module`, `description`)
VALUES (
    'kiosks',
    'Kiosks',
    'Sistema',
    'Permite visualizar, criar, editar e eliminar kiosks da propriedade.'
);
