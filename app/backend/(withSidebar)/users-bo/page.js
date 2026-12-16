"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import Topbar from "@/components/layout/Topbar";
import {
  canChangeUserExpiration,
  hasAnyPermission,
  isSuperAdminRoleName,
  isSuperAdminUser,
} from "@/lib/backendAccess.mjs";
import { FaPencilAlt } from "react-icons/fa";
import { FaCheck } from "react-icons/fa";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { MdClose } from "react-icons/md";
import { useTranslations } from "@/app/hooks/useTranslations";

// As mensagens comparadas em getPasswordFieldErrors vêm da API e mantêm-se em português.
// O segundo valor é a chave da tradução em t.backend.roles.actions
const permissionActions = [
  ["view", "view"],
  ["insert", "insert"],
  ["edit", "edit"],
  ["delete", "delete"],
];

async function getErrorMessage(response, fallback) {
  const result = await response.json().catch(() => null);
  return result?.error || fallback;
}

function formatDate(value, locale = "pt-PT") {
  return value ? new Date(value).toLocaleDateString(locale) : "—";
}

function getPasswordFieldErrors(message) {
  if (
    message === "Introduza a palavra-passe atual." ||
    message === "A palavra-passe atual está incorreta."
  ) {
    return { currentPassword: true };
  }

  if (message === "As novas palavras-passe não coincidem.") {
    return { newPassword: true, confirmPassword: true };
  }

  if (message === "Confirme a nova palavra-passe.") {
    return { confirmPassword: true };
  }

  if (
    message === "A nova palavra-passe deve ser diferente da atual." ||
    message ===
    "A palavra-passe nova deve ter pelo menos 8 caracteres e no máximo 72 bytes."
  ) {
    return { newPassword: true };
  }

  return {};
}

export default function UsersBOPage() {
  const t = useTranslations();
  const ub = t.backend.usersBo;
  const { data: session } = useSession();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [planExpirationDate, setPlanExpirationDate] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedUser, setSelectedUser] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [showConfirmCreatePassword, setShowConfirmCreatePassword] =
    useState(false);
  const [modalTab, setModalTab] = useState("details");
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordVisibility, setPasswordVisibility] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [passwordFieldErrors, setPasswordFieldErrors] = useState({});
  const [passwordMessage, setPasswordMessage] = useState("");
  const [createForm, setCreateForm] = useState({
    username: "",
    password: "",
    confirmPassword: "",
    user_type_id: "",
    expired_at: "",
  });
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
  const canChangeSelectedPassword =
    selectedUser != null &&
    (isEditingOwnAccount ||
      session?.user?.isAdmin === true ||
      isSuperAdmin) &&
    (isSuperAdmin || !isSuperAdminUser(selectedUser));
  const canEditExpiration = canChangeUserExpiration(
    {
      id: session?.user?.id,
      isAdmin: session?.user?.isAdmin === true,
      isSuperAdmin,
    },
    selectedUser
  );
  const canCreateUser = hasAnyPermission(session?.user, [
    { permissionKey: "usersbo", action: "insert" },
  ]);

  async function loadData() {
    const [
      usersResponse,
      rolesResponse,
      permissionsResponse,
      propertiesResponse,
    ] = await Promise.all([
      fetch("/api/users/bo"),
      fetch("/api/roles"),
      fetch("/api/permissions"),
      fetch("/api/properties"),
    ]);
    if (!usersResponse.ok) {
      throw new Error(await getErrorMessage(usersResponse, ub.loadError));
    }
    if (!rolesResponse.ok) {
      throw new Error(await getErrorMessage(rolesResponse, t.backend.roles.loadError));
    }
    if (!permissionsResponse.ok) {
      throw new Error(await getErrorMessage(permissionsResponse, t.backend.permissions.loadError));
    }
    if (!propertiesResponse.ok) {
      throw new Error(await getErrorMessage(propertiesResponse, ub.planValidityError));
    }
    const [userData, roleData, permissionData, propertyData] = await Promise.all([
      usersResponse.json(),
      rolesResponse.json(),
      permissionsResponse.json(),
      propertiesResponse.json(),
    ]);
    setUsers(userData);
    setRoles(roleData);
    setPermissions(permissionData);
    setPlanExpirationDate(
      propertyData[0]?.plan_expiration_date?.slice(0, 10) || ""
    );
  }

  useEffect(() => {
    loadData()
      .catch((loadError) => {
        console.error(loadError);
        setError(loadError.message);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (planExpirationDate) {
      setCreateForm((current) => ({
        ...current,
        expired_at: current.expired_at || planExpirationDate,
      }));
    }
  }, [planExpirationDate]);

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
  const expirationDateHint = planExpirationDate
    ? `${ub.expirationLimit.replace(
      "{date}",
      new Date(`${planExpirationDate}T00:00:00.000Z`).toLocaleDateString(
        t.geral.dateLocale
      )
    )} ${ub.expirationEmptyHint}`
    : ub.expirationEmptyHint;

  function openCreateUser() {
    setCreateForm({
      username: "",
      password: "",
      confirmPassword: "",
      user_type_id: "",
      expired_at: planExpirationDate || "",
    });

    setShowCreatePassword(false);
    setShowConfirmCreatePassword(false);
    setError("");
    setShowCreateModal(true);
  }

  function editUser(user) {
    setSelectedUser(user);
    setModalTab("details");
    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setPasswordVisibility({ current: false, new: false, confirm: false });
    setPasswordFieldErrors({});
    setPasswordMessage("");
    setForm({
      active: user.active,
      user_type_id:
        user.user_type_id == null ? "" : String(user.user_type_id),
      expired_at: user.expired_at
        ? new Date(user.expired_at).toISOString().slice(0, 10)
        : "",
    });
    setError("");
  }

  function closeEditUser() {
    setSelectedUser(null);
    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setPasswordVisibility({ current: false, new: false, confirm: false });
    setPasswordFieldErrors({});
    setPasswordMessage("");
    setError("");
  }

 async function createUser(event) {
  event.preventDefault();
  setError("");

  // Validar se a data não ultrapassa a validade do plano
  if (
    createForm.expired_at &&
    planExpirationDate &&
    createForm.expired_at > planExpirationDate
  ) {
    setError(
      ub.expirationAfterPlan
    );
    return;
  }

  if (createForm.password !== createForm.confirmPassword) {
    setError(t.geral.signValues.messages.error.passwordsDoNotMatch);
    return;
  }

  setSaving(true);
  try {
    const response = await fetch("/api/users/bo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: createForm.username,
        password: createForm.password,
        user_type_id: Number(createForm.user_type_id),
        expired_at: createForm.expired_at || null,
      }),
    });

    if (!response.ok) {
      throw new Error(
        await getErrorMessage(response, ub.createError)
      );
    }

    await loadData();
    setShowCreateModal(false);
  } catch (createError) {
    console.error(createError);
    setError(createError.message);
  } finally {
    setSaving(false);
  }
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
          user_type_id:
            form.user_type_id === "" ? null : Number(form.user_type_id),
          expired_at: form.expired_at || null,
        }),
      });
      if (!response.ok) {
        throw new Error(
          await getErrorMessage(
            response,
            ub.saveError
          )
        );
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

  async function changeUserPassword(event) {
    event.preventDefault();
    if (!selectedUser) return;
    setError("");
    setPasswordMessage("");
    setPasswordFieldErrors({});

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      const message = "As novas palavras-passe não coincidem.";
      setPasswordFieldErrors(getPasswordFieldErrors(message));
      setError(ub.newPasswordsMismatch);
      return;
    }

    if (passwordForm.newPassword === passwordForm.currentPassword) {
      const message = "A nova palavra-passe deve ser diferente da atual.";
      setPasswordFieldErrors(getPasswordFieldErrors(message));
      setError(ub.newPasswordSame);
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/account/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: selectedUser.user_id,
          current_password: passwordForm.currentPassword,
          new_password: passwordForm.newPassword,
          confirm_password: passwordForm.confirmPassword,
        }),
      });

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(
            response,
            ub.passwordUpdateError
          )
        );
      }

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setPasswordVisibility({ current: false, new: false, confirm: false });
      setPasswordFieldErrors({});
      setPasswordMessage(ub.passwordUpdated);
    } catch (passwordError) {
      console.error(passwordError);
      setPasswordFieldErrors(
        getPasswordFieldErrors(passwordError.message)
      );
      setError(passwordError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="-mx-6 -mt-6">
        <Topbar title={t.sidebar.usersBo} />
      </div>

      <div className="my-6 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={ub.search}
          className="h-11 min-w-64 flex-1 rounded-lg border border-gray-300 px-3 outline-none focus:border-red-500"
        />
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="h-11 rounded-lg border border-gray-300 bg-white px-3"
          aria-label={t.backend.usersFo.filterStatus}
        >
          <option value="all">{t.backend.usersFo.allStatuses}</option>
          <option value="active">{t.backend.usersFo.active}</option>
          <option value="inactive">{ub.inactive}</option>
        </select>
        {canCreateUser && (
          <button
            type="button"
            onClick={openCreateUser}
            disabled={loading || visibleRoles.length === 0}
            className="h-11 shrink-0 rounded-lg bg-red-500 px-5 text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
          >
            {`+ ${ub.add}`}
          </button>
        )}
      </div>

      {error && !selectedUser && !showCreateModal && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-md">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>
              <th className="p-4">{ub.user}</th>
              <th className="p-4">{ub.role}</th>
              <th className="p-4">{t.geral.crud.active}</th>
              <th className="p-4">{ub.lastAccess}</th>
              <th className="p-4 text-right">{t.geral.crud.actions}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="p-6 text-center text-gray-500">{ub.loading}</td></tr>
            ) : filteredUsers.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-gray-500">{t.backend.usersFo.empty}</td></tr>
            ) : filteredUsers.map((user) => (
              <tr key={user.user_id} className="border-t border-gray-100">
                <td className="p-4">
                  <span className="block font-medium text-gray-900">{user.username}</span>
                  <span className="text-xs text-gray-500">ID {user.user_id}</span>
                </td>
                <td className="p-4">{user.role?.userName || ub.noRole}</td>
                <td className="p-4">
                  <span
                    className={`inline-flex items-center justify-center rounded-md px-2 py-1 shadow-md ${user.active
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
                <td className="p-4 text-gray-600">{formatDate(user.last_login, t.geral.dateLocale)}</td>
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

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-user-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 id="create-user-title" className="mb-5 text-lg font-semibold">
              {ub.addTitle}
            </h2>
            <form onSubmit={createUser} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1 text-sm font-medium">
                {t.geral.signValues.email}
                <input
                  type="text"
                  autoComplete="username"
                  maxLength={100}
                  required
                  value={createForm.username}
                  onChange={(event) =>
                    setCreateForm((current) => ({
                      ...current,
                      username: event.target.value,
                    }))
                  }
                  className="h-11 rounded-lg border border-gray-300 px-3 font-normal"
                />
              </label>

              <label className="flex flex-col gap-1 text-sm font-medium">
                {t.geral.signValues.password}
                <div className="relative">
                  <input
                    type={showCreatePassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    required
                    value={createForm.password}
                    onChange={(event) =>
                      setCreateForm((current) => ({
                        ...current,
                        password: event.target.value,
                      }))
                    }
                    className="h-11 w-full rounded-lg border border-gray-300 px-3 pr-10 font-normal"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowCreatePassword((visible) => !visible)
                    }
                    aria-label={
                      showCreatePassword
                        ? t.geral.signValues.hidePassword
                        : t.geral.signValues.showPassword
                    }
                    aria-pressed={showCreatePassword}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 hover:text-gray-700"
                  >
                    {showCreatePassword ? (
                      <FiEyeOff aria-hidden="true" />
                    ) : (
                      <FiEye aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1 text-sm font-medium">
                {t.geral.signValues.confirmPassword}
                <div className="relative">
                  <input
                    type={showConfirmCreatePassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    required
                    value={createForm.confirmPassword}
                    onChange={(event) =>
                      setCreateForm((current) => ({
                        ...current,
                        confirmPassword: event.target.value,
                      }))
                    }
                    className="h-11 w-full rounded-lg border border-gray-300 px-3 pr-10 font-normal"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmCreatePassword((visible) => !visible)
                    }
                    aria-label={
                      showConfirmCreatePassword
                        ? ub.hideConfirmPassword
                        : ub.showConfirmPassword
                    }
                    aria-pressed={showConfirmCreatePassword}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 hover:text-gray-700"
                  >
                    {showConfirmCreatePassword ? (
                      <FiEyeOff aria-hidden="true" />
                    ) : (
                      <FiEye aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm font-medium">
                  {ub.role}
                  <select
                    required
                    value={createForm.user_type_id}
                    onChange={(event) =>
                      setCreateForm((current) => ({
                        ...current,
                        user_type_id: event.target.value,
                      }))
                    }
                    className="h-11 rounded-lg border border-gray-300 bg-white px-3 font-normal"
                  >
                    <option value="">{ub.selectRole}</option>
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
                  {ub.expirationDate}
                  <input
                    type="date"
                    value={createForm.expired_at}
                    max={planExpirationDate || undefined}
                    onChange={(event) =>
                      setCreateForm((current) => ({
                        ...current,
                        expired_at: event.target.value,
                      }))
                    }
                    className="h-11 w-full min-w-0 rounded-lg border border-gray-300 px-3 font-normal"
                  />
                  <span className="text-xs font-normal text-gray-500">
                    {expirationDateHint}
                  </span>
                </label>
              </div>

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
                  onClick={() => setShowCreateModal(false)}
                  disabled={saving}
                  className="rounded-lg bg-gray-200 px-4 py-2 disabled:opacity-50"
                >
                  {t.geral.buttons.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-red-500 px-4 py-2 text-white disabled:bg-red-300"
                >
                  {saving ? t.geral.crud.creating : ub.createUser}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="mb-4 text-lg font-semibold">
              {t.geral.crud.edit} {selectedUser.username}
            </h2>
            <form
              onSubmit={
                modalTab === "password" ? changeUserPassword : saveUser
              }
              className="flex flex-col gap-5"
            >
              <div
                role="tablist"
                aria-label={ub.userData}
                className="flex border-b border-gray-200"
              >
                {[
                  ["details", t.backend.roles.details],
                  ["permissions", t.sidebar.permissions],
                  ...(canChangeSelectedPassword
                    ? [["password", ub.updatePassword]]
                    : []),
                ].map(([tab, label]) => (
                  <button
                    key={tab}
                    id={`user-tab-${tab}`}
                    type="button"
                    role="tab"
                    aria-selected={modalTab === tab}
                    aria-controls={`user-panel-${tab}`}
                    onClick={() => {
                      setModalTab(tab);
                      setError("");
                      setPasswordMessage("");
                      setPasswordFieldErrors({});
                    }}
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
                id="user-panel-details"
                role="tabpanel"
                aria-labelledby="user-tab-details"
                hidden={modalTab !== "details"}
                className="flex flex-col gap-4"
              >
                <div className="grid gap-4 md:grid-cols-3">
                  <label className="flex flex-col gap-1 text-sm font-medium">
                    {ub.role}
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
                      <option value="">{ub.noRole}</option>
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
                    {ub.expirationDate}
                    <input
                      type="date"
                      value={form.expired_at}
                      max={planExpirationDate || undefined}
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
                        ? expirationDateHint
                        : isSuperAdminUser(selectedUser)
                          ? ub.onlySuperAdminExpiration
                          : isEditingOwnAccount
                            ? ub.cannotChangeOwnExpiration
                            : ub.onlyAdminExpiration}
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
                      {ub.activeUser}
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
                  {ub.userPermissions}
                </h3>
                <p className="mb-3 text-xs text-gray-500">
                  {ub.inheritedPermissions}
                </p>

                {Object.entries(permissionGroups).length === 0 ? (
                  <p className="text-sm text-gray-500">
                    {t.backend.roles.noPermissions}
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
                              {t.backend.roles.selectedCount.replace("{count}", enabledCount).replace("{total}", group.length)}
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
                                    {t.backend.roles.permission}
                                  </th>
                                  {permissionActions.map(([, label]) => (
                                    <th
                                      key={label}
                                      scope="col"
                                      className="px-3 py-2 text-center font-medium"
                                    >
                                      {t.backend.roles.actions[label]}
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
                                              aria-label={`${t.backend.roles.actions[label]}: ${permission.name}`}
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

              {canChangeSelectedPassword && (
                <section
                  id="user-panel-password"
                  role="tabpanel"
                  aria-labelledby="user-tab-password"
                  hidden={modalTab !== "password"}
                  className="flex flex-col gap-4"
                >
                  <p className="text-sm text-gray-600">
                    {ub.passwordHint}
                  </p>

                  <div className="grid grid-cols-1 gap-4">
                    {[
                      ["current", ub.currentPassword, "currentPassword"],
                      ["new", ub.newPassword, "newPassword"],
                      ["confirm", ub.confirmNewPassword, "confirmPassword"],
                    ].map(([field, label, valueKey]) => (
                      <label
                        key={field}
                        className="flex flex-col gap-1 text-sm font-medium"
                      >
                        {label}
                        <div className="relative">
                          <input
                            type={passwordVisibility[field] ? "text" : "password"}
                            autoComplete={
                              field === "current"
                                ? "current-password"
                                : "new-password"
                            }
                            minLength={field === "current" ? undefined : 8}
                            maxLength={72}
                            required={modalTab === "password"}
                            value={passwordForm[valueKey]}
                            aria-invalid={Boolean(
                              passwordFieldErrors[valueKey]
                            )}
                            onChange={(event) => {
                              setPasswordForm((current) => ({
                                ...current,
                                [valueKey]: event.target.value,
                              }));
                              setError("");
                              setPasswordMessage("");
                              setPasswordFieldErrors({});
                            }}
                            className={`h-11 w-full rounded-lg border px-3 pr-10 font-normal ${passwordFieldErrors[valueKey]
                                ? "border-red-500"
                                : "border-gray-300"
                              }`}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPasswordVisibility((current) => ({
                                ...current,
                                [field]: !current[field],
                              }))
                            }
                            aria-label={
                              passwordVisibility[field]
                                ? `${ub.hide} ${label.toLowerCase()}`
                                : `${ub.show} ${label.toLowerCase()}`
                            }
                            aria-pressed={passwordVisibility[field]}
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 hover:text-gray-700"
                          >
                            {passwordVisibility[field] ? (
                              <FiEyeOff aria-hidden="true" />
                            ) : (
                              <FiEye aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </label>
                    ))}
                  </div>
                  {passwordMessage && (
                    <p
                      role="status"
                      className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
                    >
                      {passwordMessage}
                    </p>
                  )}
                </section>
              )}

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
                  onClick={closeEditUser}
                  disabled={saving}
                  className="rounded-lg bg-gray-200 px-4 py-2"
                >
                  {t.geral.buttons.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-red-500 px-4 py-2 text-white disabled:bg-red-300"
                >
                  {saving
                    ? modalTab === "password"
                      ? t.geral.updating
                      : t.geral.buttons.saving
                    : modalTab === "password"
                      ? ub.updatePassword
                      : t.geral.crud.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
