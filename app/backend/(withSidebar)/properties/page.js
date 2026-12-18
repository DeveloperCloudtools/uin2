"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import Topbar from "@/components/layout/Topbar";
import { hasAnyPermission } from "@/lib/backendAccess.mjs";
import { FaPencilAlt, FaTrashAlt} from "react-icons/fa";
import { useTranslations } from "@/app/hooks/useTranslations";
const emptyForm = {
  property_tag: "",
  property_name: "",
  mpe_hotel: "",
  hotel_name: "",
  hotel_phone: "",
  hotel_email: "",
  hotel_address: "",
  postal_code: "",
  hotel_website: "",
  RNET: "",
  NIF: "",
  company_name: "",
  company_phone: "",
  company_email: "",
  company_address: "",
  company_postal_code: "",
  company_website: "",
  company_NIF: "",
  plan_id: "",
  plan_expiration_date: "",
};

// Os rótulos são chaves de t.backend.properties.fields
const businessFields = [
  { name: "property_tag", label: "tag", required: true, maxLength: 100 },
  { name: "property_name", label: "name", required: true, maxLength: 100 },
  { name: "mpe_hotel", label: "mpeHotel", type: "number" },
  { name: "hotel_phone", label: "phone", maxLength: 20 },
  { name: "hotel_email", label: "email", maxLength: 255 },
  { name: "hotel_address", label: "address", maxLength: 255 },
  { name: "postal_code", label: "postalCode", maxLength: 255 },
  { name: "hotel_website", label: "website", maxLength: 255 },
  { name: "RNET", label: "rnet", maxLength: 50 },
  { name: "NIF", label: "nif", maxLength: 50 },
];

const companyFields = [
  { name: "company_name", label: "companyName", maxLength: 100 },
  { name: "company_phone", label: "phone", maxLength: 20 },
  { name: "company_email", label: "email", maxLength: 255 },
  { name: "company_address", label: "address", maxLength: 255 },
  { name: "company_postal_code", label: "postalCode", maxLength: 255 },
  { name: "company_website", label: "website", maxLength: 255 },
  { name: "company_RNET", label: "rnet", maxLength: 50 },
  { name: "company_NIF", label: "nif", maxLength: 50 },
];

const tableFields = [
  ["property_id", "id"],
  ["property_tag", "tag"],
  ["property_name", "name"],
  ["mpe_hotel", "mpeHotel"],
  ["hotel_phone", "phone"],
  ["hotel_email", "email"],
  ["hotel_address", "address"],
  ["postal_code", "postalCode"],
  ["RNET", "rnet"],
  ["NIF", "nif"],
];

async function getErrorMessage(response, fallback) {
  const result = await response.json().catch(() => null);
  return result?.error || fallback;
}

export default function PropertiesPage() {
  const t = useTranslations();
  const pr = t.backend.properties;
  const { data: session } = useSession();
  const [properties, setProperties] = useState([]);
  const [plans, setPlans] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalTab, setModalTab] = useState("business");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [propertyExtensions, setPropertyExtensions] = useState(null);
  const [extensionsLoading, setExtensionsLoading] = useState(false);
  const extensionsRequestRef = useRef(0);
  const isSuperAdmin = session?.user?.isSuperAdmin === true;

  const accessToken = {
    isAdministrator: session?.user?.isAdministrator === true,
    isSuperAdmin: session?.user?.isSuperAdmin === true,
    permissionKeys: session?.user?.permissionKeys || [],
    permissionGrants: session?.user?.permissionGrants || [],
  };
  const canEdit = hasAnyPermission(accessToken, [
    { permissionKey: "properties", action: "edit" },
  ]);
  const canDelete = hasAnyPermission(accessToken, [
    { permissionKey: "properties", action: "delete" },
  ]);

  async function loadProperties() {
    const response = await fetch("/api/properties");
    if (!response.ok) {
      throw new Error(
        await getErrorMessage(response, pr.loadError)
      );
    }
    setProperties(await response.json());
  }

  async function loadPlans() {
    const response = await fetch("/api/plans");
    if (!response.ok) {
      throw new Error(
        await getErrorMessage(response, t.backend.plans.loadError)
      );
    }
    setPlans(await response.json());
  }

  useEffect(() => {
    Promise.all([loadProperties(), loadPlans()])
      .catch((loadError) => {
        console.error(loadError);
        setError(loadError.message);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredProperties = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return properties;

    return properties.filter((property) =>
      tableFields.some(([field]) =>
        String(property[field] ?? "")
          .toLowerCase()
          .includes(query)
      )
    );
  }, [properties, search]);

  function openEdit(property) {
    setEditingId(property.property_id);
    setModalTab("business");
    setForm(
      Object.fromEntries(
        Object.keys(emptyForm).map((field) => {
          const value =
            field === "plan_expiration_date" && property[field]
              ? new Date(property[field]).toISOString().slice(0, 10)
              : property[field];
          return [field, value == null ? "" : String(value)];
        })
      )
    );
    setError("");
    setShowModal(true);
    loadPropertyExtensions(property.property_id);
  }

  async function loadPropertyExtensions(propertyId) {
    const requestId = ++extensionsRequestRef.current;
    setPropertyExtensions(null);
    setExtensionsLoading(true);
    try {
      const response = await fetch(`/api/properties/${propertyId}/extensions`);
      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, pr.extensionsLoadError)
        );
      }
      const data = await response.json();
      if (requestId === extensionsRequestRef.current) {
        setPropertyExtensions(data);
      }
    } catch (loadError) {
      console.error(loadError);
      if (requestId === extensionsRequestRef.current) {
        setError(loadError.message);
      }
    } finally {
      if (requestId === extensionsRequestRef.current) {
        setExtensionsLoading(false);
      }
    }
  }

  function toggleExtension(extensionId) {
    setPropertyExtensions((current) =>
      current.map((extension) =>
        extension.extension_id === extensionId
          ? {
              ...extension,
              checked: !extension.checked,
              quantity:
                !extension.checked && extension.requires_quantity
                  ? extension.quantity || 1
                  : extension.quantity,
            }
          : extension
      )
    );
  }

  function changeExtensionQuantity(extensionId, value) {
    setPropertyExtensions((current) =>
      current.map((extension) =>
        extension.extension_id === extensionId
          ? { ...extension, quantity: value === "" ? "" : Number(value) }
          : extension
      )
    );
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function copyBusinessAddress() {
    setForm((current) => ({
      ...current,
      company_address: current.hotel_address,
      company_postal_code: current.postal_code,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!editingId) return;
    if (!form.property_tag.trim() || !form.property_name.trim()) {
      setModalTab("business");
      setError(pr.required);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const propertyData = { ...form };
      if (!isSuperAdmin) {
        delete propertyData.plan_id;
        delete propertyData.plan_expiration_date;
      }

      const response = await fetch(`/api/properties/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(propertyData),
      });
      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, pr.saveError)
        );
      }

      const updatedProperty = await response.json();

      if (isSuperAdmin && Array.isArray(propertyExtensions)) {
        const extensionsResponse = await fetch(
          `/api/properties/${editingId}/extensions`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              extensions: propertyExtensions
                .filter((extension) => extension.checked)
                .map((extension) => ({
                  extension_id: extension.extension_id,
                  quantity: extension.requires_quantity
                    ? extension.quantity
                    : null,
                })),
            }),
          }
        );
        if (!extensionsResponse.ok) {
          throw new Error(
            await getErrorMessage(extensionsResponse, pr.extensionsSaveError)
          );
        }
      }

      setProperties((current) =>
        current.map((property) =>
          property.property_id === updatedProperty.property_id
            ? updatedProperty
            : property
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

  async function removeProperty(property) {
    if (
      !window.confirm(
        pr.confirmDelete
          .replace("{name}", property.property_name)
          .replace("{tag}", property.property_tag)
      )
    ) {
      return;
    }

    setDeletingId(property.property_id);
    setError("");
    try {
      const response = await fetch(`/api/properties/${property.property_id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, pr.deleteError)
        );
      }

      setProperties((current) =>
        current.filter((item) => item.property_id !== property.property_id)
      );
    } catch (deleteError) {
      console.error(deleteError);
      setError(deleteError.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="-mx-6 -mt-6">
        <Topbar title={t.sidebar.properties} />
      </div>

      <div className="my-6 flex items-center justify-between gap-4">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={pr.search}
          className="h-11 w-80 max-w-full rounded-lg border border-gray-300 px-3 outline-none focus:border-red-500"
        />
      </div>

      {error && !showModal && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-md">
        <table className="w-full min-w-[1500px] text-sm">
          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>
              {tableFields.map(([, label]) => (
                <th key={label} className="p-4">{pr.fields[label]}</th>
              ))}
              {(canEdit || canDelete) && <th className="p-4 text-right">{t.geral.crud.actions}</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={tableFields.length + (canEdit || canDelete ? 1 : 0)}
                  className="p-6 text-center text-gray-500"
                >
                  {pr.loading}
                </td>
              </tr>
            ) : filteredProperties.length === 0 ? (
              <tr>
                <td
                  colSpan={tableFields.length + (canEdit || canDelete ? 1 : 0)}
                  className="p-6 text-center text-gray-500"
                >
                  {search ? pr.notFound : pr.empty}
                </td>
              </tr>
            ) : (
              filteredProperties.map((property) => (
                <tr key={property.property_id} className="border-t border-gray-100">
                  {tableFields.map(([field]) => (
                    <td key={field} className="max-w-72 p-4 text-gray-700">
                      <span className="block truncate" title={String(property[field] ?? "")}>
                        {property[field] ?? "—"}
                      </span>
                    </td>
                  ))}
                  {(canEdit || canDelete) && (
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEdit(property)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <FaPencilAlt size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => removeProperty(property)}
                            disabled={deletingId === property.property_id}
                            className="rounded-lg bg-red-500 px-3 py-1 text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-gray-300"
                          >
                            <FaTrashAlt size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="mb-4 text-lg font-semibold">{pr.edit}</h2>
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
              <p className="text-sm text-gray-500 sm:col-span-2">
                ID: {editingId}
              </p>
              <div role="tablist" aria-label={pr.data} className="flex border-b border-gray-200 sm:col-span-2">
                {[
                  ["business", pr.business],
                  ["company", pr.company],
                  ["plan", pr.plan],
                  ["extensions", pr.extensions],
                ].map(([tab, label]) => (
                  <button
                    key={tab}
                    id={`property-tab-${tab}`}
                    type="button"
                    role="tab"
                    aria-selected={modalTab === tab}
                    aria-controls={`property-panel-${tab}`}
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
                id="property-panel-business"
                role="tabpanel"
                aria-labelledby="property-tab-business"
                hidden={modalTab !== "business"}
                className="grid gap-4 sm:col-span-2 sm:grid-cols-2"
              >
                {businessFields.map((field) => (
                  <label
                    key={field.name}
                    className={`flex flex-col gap-1 text-sm font-medium text-gray-700 ${
                      field.name === "hotel_address" ? "sm:col-span-2" : ""
                    }`}
                  >
                    {pr.fields[field.label]}
                    <input
                      type={field.type || "text"}
                      name={field.name}
                      value={form[field.name]}
                      onChange={handleChange}
                      maxLength={field.maxLength}
                      required={field.required && modalTab === "business"}
                      className="h-10 rounded-lg border border-gray-300 px-3 font-normal outline-none focus:border-red-500"
                    />
                  </label>
                ))}
              </section>

              <section
                id="property-panel-company"
                role="tabpanel"
                aria-labelledby="property-tab-company"
                hidden={modalTab !== "company"}
                className="sm:col-span-2"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-gray-800">{pr.companyData}</h3>
                  <button
                    type="button"
                    onClick={copyBusinessAddress}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    {pr.copyAddress}
                  </button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {companyFields.map((field) => (
                    <label
                      key={field.name}
                      className={`flex flex-col gap-1 text-sm font-medium text-gray-700 ${
                        field.name === "company_address" ? "sm:col-span-2" : ""
                      }`}
                    >
                      {pr.fields[field.label]}
                      <input
                        type={field.type || "text"}
                        name={field.name}
                        value={form[field.name]}
                        onChange={handleChange}
                        maxLength={field.maxLength}
                        className="h-10 rounded-lg border border-gray-300 px-3 font-normal outline-none focus:border-red-500"
                      />
                    </label>
                  ))}
                </div>
              </section>

              <section
                id="property-panel-plan"
                role="tabpanel"
                aria-labelledby="property-tab-plan"
                hidden={modalTab !== "plan"}
                className="grid gap-4 sm:col-span-2 sm:grid-cols-2"
              >
                <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                  {pr.plan}
                  <select
                    name="plan_id"
                    value={form.plan_id}
                    disabled={!isSuperAdmin}
                    onChange={(event) => {
                      const planId = event.target.value;
                      setForm((current) => ({
                        ...current,
                        plan_id: planId,
                        ...(planId ? {} : { plan_expiration_date: "" }),
                      }));
                    }}
                    className="h-10 rounded-lg border border-gray-300 bg-white px-3 font-normal outline-none focus:border-red-500 disabled:cursor-not-allowed disabled:bg-gray-100"
                  >
                    <option value="">{pr.noPlan}</option>
                    {plans.map((plan) => (
                      <option key={plan.plan_id} value={plan.plan_id}>
                        {plan.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                  {pr.validUntil}
                  <input
                    type="date"
                    name="plan_expiration_date"
                    value={form.plan_expiration_date}
                    disabled={!isSuperAdmin || !form.plan_id}
                    onChange={handleChange}
                    className="h-10 rounded-lg border border-gray-300 px-3 font-normal outline-none focus:border-red-500 disabled:cursor-not-allowed disabled:bg-gray-100"
                  />
                </label>

                <p className="text-xs text-gray-500 sm:col-span-2">
                  {isSuperAdmin
                    ? ""
                    : pr.noPlanPermission}
                </p>
              </section>

              <section
                id="property-panel-extensions"
                role="tabpanel"
                aria-labelledby="property-tab-extensions"
                hidden={modalTab !== "extensions"}
                className="sm:col-span-2"
              >
                {extensionsLoading ? (
                  <p className="text-sm text-gray-500">{t.geral.loading}</p>
                ) : !propertyExtensions ? null : propertyExtensions.length === 0 ? (
                  <p className="text-sm text-gray-500">{pr.noExtensions}</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {propertyExtensions.map((extension) => (
                      <div
                        key={extension.extension_id}
                        className={`flex flex-col gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm ${
                          isSuperAdmin ? "" : "bg-gray-50"
                        }`}
                      >
                        <label
                          className={`flex items-center gap-2 ${
                            isSuperAdmin ? "cursor-pointer" : "cursor-not-allowed"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={extension.checked}
                            disabled={!isSuperAdmin}
                            onChange={() => toggleExtension(extension.extension_id)}
                            className="h-4 w-4"
                          />
                          <span className={extension.is_active ? "" : "text-gray-400 line-through"}>
                            {extension.name}
                          </span>
                        </label>
                        {extension.checked && extension.requires_quantity && (
                          <label className="flex items-center justify-between gap-2 text-xs text-gray-600">
                            {pr.extensionQuantity}
                            <input
                              type="number"
                              min={1}
                              max={99}
                              step={1}
                              value={extension.quantity ?? ""}
                              disabled={!isSuperAdmin}
                              onChange={(event) =>
                                changeExtensionQuantity(
                                  extension.extension_id,
                                  event.target.value
                                )
                              }
                              className="h-8 w-20 rounded-lg border border-gray-300 px-2 text-sm"
                            />
                          </label>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {!isSuperAdmin && (
                  <p className="mt-3 text-xs text-gray-500">
                    {pr.noExtensionsPermission}
                  </p>
                )}
              </section>

              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                  className="rounded-lg bg-gray-200 px-4 py-2 hover:bg-gray-300 disabled:opacity-50"
                >
                  {t.geral.buttons.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-red-500 px-4 py-2 text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-red-300"
                >
                  {saving ? t.geral.buttons.saving : t.geral.crud.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
