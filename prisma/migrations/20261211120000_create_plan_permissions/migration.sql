CREATE TABLE `PlanPermissions` (
    `Id` INTEGER NOT NULL AUTO_INCREMENT,
    `plan_id` INTEGER NOT NULL,
    `permission_id` INTEGER NOT NULL,
    `can_insert` BOOLEAN NOT NULL DEFAULT false,
    `can_edit` BOOLEAN NOT NULL DEFAULT false,
    `can_delete` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `UQ_PlanPermission`(`plan_id`, `permission_id`),
    INDEX `permission_id`(`permission_id`),
    PRIMARY KEY (`Id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `PlanPermissions`
    ADD CONSTRAINT `PlanPermissions_ibfk_1`
    FOREIGN KEY (`plan_id`) REFERENCES `plans`(`plan_id`)
    ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE `PlanPermissions`
    ADD CONSTRAINT `PlanPermissions_ibfk_2`
    FOREIGN KEY (`permission_id`) REFERENCES `Permissions`(`Id`)
    ON DELETE CASCADE ON UPDATE NO ACTION;
