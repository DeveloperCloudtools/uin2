-- Idioma do texto do tipo de documento (como salutation_land em Salutation).
ALTER TABLE `Doctype`
    ADD COLUMN `doctype_land` VARCHAR(100) NOT NULL AFTER `doctype_text`;
