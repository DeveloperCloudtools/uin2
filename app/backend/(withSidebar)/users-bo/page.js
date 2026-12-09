"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import Topbar from "@/components/layout/Topbar";
import {
  canChangeUserExpiration,
  isSuperAdminRoleName,
  isSuperAdminUser,
} from "@/lib/backendAccess.mjs";
import { FaPencilAlt } from "react-icons/fa";
import { FaCheck } from "react-icons/fa";
import { MdClose } from "react-icons/md";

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

function formatDate(value) {
  return value ? new Date(value).toLocaleString("pt-PT") : "—";
}

export default function UsersBOPage() {
  const { data: session } = useSession();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedUser, setSelectedUser] = useState(null);
  const [modalTab, setModalTab] = useState("details");
  const [form, setForm] = useState({
    active: true,
    user_type_id: "",
    expired_at: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const isSuperAdmin = session?.user?.isSuperAdmin === true;
  const visibleRoles = roles.filter(
    (role) => isSuperAdmin || !isSuperAdminRoleName(role.userName)
  );
  const visibleUsers = users.filter(
    (user) => isSuperAdmin || !isSuperAdminUser(user)
  );
  const isEditingOwnAccount =
    selectedUser != null &&
    Number(session?.user?.id) === Number(selectedUser.user_id);
  const canEditExpiration = canChangeUserExpiration(
    {
      id: session?.user?.id,
      isAdmin: session?.user?.isAdmin === true,
      isSuperAdmin,
    },
    selectedUser
  );

  async function loadData() {
    const [usersResponse, rolesResponse, permissionsResponse] = await Promise.all([
      fetch("/api/users/bo"),
      fetch("/api/roles"),
      fetch("/api/permissions"),
    ]);
    if (!usersResponse.ok) {
      throw new Error(await getErrorMessage(usersResponse, "Não foi possível carregar utilizadores BO."));
    }
    if (!rolesResponse.ok) {
      throw new Error(await getErrorMessage(rolesResponse, "Não foi possível carregar roles."));
    }
    if (!permissionsResponse.ok) {
      throw new Error(await getErrorMessage(permissionsResponse, "Não foi possível carregar permissões."));
    }
    const [userData, roleData, permissionData] = await Promise.all([
      usersResponse.json(),
      rolesResponse.json(),
      permissionsResponse.json(),
    ]);
    setUsers(userData);
    setRoles(roleData);
    setPermissions(permissionData);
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
      permissions.reduce((groups, permission) => {
        (groups[permission.module] ||= []).push(permission);
        return groups;
      }, {}),
    [permissions]
  );
  const filteredUsers = visibleUsers.filter((user) => {
    if (status === "active" && !user.active) return false;
    if (status === "inactive" && user.active) return false;
    const query = search.trim().toLowerCase();
    return (
      !query ||
      [user.username, user.role?.userName, String(user.user_id)]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  });
  const selectedRole = roles.find(
    (role) => role.userBOTypeID === Number(form.user_type_id)
  );

function editUser(user) {
  setSelectedUser(user);
  setModalTab("details");
  setForm({
    active: user.active,
    user_type_id: user.user_type_id == null
      ? ""
      : String(user.user_type_id),
    expired_at: user.expired_at
      ? new Date(user.expired_at).toISOString().slice(0, 10)
      : "",
  });
  setError("");
}

  async function saveUser(event) {
    event.preventDefault();
    if (!selectedUser) return;
    setSaving(true);
    setError("");

    try {
      const response = await fetch(`/api/users/bo/${selectedUser.user_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
  active: form.active,
  user_type_id: form.user_type_id === ""
    ? null
    : Number(form.user_type_id),
  expired_at: form.expired_at || null,
}),
      });
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, "Não foi possível guardar o utilizador."));
      }
      await loadData();
      setSelectedUser(null);
    } catch (saveError) {
      console.error(saveError);
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="-mx-6 -mt-6">
        <Topbar title="Utilizadores BO" />
      </div>

      <div className="my-6 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Pesquisar nome, role ou ID..."
          className="h-11 min-w-64 flex-1 rounded-lg border border-gray-300 px-3 outline-none focus:border-red-500"
        />
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="h-11 rounded-lg border border-gray-300 bg-white px-3"
          aria-label="Filtrar por estado"
        >
          <option value="all">Todos os estados</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
        </select>
      </div>

      {error && !selectedUser && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-md">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>
              <th className="p-4">Utilizador</th>
              <th className="p-4">Role</th>
              <th className="p-4">Estado</th>
              <th className="p-4">Último acesso</th>
              <th className="p-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="p-6 text-center text-gray-500">A carregar utilizadores BO...</td></tr>
            ) : filteredUsers.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-gray-500">Nenhum utilizador encontrado.</td></tr>
            ) : filteredUsers.map((user) => (
              <tr key={user.user_id} className="border-t border-gray-100">
                <td className="p-4">
                  <span className="block font-medium text-gray-900">{user.username}</span>
                  <span className="text-xs text-gray-500">ID {user.user_id}</span>
                </td>
                <td className="p-4">{user.role?.userName || "Sem role"}</td>
                <td className="p-4">
                 <span
  className={`inline-flex items-center justify-center rounded-md px-2 py-1 shadow-md ${
    user.active
      ? "bg-green-100 text-green-700 shadow-green-300/60"
      : "bg-red-100 text-red-700 shadow-red-300/60"
  }`}
>
  {user.active ? (
    <FaCheck className="h-3 w-3" />
  ) : (
    <MdClose className="h-3 w-3" />
  )}
</span>
                </td>
                <td className="p-4 text-gray-600">{formatDate(user.last_login)}</td>
                <td className="p-4 text-right">
                  <button
                    type="button"
                    onClick={() => editUser(user)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FaPencilAlt size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="mb-4 text-lg font-semibold">
              Editar {selectedUser.username}
            </h2>
            <form onSubmit={saveUser} className="flex flex-col gap-5">
              <div
                role="tablist"
                aria-label="Dados do utilizador"
                className="flex border-b border-gray-200"
              >
                {[
                  ["details", "Detalhes"],
                  ["permissions", "Permissões"],
                ].map(([tab, label]) => (
                  <button
                    key={tab}
                    id={`user-tab-${tab}`}
                    type="button"
                    role="tab"
                    aria-selected={modalTab === tab}
                    aria-controls={`user-panel-${tab}`}
                    onClick={() => setModalTab(tab)}
                    className={`border-b-2 px-4 py-2 text-sm font-medium ${
                      modalTab === tab
                        ? "border-red-500 text-red-600"
                        : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <section
                id="user-panel-details"
                role="tabpanel"
                aria-labelledby="user-tab-details"
                hidden={modalTab !== "details"}
                className="flex flex-col gap-4"
              >
                <div className="grid gap-4 md:grid-cols-3">
                  <label className="flex flex-col gap-1 text-sm font-medium">
                    Role
                    <select
                      value={form.user_type_id}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          user_type_id: event.target.value,
                        }))
                      }
                      className="h-11 rounded-lg border border-gray-300 bg-white px-3 font-normal"
                    >
                      <option value="">Sem role</option>
                      {visibleRoles.map((role) => (
                        <option
                          key={role.userBOTypeID}
                          value={role.userBOTypeID}
                        >
                          {role.userName}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-sm font-medium">
                    Data de expiração
                    <input
                      type="date"
                      value={form.expired_at}
                      disabled={!canEditExpiration}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          expired_at: event.target.value,
                        }))
                      }
                      className="h-11 rounded-lg border border-gray-300 bg-white px-3 font-normal disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500"
                    />
                    <span className="text-xs font-normal text-gray-500">
                      {canEditExpiration
                        ? "Deixe vazio para não definir uma data de expiração."
                        : isSuperAdminUser(selectedUser)
                          ? "Apenas um SuperAdmin pode alterar a validade deste utilizador."
                          : isEditingOwnAccount
                            ? "Não pode alterar a própria data de validade."
                            : "Apenas Admin ou SuperAdmin pode alterar datas de validade."}
                    </span>
                  </label>

                  <div className="flex items-start justify-end">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={form.active}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            active: event.target.checked,
                          }))
                        }
                        className="accent-red-500"
                      />
                      Utilizador ativo
                    </label>
                  </div>
                </div>
              </section>

              <section
                id="user-panel-permissions"
                role="tabpanel"
                aria-labelledby="user-tab-permissions"
                hidden={modalTab !== "permissions"}
              >
                <h3 className="mb-1 text-sm font-semibold">
                  Permissões do utilizador
                </h3>
                <p className="mb-3 text-xs text-gray-500">
                  As permissões são herdadas da role selecionada e não podem
                  ser alteradas neste modal.
                </p>

                {Object.entries(permissionGroups).length === 0 ? (
                  <p className="text-sm text-gray-500">
                    Não existem permissões disponíveis.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {Object.entries(permissionGroups).map(([module, group]) => {
                      const enabledCount = group.filter((permission) =>
                        selectedRole?.permissions?.some(
                          (assignment) => assignment.Id === permission.Id
                        )
                      ).length;

                      return (
                        <details
                          key={module}
                          className="group rounded-lg border border-gray-200"
                        >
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
                                  <th
                                    scope="col"
                                    className="px-3 py-2 font-medium"
                                  >
                                    Permissão
                                  </th>
                                  {permissionActions.map(([, label]) => (
                                    <th
                                      key={label}
                                      scope="col"
                                      className="px-3 py-2 text-center font-medium"
                                    >
                                      {label}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {group.map((permission) => {
                                  const assignment =
                                    selectedRole?.permissions?.find(
                                      (rolePermission) =>
                                        rolePermission.Id === permission.Id
                                    );

                                  return (
                                    <tr key={permission.Id}>
                                      <th
                                        scope="row"
                                        className="px-3 py-3 text-left font-medium text-gray-800"
                                      >
                                        <span className="block">
                                          {permission.name}
                                        </span>
                                        <span className="text-xs font-normal text-gray-500">
                                          {permission.permission_key}
                                        </span>
                                      </th>
                                      {permissionActions.map(([action, label]) => {
                                        const checked =
                                          action === "view"
                                            ? Boolean(assignment)
                                            : Boolean(
                                                assignment?.[`can_${action}`]
                                              );

                                        return (
                                          <td
                                            key={action}
                                            className="px-3 py-3 text-center"
                                          >
                                            <input
                                              type="checkbox"
                                              aria-label={`${label}: ${permission.name}`}
                                              checked={checked}
                                              disabled
                                              className="h-4 w-4 rounded border-gray-300 text-red-500 focus:ring-red-500"
                                            />
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  );
                                })}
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
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  disabled={saving}
                  className="rounded-lg bg-gray-200 px-4 py-2"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-red-500 px-4 py-2 text-white disabled:bg-red-300"
                >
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
