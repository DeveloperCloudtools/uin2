-- Imagem de cada funcionalidade-ação do kiosk (ex.: fundo do /checkin no UIN Kiosk)
ALTER TABLE `KioskFeatures`
    ADD COLUMN `image_url` VARCHAR(2048) NULL;
