INSERT INTO `Languages` (`lang_name`, `lang_order`)
SELECT 'Português', 1
WHERE NOT EXISTS (
    SELECT 1
    FROM `Languages`
    WHERE `lang_name` = 'Português'
);

INSERT INTO `Languages` (`lang_name`, `lang_order`)
SELECT 'English', 2
WHERE NOT EXISTS (
    SELECT 1
    FROM `Languages`
    WHERE `lang_name` = 'English'
);
