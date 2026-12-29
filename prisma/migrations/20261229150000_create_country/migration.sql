-- Países, com o código ISO e o código do Protel.
CREATE TABLE `Country` (
    `country_id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `country_text` VARCHAR(150) NOT NULL,
    `country_isocode` VARCHAR(10) NOT NULL,
    `country_code` INTEGER NOT NULL,

    PRIMARY KEY (`country_id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
