-- Tipo de documento do titular (GuestInfo.PersonalID.IDDoc), em texto como no Protel.
ALTER TABLE `kioskReservations`
    ADD COLUMN `guest_id_doc` VARCHAR(100) NULL AFTER `guest_nationality`;
