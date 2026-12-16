"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import Topbar from "@/components/layout/Topbar";
import { FaPencilAlt } from "react-icons/fa";
import { useTranslations } from "@/app/hooks/useTranslations";

const emptyForm = {
  name: "",
  description: "",
  price: "",
  currency: "EUR",
  is_active: true,
  display_order: "0",
  permissions: [],
  conditions: {
    area_limit: "",
    outlet_limit: "",
    menu_limit: "",
    submenu_limit: "",
    area_unlimited: true,
    outlet_unlimited: true,
    menu_unlimited: true,
    submenu_unlimited: true,
  },
};

// O segundo valor é a chave da tradução (t.backend.roles.actions / t.sidebar)
const permissionActions = [
  ["view", "view"],
  ["insert", "insert"],
  ["edit", "edit"],
  ["delete", "delete"],
];

const conditionFields = [
  ["area", "areas"],
  ["outlet", "outlets"],
  ["menu", "menus"],
  ["submenu", "submenus"],
];

async function getErrorMessage(response, fallback) {
  const result = await response.json().catch(() => null);
  return result?.error || fallback;
}

export default function PlansPage() {
  const t = useTranslations();
  const pl = t.backend.plans;
  const { data: session, status } = useSession();
  const isSuperAdmin = session?.user?.isSuperAdmin === true;
  const [plans, setPlans] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalTab, setModalTab] = useState("details");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadData() {
    const [plansResponse, permissionsResponse] = await Promise.all([
      fetch("/api/plans"),
      fetch("/api/permissions"),
    ]);
    if (!plansResponse.ok) {
      throw new Error(
        await getErrorMessage(plansResponse, pl.loadError)
      );
    }
    if (!permissionsResponse.ok) {
      throw new Error(
        await getErrorMessage(
          permissionsResponse,
          t.backend.permissions.loadError
        )
      );
    }

    const [plansData, permissionsData] = await Promise.all([
      plansResponse.json(),
      permissionsResponse.json(),
    ]);
    setPlans(plansData);
    setPermissions(permissionsData);
  }

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }

    loadData()
      .catch((loadError) => {
        console.error(loadError);
        setError(loadError.message);
      })
      .finally(() => setLoading(false));
  }, [status, isSuperAdmin]);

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

  const filteredPlans = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return plans;
    return plans.filter((plan) =>
      [plan.name, plan.description, plan.currency]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [plans, search]);

  async function openEdit(plan) {
    setEditingId(plan.plan_id);
    setModalTab("details");
    setError("");
    setShowModal(true);

    try {
      const response = await fetch(`/api/plans/${plan.plan_id}`);
      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, pl.loadOneError)
        );
      }
      const planDetails = await response.json();
      setForm({
        name: planDetails.name || "",
        description: planDetails.description || "",
        price:
          planDetails.price == null ? "" : String(planDetails.price),
        currency: planDetails.currency || "EUR",
        is_active: planDetails.is_active !== false,
        display_order: String(planDetails.display_order ?? 0),
        permissions: planDetails.PlanPermissions.map((permission) => ({
          permission_id: permission.permission_id,
          can_insert: permission.can_insert,
          can_edit: permission.can_edit,
          can_delete: permission.can_delete,
        })),
        conditions: Object.fromEntries(
          conditionFields.flatMap(([key]) => {
            const limit = planDetails.PlanConditions?.[`${key}_limit`];
            return [
              [`${key}_limit`, limit == null ? "" : String(limit)],
              [`${key}_unlimited`, limit == null],
            ];
          })
        ),
      });
    } catch (loadError) {
      console.error(loadError);
      setError(loadError.message);
    }
  }

  function handleChange(event) {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function handleConditionChange(event) {
    const { name, value, checked, type } = event.target;
    const isUnlimited = name.endsWith("_unlimited");
    const key = name.replace(/_unlimited$/, "");

    setForm((current) => ({
      ...current,
      conditions: {
        ...current.conditions,
        [name]: type === "checkbox" ? checked : value,
        ...(isUnlimited && checked ? { [`${key}_limit`]: "" } : {}),
      },
    }));
  }

  function isPermissionEnabled(permissionId, action) {
    const assignment = form.permissions.find(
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

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      setModalTab("details");
      setError(pl.nameRequired);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/plans/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, pl.saveError)
        );
      }

      const updatedPlan = await response.json();
      setPlans((current) =>
        current.map((plan) =>
          plan.plan_id === updatedPlan.plan_id
            ? {
                plan_id: updatedPlan.plan_id,
                name: updatedPlan.name,
                description: updatedPlan.description,
                price: updatedPlan.price,
                currency: updatedPlan.currency,
                is_active: updatedPlan.is_active,
                display_order: updatedPlan.display_order,
                created_at: updatedPlan.created_at,
                updated_at: updatedPlan.updated_at,
              }
            : plan
        )
      );
      setShowModal(false);
    } catch (saveError) {
      console.error(saveError);
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  if (status === "loading" || loading) {
    return (
      <div className="-mx-6 -mt-6">
        <Topbar title={t.sidebar.plans} />
        <div className="p-6">{t.geral.loading}</div>
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <div className="-mx-6 -mt-6">
        <Topbar title={t.sidebar.plans} />
        <div className="p-6">
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {pl.superAdminOnly}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="-mx-6 -mt-6">
      <Topbar title={t.sidebar.plans} />
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={pl.search}
            className="h-10 w-full max-w-sm rounded-lg border border-gray-300 px-3"
          />
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="p-4">ID</th>
                <th className="p-4">{t.geral.crud.name}</th>
                <th className="p-4">{pl.price}</th>
                <th className="p-4">{t.geral.crud.status}</th>
                <th className="p-4 text-right">{t.geral.crud.actions}</th>
              </tr>
            </thead>
            <tbody>
              {filteredPlans.map((plan) => (
                <tr key={plan.plan_id} className="border-t border-gray-100">
                  <td className="p-4">{plan.plan_id}</td>
                  <td className="p-4 font-medium">{plan.name}</td>
                  <td className="p-4">
                    {plan.price == null
                      ? "—"
                      : new Intl.NumberFormat("pt-PT", {
                          style: "currency",
                          currency: plan.currency || "EUR",
                        }).format(Number(plan.price))}
                  </td>
                  <td className="p-4">
                    {plan.is_active ? t.geral.crud.active : t.geral.crud.inactive}
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => openEdit(plan)}
                        aria-label={`${pl.edit} ${plan.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300"
                      >
                        <FaPencilAlt size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredPlans.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-gray-500">
                    {pl.empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <form
              onSubmit={handleSubmit}
              className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            >
              <h2 className="mb-4 text-lg font-semibold">{pl.edit}</h2>
              <div role="tablist" aria-label={pl.data} className="mb-4 flex border-b border-gray-200">
                {[
                  ["details", t.backend.roles.details],
                  ["permissions", t.sidebar.permissions],
                  ["conditions", pl.conditions],
                ].map(([tab, label]) => (
                  <button
                    key={tab}
                    id={`plan-tab-${tab}`}
                    type="button"
                    role="tab"
                    aria-selected={modalTab === tab}
                    aria-controls={`plan-panel-${tab}`}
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
                id="plan-panel-details"
                role="tabpanel"
                aria-labelledby="plan-tab-details"
                hidden={modalTab !== "details"}
                className="grid gap-4 sm:grid-cols-2"
              >
                <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
                  {t.geral.crud.name}
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    maxLength={50}
                    required={modalTab === "details"}
                    className="h-10 rounded-lg border border-gray-300 px-3 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
                  {t.geral.crud.description}
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    rows={3}
                    className="rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  {pl.price}
                  <input
                    name="price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={handleChange}
                    className="h-10 rounded-lg border border-gray-300 px-3 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  {pl.currency}
                  <input
                    name="currency"
                    value={form.currency}
                    onChange={handleChange}
                    maxLength={3}
                    required={modalTab === "details"}
                    className="h-10 rounded-lg border border-gray-300 px-3 font-normal uppercase"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  {t.geral.crud.order}
                  <input
                    name="display_order"
                    type="number"
                    min="0"
                    step="1"
                    value={form.display_order}
                    onChange={handleChange}
                    required={modalTab === "details"}
                    className="h-10 rounded-lg border border-gray-300 px-3 font-normal"
                  />
                </label>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    name="is_active"
                    type="checkbox"
                    checked={form.is_active}
                    onChange={handleChange}
                    className="h-4 w-4"
                  />
                  {pl.activePlan}
                </label>
              </section>

              <section
                id="plan-panel-permissions"
                role="tabpanel"
                aria-labelledby="plan-tab-permissions"
                hidden={modalTab !== "permissions"}
              >
                {Object.entries(permissionGroups).length === 0 ? (
                  <p className="text-sm text-gray-500">{t.backend.roles.noPermissions}</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {Object.entries(permissionGroups).map(([module, group]) => (
                      <details key={module} className="rounded-lg border border-gray-200">
                        <summary className="cursor-pointer p-3 font-medium">
                          {module}
                        </summary>
                        <div className="overflow-x-auto border-t border-gray-100">
                          <table className="w-full min-w-[36rem] text-sm">
                            <thead className="bg-gray-50 text-left text-xs text-gray-600">
                              <tr>
                                <th className="px-3 py-2">{t.backend.roles.permission}</th>
                                {permissionActions.map(([, label]) => (
                                  <th key={label} className="px-3 py-2 text-center">
                                    {t.backend.roles.actions[label]}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {group.map((permission) => (
                                <tr key={permission.Id}>
                                  <th className="px-3 py-3 text-left">
                                    <span className="block">{permission.name}</span>
                                    <span className="text-xs font-normal text-gray-500">
                                      {permission.permission_key}
                                    </span>
                                  </th>
                                  {permissionActions.map(([action, label]) => (
                                    <td key={action} className="px-3 py-3 text-center">
                                      <input
                                        type="checkbox"
                                        aria-label={`${t.backend.roles.actions[label]}: ${permission.name}`}
                                        checked={isPermissionEnabled(permission.Id, action)}
                                        onChange={() =>
                                          togglePermission(permission.Id, action)
                                        }
                                        className="h-4 w-4"
                                      />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    ))}
                  </div>
                )}
              </section>

              <section
                id="plan-panel-conditions"
                role="tabpanel"
                aria-labelledby="plan-tab-conditions"
                hidden={modalTab !== "conditions"}
                className="grid gap-4 sm:grid-cols-2"
              >
                {conditionFields.map(([key, label]) => (
                  <div key={key} className="rounded-lg border border-gray-200 p-4">
                    <p className="mb-3 font-medium text-gray-800">{t.sidebar[label]}</p>
                    <label className="mb-3 flex items-center gap-2 text-sm text-gray-700">
                      <input
                        name={`${key}_unlimited`}
                        type="checkbox"
                        checked={form.conditions[`${key}_unlimited`]}
                        onChange={handleConditionChange}
                        className="h-4 w-4"
                      />
                      {pl.unlimited}
                    </label>
                    <label className="flex flex-col gap-1 text-sm text-gray-700">
                      {pl.activeLimit}
                      <input
                        name={`${key}_limit`}
                        type="number"
                        min="0"
                        step="1"
                        value={form.conditions[`${key}_limit`]}
                        onChange={handleConditionChange}
                        disabled={form.conditions[`${key}_unlimited`]}
                        required={
                          modalTab === "conditions" &&
                          !form.conditions[`${key}_unlimited`]
                        }
                        className="h-10 rounded-lg border border-gray-300 px-3 disabled:cursor-not-allowed disabled:bg-gray-100"
                      />
                    </label>
                  </div>
                ))}
              </section>

              {error && (
                <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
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
                  {saving ? t.geral.buttons.saving : t.geral.crud.save}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
