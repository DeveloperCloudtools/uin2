export function applyPlanPermissionLimits(rolePermissions, planPermissions) {
  const planPermissionsByKey = new Map(
    planPermissions.map((permission) => [
      permission.permission_key,
      permission,
    ])
  );

  return rolePermissions
    .filter((rolePermission) =>
      planPermissionsByKey.has(rolePermission.permission_key)
    )
    .map((rolePermission) => {
      const planPermission = planPermissionsByKey.get(
        rolePermission.permission_key
      );

      return {
        ...rolePermission,
        can_insert:
          rolePermission.can_insert === true &&
          planPermission.can_insert === true,
        can_edit:
          rolePermission.can_edit === true &&
          planPermission.can_edit === true,
        can_delete:
          rolePermission.can_delete === true &&
          planPermission.can_delete === true,
      };
    });
}
