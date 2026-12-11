CREATE TABLE `PlanConditions` (
    `plan_id` INTEGER NOT NULL,
    `area_limit` INTEGER NULL,
    `outlet_limit` INTEGER NULL,
    `menu_limit` INTEGER NULL,
    `submenu_limit` INTEGER NULL,

    PRIMARY KEY (`plan_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `PlanConditions`
    ADD CONSTRAINT `PlanConditions_ibfk_1`
    FOREIGN KEY (`plan_id`) REFERENCES `plans`(`plan_id`)
    ON DELETE CASCADE ON UPDATE NO ACTION;
