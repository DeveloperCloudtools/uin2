INSERT IGNORE INTO `Permissions`
    (`Id`, `permission_key`, `name`, `module`, `description`, `created_at`)
VALUES
    (6, 'permissions', 'Permissões', 'Sistema', NULL, '2026-11-25 15:42:50'),
    (7, 'roles', 'Roles', 'Sistema', NULL, '2026-11-25 15:43:11'),
    (9, 'usersbo', 'Utilizadores BO', 'Sistema', NULL, '2026-11-25 15:44:05'),
    (10, 'settingspwd', 'Configurações', 'Sistema', 'Permite visualizar, editar e inativar configurações relacionadas ao email e staychat', '2026-11-25 15:45:15'),
    (11, 'orders', 'Pedidos', 'Operações', NULL, '2026-12-04 15:10:38'),
    (12, 'table.reservations', 'Reservas Mesa', 'Operações', NULL, '2026-12-04 15:11:27'),
    (13, 'services.reservations', 'Reservas Serviços', 'Operações', NULL, '2026-12-04 15:11:59'),
    (14, 'usersfo', 'Utilizadores FO', 'Sistema', NULL, '2026-12-04 15:12:34'),
    (15, 'personalization', 'Personalização', 'Sistema', 'Permite personalizar a aparência da aplicação, ajustando elementos visuais como as cores, o tamanho do texto e outros aspetos da interface.', '2026-12-09 17:10:39'),
    (16, 'languages', 'Linguagens', 'Sistema', NULL, '2026-12-09 17:16:09'),
    (17, 'property', 'Propriedade', 'Sistema', NULL, '2026-12-09 17:17:20');

INSERT IGNORE INTO `UsersBOType`
    (`userBOTypeID`, `userName`, `userDesc`)
VALUES
    (1, 'Administrator', 'Acesso total à aplicação, incluindo funcionalidades administrativas e configurações de email.'),
    (2, 'Manager', 'Utilizadores com acesso à gestão e configuração da aplicação, incluindo outlets, áreas e opções de personalização.'),
    (3, 'Staff', 'Utilizadores com acesso de consulta a reservas e pedidos, sem permissões para alterar configurações da aplicação.'),
    (4, 'SuperAdmin', 'Técnicos responsáveis pela administração e manutenção da aplicação, com acesso total à plataforma, gestão de utilizadores, permissões e configurações do sistema.');

INSERT IGNORE INTO `RolePermissions`
    (`role_id`, `permission_id`, `created_at`, `can_insert`, `can_edit`, `can_delete`)
VALUES
    (4, 6, '2026-12-09 16:58:44', true, true, true),
    (4, 7, '2026-12-09 16:58:44', true, true, true),
    (4, 9, '2026-12-09 16:58:44', true, true, true),
    (4, 10, '2026-12-09 16:58:44', true, true, true),
    (4, 11, '2026-12-09 16:58:44', true, true, true),
    (4, 12, '2026-12-09 16:58:44', true, true, true),
    (4, 13, '2026-12-09 16:58:44', true, true, true),
    (4, 14, '2026-12-09 16:58:44', true, true, true);
