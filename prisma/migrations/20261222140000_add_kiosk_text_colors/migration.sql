-- Cores do texto no UIN Kiosk (títulos e restante texto). NULL = automático.
ALTER TABLE `Kiosks`
    ADD COLUMN `title_color` VARCHAR(7) NULL,
    ADD COLUMN `text_color` VARCHAR(7) NULL;
