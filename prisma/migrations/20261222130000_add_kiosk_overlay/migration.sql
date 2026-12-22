-- Escurecimento das imagens de fundo do UIN Kiosk: cor e opacidade (%)
ALTER TABLE `Kiosks`
    ADD COLUMN `overlay_color` VARCHAR(7) NOT NULL DEFAULT '#000000',
    ADD COLUMN `overlay_opacity` INTEGER NOT NULL DEFAULT 75;
