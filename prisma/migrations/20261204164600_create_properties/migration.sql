CREATE TABLE IF NOT EXISTS `properties` (
    `property_id` INTEGER NOT NULL AUTO_INCREMENT,
    `property_tag` VARCHAR(100) NOT NULL,
    `property_name` VARCHAR(100) NOT NULL,
    `mpe_hotel` INTEGER NULL,
    `hotel_name` VARCHAR(100) NULL,
    `hotel_phone` VARCHAR(20) NULL,
    `hotel_email` VARCHAR(255) NULL,
    `hotel_address` VARCHAR(255) NULL,
    `postal_code` VARCHAR(255) NULL,
    `RNET` VARCHAR(50) NULL,
    `NIF` VARCHAR(50) NULL,

    PRIMARY KEY (`property_id`),
    UNIQUE INDEX `propertyTag_UNIQUE` (`property_tag`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
