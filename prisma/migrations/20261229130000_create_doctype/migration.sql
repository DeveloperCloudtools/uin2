-- Tipos de documento de identificação, com o respetivo código.
CREATE TABLE `Doctype` (
    `doctype_id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `doctype_text` VARCHAR(150) NOT NULL,
    `doctype_code` INTEGER NOT NULL,

    PRIMARY KEY (`doctype_id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
