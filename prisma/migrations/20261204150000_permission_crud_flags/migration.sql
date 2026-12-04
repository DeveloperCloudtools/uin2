ALTER TABLE `RolePermissions`
    ADD COLUMN `can_insert` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `can_edit` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `can_delete` BOOLEAN NOT NULL DEFAULT false;

CREATE TEMPORARY TABLE `_PermissionActionMigration` AS
SELECT
    permission.`Id` AS `old_id`,
    permission.`permission_key`,
    LEFT(
        permission.`permission_key`,
        CHAR_LENGTH(permission.`permission_key`) - CHAR_LENGTH(action_suffix.`suffix`)
    ) AS `base_key`,
    action_suffix.`action_name`,
    false AS `is_legacy_page`
FROM `Permissions` AS permission
JOIN (
    SELECT 'view' AS `action_name`, '.view' AS `suffix`
    UNION ALL SELECT 'insert', '.insert'
    UNION ALL SELECT 'insert', '.create'
    UNION ALL SELECT 'insert', '.add'
    UNION ALL SELECT 'edit', '.edit'
    UNION ALL SELECT 'edit', '.update'
    UNION ALL SELECT 'delete', '.delete'
    UNION ALL SELECT 'delete', '.remove'
) AS action_suffix
    ON RIGHT(permission.`permission_key`, CHAR_LENGTH(action_suffix.`suffix`)) = action_suffix.`suffix`
WHERE CHAR_LENGTH(permission.`permission_key`) > CHAR_LENGTH(action_suffix.`suffix`)

UNION ALL

SELECT
    page_permission.`Id` AS `old_id`,
    page_permission.`permission_key`,
    page_permission.`permission_key` AS `base_key`,
    'view' AS `action_name`,
    true AS `is_legacy_page`
FROM `Permissions` AS page_permission
WHERE page_permission.`permission_key` NOT REGEXP '\\.(view|insert|create|add|edit|update|delete|remove)$'
    AND EXISTS (
        SELECT 1
        FROM `Permissions` AS action_permission
        JOIN (
            SELECT '.view' AS `suffix`
            UNION ALL SELECT '.insert'
            UNION ALL SELECT '.create'
            UNION ALL SELECT '.add'
            UNION ALL SELECT '.edit'
            UNION ALL SELECT '.update'
            UNION ALL SELECT '.delete'
            UNION ALL SELECT '.remove'
        ) AS action_suffix
            ON RIGHT(action_permission.`permission_key`, CHAR_LENGTH(action_suffix.`suffix`)) = action_suffix.`suffix`
        WHERE LEFT(
            action_permission.`permission_key`,
            CHAR_LENGTH(action_permission.`permission_key`) - CHAR_LENGTH(action_suffix.`suffix`)
        ) = page_permission.`permission_key`
    );

CREATE TEMPORARY TABLE `_PermissionActionCanonical` AS
SELECT
    `base_key`,
    COALESCE(
        MAX(CASE WHEN `action_name` = 'view' AND NOT `is_legacy_page` THEN `old_id` END),
        MAX(CASE WHEN `is_legacy_page` THEN `old_id` END),
        MIN(`old_id`)
    ) AS `canonical_id`
FROM `_PermissionActionMigration`
GROUP BY `base_key`;

UPDATE `Permissions` AS permission
JOIN `_PermissionActionCanonical` AS canonical
    ON permission.`Id` = canonical.`canonical_id`
SET
    permission.`permission_key` = CONCAT(canonical.`base_key`, '.view');

INSERT INTO `RolePermissions`
    (`role_id`, `permission_id`, `can_insert`, `can_edit`, `can_delete`, `created_at`)
SELECT
    role_permission.`role_id`,
    canonical.`canonical_id`,
    MAX(action_map.`action_name` = 'insert' OR action_map.`is_legacy_page`),
    MAX(action_map.`action_name` = 'edit' OR action_map.`is_legacy_page`),
    MAX(action_map.`action_name` = 'delete' OR action_map.`is_legacy_page`),
    MIN(role_permission.`created_at`)
FROM `RolePermissions` AS role_permission
JOIN `_PermissionActionMigration` AS action_map
    ON role_permission.`permission_id` = action_map.`old_id`
JOIN `_PermissionActionCanonical` AS canonical
    ON action_map.`base_key` = canonical.`base_key`
GROUP BY role_permission.`role_id`, canonical.`canonical_id`
ON DUPLICATE KEY UPDATE
    `can_insert` = GREATEST(`can_insert`, VALUES(`can_insert`)),
    `can_edit` = GREATEST(`can_edit`, VALUES(`can_edit`)),
    `can_delete` = GREATEST(`can_delete`, VALUES(`can_delete`));

UPDATE `RolePermissions` AS role_permission
JOIN `Permissions` AS permission
    ON permission.`Id` = role_permission.`permission_id`
SET
    role_permission.`can_insert` = true,
    role_permission.`can_edit` = true,
    role_permission.`can_delete` = true
WHERE permission.`permission_key` NOT REGEXP '\\.(view|insert|create|add|edit|update|delete|remove)$'
    AND NOT EXISTS (
        SELECT 1
        FROM `_PermissionActionMigration` AS action_map
        WHERE action_map.`old_id` = permission.`Id`
    );

INSERT INTO `UserPermissions`
    (`user_id`, `permission_id`, `effect`, `created_at`, `updated_at`)
SELECT
    user_permission.`user_id`,
    canonical.`canonical_id`,
    CASE
        WHEN MAX(user_permission.`effect` = 'DENY') = 1 THEN 'DENY'
        ELSE 'ALLOW'
    END,
    MIN(user_permission.`created_at`),
    MAX(user_permission.`updated_at`)
FROM `UserPermissions` AS user_permission
JOIN `_PermissionActionMigration` AS action_map
    ON user_permission.`permission_id` = action_map.`old_id`
JOIN `_PermissionActionCanonical` AS canonical
    ON action_map.`base_key` = canonical.`base_key`
GROUP BY user_permission.`user_id`, canonical.`canonical_id`
ON DUPLICATE KEY UPDATE
    `effect` = CASE
        WHEN `UserPermissions`.`effect` = 'DENY' OR VALUES(`effect`) = 'DENY' THEN 'DENY'
        ELSE 'ALLOW'
    END,
    `updated_at` = VALUES(`updated_at`);

DELETE role_permission
FROM `RolePermissions` AS role_permission
JOIN `_PermissionActionMigration` AS action_map
    ON role_permission.`permission_id` = action_map.`old_id`
JOIN `_PermissionActionCanonical` AS canonical
    ON action_map.`base_key` = canonical.`base_key`
WHERE action_map.`old_id` <> canonical.`canonical_id`;

DELETE user_permission
FROM `UserPermissions` AS user_permission
JOIN `_PermissionActionMigration` AS action_map
    ON user_permission.`permission_id` = action_map.`old_id`
JOIN `_PermissionActionCanonical` AS canonical
    ON action_map.`base_key` = canonical.`base_key`
WHERE action_map.`old_id` <> canonical.`canonical_id`;

DELETE permission
FROM `Permissions` AS permission
JOIN `_PermissionActionMigration` AS action_map
    ON permission.`Id` = action_map.`old_id`
JOIN `_PermissionActionCanonical` AS canonical
    ON action_map.`base_key` = canonical.`base_key`
WHERE action_map.`old_id` <> canonical.`canonical_id`;

DROP TEMPORARY TABLE `_PermissionActionCanonical`;
DROP TEMPORARY TABLE `_PermissionActionMigration`;
