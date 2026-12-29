-- Tratamentos (Sr., Sra., ...) por idioma, com o respetivo código.
CREATE TABLE `Salutation` (
    `salutation_id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `salutation_text` VARCHAR(100) NOT NULL,
    `salutation_land` VARCHAR(100) NOT NULL,
    `salutation_code` VARCHAR(10) NOT NULL,

    PRIMARY KEY (`salutation_id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
