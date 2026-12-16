"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import Topbar from "@/components/layout/Topbar";
import { isSuperAdminRoleName } from "@/lib/backendAccess.mjs";
import { FaPencilAlt, FaTrashAlt } from "react-icons/fa";

const emptyForm = { userName: "", userDesc: "", permissions: [] };
const permissionActions = [
  ["view", "Ver"],
  ["insert", "Inserir"],
  ["edit", "Editar"],
  ["delete", "Apagar"],
];

async function getErrorMessage(response, fallback) {
  const result = await response.json().catch(() => null);
  return result?.error || fallback;
}

export default function RolesPage() {
  const { data: session } = useSession();
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [planPermissions, setPlanPermissions] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalTab, setModalTab] = useState("details");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [permissionSearch, setPermissionSearch] = useState("");

  async function loadData() {
    const [rolesResponse, permissionsResponse, planPermissionsResponse] =
      await Promise.all([
        fetch("/api/roles"),
        fetch("/api/permissions"),
        fetch("/api/plans/current"),
      ]);
    if (!rolesResponse.ok) {
      throw new Error(await getErrorMessage(rolesResponse, "Não foi possível carregar os perfis."));
    }
    if (!permissionsResponse.ok) {
      throw new Error(await getErrorMessage(permissionsResponse, "Não foi possível carregar as permissões."));
    }
    if (!planPermissionsResponse.ok) {
      throw new Error(
        await getErrorMessage(
          planPermissionsResponse,
          "Não foi possível carregar as permissões do plano."
        )
      );
    }
    const [roleData, permissionData, planPermissionData] = await Promise.all([
      rolesResponse.json(),
      permissionsResponse.json(),
      planPermissionsResponse.json(),
    ]);
    setRoles(roleData);
    setPermissions(permissionData);
    setPlanPermissions(planPermissionData);
  }

  useEffect(() => {
    loadData()
      .catch((loadError) => {
        console.error(loadError);
        setError(loadError.message);
      })
      .finally(() => setLoading(false));
  }, []);

  const permissionGroups = useMemo(
    () =>
      Object.groupBy
        ? Object.groupBy(permissions, (permission) => permission.module)
        : permissions.reduce((groups, permission) => {
          (groups[permission.module] ||= []).push(permission);
          return groups;
        }, {}),
    [permissions]
  );
  const filteredRoles = roles.filter((role) =>
    (session?.user?.isSuperAdmin === true ||
      !isSuperAdminRoleName(role.userName)) &&
    [role.userName, role.userDesc]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(search.trim().toLowerCase()))
  );

  function openCreate() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setModalTab("details");
    setError("");
    setShowModal(true);
  }

  function openEdit(role) {
    setEditingId(role.userBOTypeID);
    setForm({
      userName: role.userName || "",
      userDesc: role.userDesc || "",
      permissions: role.permissions.map((permission) => ({
        permission_id: permission.Id,
        can_insert: permission.can_insert,
        can_edit: permission.can_edit,
        can_delete: permission.can_delete,
      })),
    });
    setModalTab("details");
    setError("");
    setShowModal(true);
  }

  function isPermissionEnabled(permissionId, action) {
    const assignment = form.permissions.find(
      (permission) => permission.permission_id === permissionId
    );
    if (action === "view") return Boolean(assignment);
    return Boolean(assignment?.[`can_${action}`]);
  }

  function isPlanPermissionEnabled(permissionId, action) {
    if (session?.user?.isSuperAdmin === true) return true;

    const assignment = planPermissions.find(
      (permission) => permission.permission_id === permissionId
    );
    if (action === "view") return Boolean(assignment);
    return Boolean(assignment?.[`can_${action}`]);
  }

  function togglePermission(permissionId, action) {
    setForm((current) => {
      const assignment = current.permissions.find(
        (permission) => permission.permission_id === permissionId
      );

      if (action === "view") {
        return {
          ...current,
          permissions: assignment
            ? current.permissions.filter(
              (permission) => permission.permission_id !== permissionId
            )
            : [
              ...current.permissions,
              {
                permission_id: permissionId,
                can_insert: false,
                can_edit: false,
                can_delete: false,
              },
            ],
        };
      }

      const field = `can_${action}`;
      if (assignment) {
        return {
          ...current,
          permissions: current.permissions.map((permission) =>
            permission.permission_id === permissionId
              ? { ...permission, [field]: !permission[field] }
              : permission
          ),
        };
      }

      return {
        ...current,
        permissions: [
          ...current.permissions,
          {
            permission_id: permissionId,
            can_insert: action === "insert",
            can_edit: action === "edit",
            can_delete: action === "delete",
          },
        ],
      };
    });
  }

  async function submitRole(event) {
    event.preventDefault();
    if (!form.userName.trim()) {
      setModalTab("details");
      setError("O nome do perfil é obrigatório.");
      return;
    }
    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        editingId ? `/api/roles/${editingId}` : "/api/roles",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, "Não foi possível guardar o perfil."));
      }
      await loadData();
      setShowModal(false);
    } catch (saveError) {
      console.error(saveError);
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteRole(role) {
    if (!window.confirm(`Eliminar o perfil "${role.userName}"?`)) return;
    setError("");
    try {
      const response = await fetch(`/api/roles/${role.userBOTypeID}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, "Não foi possível eliminar o perfil."));
      }
      await loadData();
    } catch (deleteError) {
      console.error(deleteError);
      setError(deleteError.message);
    }
  }

  const filteredPermissionGroups = useMemo(() => {
    const searchTerm = permissionSearch.trim().toLowerCase();

    return Object.entries(permissionGroups)
      .map(([module, group]) => [
        module,
        group.filter((permission) =>
          [
            permission.name,
            permission.permission_key,
            module,
          ]
            .filter(Boolean)
            .some((value) =>
              value.toLowerCase().includes(searchTerm)
            )
        ),
      ])
      .filter(([, group]) => group.length > 0);
  }, [permissionGroups, permissionSearch]);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="-mx-6 -mt-6">
        <Topbar title="Grupo de Utilizadores" />
      </div>

      <div className="my-6 flex flex-wrap items-center justify-between gap-4">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Pesquisar perfil..."
          className="h-11 w-80 max-w-full rounded-lg border border-gray-300 px-3 outline-none focus:border-red-500"
        />
        <button
          type="button"
          onClick={openCreate}
          className="h-11 rounded-lg bg-red-500 px-5 text-white hover:bg-red-600"
        >
          + Criar perfil
        </button>
      </div>

      {error && !showModal && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-md">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>
              <th className="p-4">Perfil</th>
              <th className="p-4">Descrição</th>
              <th className="p-4">Utilizadores</th>
              <th className="p-4">Permissões</th>
              <th className="p-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="p-6 text-center text-gray-500">A carregar perfis...</td></tr>
            ) : filteredRoles.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-gray-500">Nenhum perfil encontrado.</td></tr>
            ) : filteredRoles.map((role) => (
              <tr key={role.userBOTypeID} className="border-t border-gray-100">
                <td className="p-4 font-medium text-gray-900">{role.userName || "—"}</td>
                <td className="p-4 text-gray-600">{role.userDesc || "—"}</td>
                <td className="p-4">{role.userCount}</td>
                <td className="p-4">{role.permissions.length}</td>
                <td className="p-4">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(role)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <FaPencilAlt size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRole(role)}
                      disabled={role.userName?.toLowerCase() === "administrator" || role.userCount > 0}
                      className="rounded-lg bg-red-500 px-3 py-1 text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-gray-300"
                    >
                      <FaTrashAlt size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="mb-4 text-lg font-semibold">
              {editingId ? "Editar perfil" : "Criar perfil"}
            </h2>
            <form onSubmit={submitRole} className="flex flex-col gap-4">
              <div role="tablist" aria-label="Dados do perfil" className="flex border-b border-gray-200">
                {[
                  ["details", "Detalhes"],
                  ["permissions", "Permissões"],
                ].map(([tab, label]) => (
                  <button
                    key={tab}
                    id={`role-tab-${tab}`}
                    type="button"
                    role="tab"
                    aria-selected={modalTab === tab}
                    aria-controls={`role-panel-${tab}`}
                    onClick={() => setModalTab(tab)}
                    className={`border-b-2 px-4 py-2 text-sm font-medium ${modalTab === tab
                      ? "border-red-500 text-red-600"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                      }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <section
                id="role-panel-details"
                role="tabpanel"
                aria-labelledby="role-tab-details"
                hidden={modalTab !== "details"}
                className="flex flex-col gap-4"
              >
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Nome
                  <input
                    value={form.userName}
                    onChange={(event) => setForm((current) => ({ ...current, userName: event.target.value }))}
                    maxLength={100}
                    required={modalTab === "details"}
                    className="h-11 rounded-lg border border-gray-300 px-3 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Descrição
                  <input
                    value={form.userDesc}
                    onChange={(event) => setForm((current) => ({ ...current, userDesc: event.target.value }))}
                    maxLength={255}
                    className="h-11 rounded-lg border border-gray-300 px-3 font-normal"
                  />
                </label>
              </section>

              <section
                id="role-panel-permissions"
                role="tabpanel"
                aria-labelledby="role-tab-permissions"
                hidden={modalTab !== "permissions"}
              >
                <h3 className="mb-3 text-sm font-semibold">Permissões do perfil</h3>

                <input
                  type="text"
                  value={permissionSearch}
                  onChange={(event) => setPermissionSearch(event.target.value)}
                  placeholder="Pesquisar permissão..."
                  className="mb-4 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
                />

                {session?.user?.isSuperAdmin !== true && (
                  <p className="mb-3 text-xs text-gray-500">
                    As permissões desativadas não estão disponíveis no plano atual.
                  </p>
                )}
                {filteredPermissionGroups.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    {permissionSearch.trim()
                      ? "Nenhuma permissão encontrada."
                      : "Não existem permissões disponíveis."}
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {filteredPermissionGroups.map(([module, group]) => {
                      const enabledCount = group.filter((permission) =>
                        form.permissions.some(
                          (assignment) => assignment.permission_id === permission.Id
                        )
                      ).length;

                      return (
                        <details key={module} className="group rounded-lg border border-gray-200">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 font-medium marker:content-none">
                            <span>{module}</span>
                            <span className="text-xs font-normal text-gray-500">
                              {enabledCount} de {group.length} selecionadas
                            </span>
                          </summary>
                          <div className="overflow-x-auto border-t border-gray-100">
                            <table className="w-full min-w-[36rem] text-sm">
                              <thead className="bg-gray-50 text-left text-xs text-gray-600">
                                <tr>
                                  <th scope="col" className="px-3 py-2 font-medium">Permissão</th>
                                  {permissionActions.map(([, label]) => (
                                    <th key={label} scope="col" className="px-3 py-2 text-center font-medium">
                                      {label}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {group.map((permission) => (
                                  <tr key={permission.Id}>
                                    <th scope="row" className="px-3 py-3 text-left font-medium text-gray-800">
                                      <span className="block">{permission.name}</span>
                                      <span className="text-xs font-normal text-gray-500">
                                        {permission.permission_key}
                                      </span>
                                    </th>
                                    {permissionActions.map(([action, label]) => (
                                      <td key={action} className="px-3 py-3 text-center">
                                        <input
                                          type="checkbox"
                                          aria-label={`${label}: ${permission.name}`}
                                          checked={isPermissionEnabled(permission.Id, action)}
                                          disabled={
                                            !isPlanPermissionEnabled(
                                              permission.Id,
                                              action
                                            )
                                          }
                                          onChange={() => togglePermission(permission.Id, action)}
                                          title={
                                            isPlanPermissionEnabled(
                                              permission.Id,
                                              action
                                            )
                                              ? undefined
                                              : "Não disponível no plano atual"
                                          }
                                          className="h-4 w-4 rounded border-gray-300 text-red-500 focus:ring-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                                        />
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </details>
                      );
                    })}
                  </div>
                )}
              </section>

              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowModal(false)} disabled={saving} className="rounded-lg bg-gray-200 px-4 py-2">
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="rounded-lg bg-red-500 px-4 py-2 text-white disabled:bg-red-300">
                  {saving ? "A guardar..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
