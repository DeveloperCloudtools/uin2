CREATE TABLE `Extensions` (
    `extension_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `extension_name_UNIQUE`(`name`),
    PRIMARY KEY (`extension_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `PropertyExtensions` (
    `property_id` INTEGER NOT NULL,
    `extension_id` INTEGER NOT NULL,

    INDEX `PropertyExtensions_extension_id`(`extension_id`),
    PRIMARY KEY (`property_id`, `extension_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `PropertyExtensions`
    ADD CONSTRAINT `PropertyExtensions_ibfk_1`
    FOREIGN KEY (`property_id`) REFERENCES `properties`(`property_id`)
    ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE `PropertyExtensions`
    ADD CONSTRAINT `PropertyExtensions_ibfk_2`
    FOREIGN KEY (`extension_id`) REFERENCES `Extensions`(`extension_id`)
    ON DELETE CASCADE ON UPDATE NO ACTION;
