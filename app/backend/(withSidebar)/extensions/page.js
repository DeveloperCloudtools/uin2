"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import Topbar from "@/components/layout/Topbar";
import { FaPencilAlt, FaPlus } from "react-icons/fa";
import { useTranslations } from "@/app/hooks/useTranslations";

const emptyForm = { name: "", is_active: true };

async function getErrorMessage(response, fallback) {
  const result = await response.json().catch(() => null);
  return result?.error || fallback;
}

export default function ExtensionsPage() {
  const t = useTranslations();
  const ex = t.backend.extensions;
  const { data: session, status } = useSession();
  const isSuperAdmin = session?.user?.isSuperAdmin === true;
  const [extensions, setExtensions] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }

    fetch("/api/extensions")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await getErrorMessage(response, ex.loadError));
        }
        setExtensions(await response.json());
      })
      .catch((loadError) => {
        console.error(loadError);
        setError(loadError.message);
      })
      .finally(() => setLoading(false));
  }, [status, isSuperAdmin, ex.loadError]);

  const filteredExtensions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return extensions;
    return extensions.filter((extension) =>
      extension.name.toLowerCase().includes(query)
    );
  }, [extensions, search]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowModal(true);
  }

  function openEdit(extension) {
    setEditingId(extension.extension_id);
    setForm({ name: extension.name, is_active: extension.is_active });
    setError("");
    setShowModal(true);
  }

  function handleChange(event) {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError(ex.nameRequired);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await fetch(
        editingId ? `/api/extensions/${editingId}` : "/api/extensions",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, ex.saveError));
      }

      const saved = await response.json();
      setExtensions((current) =>
        (editingId
          ? current.map((extension) =>
              extension.extension_id === saved.extension_id ? saved : extension
            )
          : [...current, saved]
        ).sort((a, b) => a.name.localeCompare(b.name))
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
        <Topbar title={t.sidebar.extensions} />
        <div className="p-6">{t.geral.loading}</div>
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <div className="-mx-6 -mt-6">
        <Topbar title={t.sidebar.extensions} />
        <div className="p-6">
          <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {ex.superAdminOnly}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="-mx-6 -mt-6">
      <Topbar title={t.sidebar.extensions} />
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={ex.search}
            className="h-10 w-full max-w-sm rounded-lg border border-gray-300 px-3"
          />
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-red-500 px-4 text-sm font-medium text-white hover:bg-red-600"
          >
            <FaPlus size={12} />
            {ex.add}
          </button>
        </div>

        {error && !showModal && (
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
                <th className="p-4">{t.geral.crud.status}</th>
                <th className="p-4 text-right">{t.geral.crud.actions}</th>
              </tr>
            </thead>
            <tbody>
              {filteredExtensions.map((extension) => (
                <tr key={extension.extension_id} className="border-t border-gray-100">
                  <td className="p-4">{extension.extension_id}</td>
                  <td className="p-4 font-medium">{extension.name}</td>
                  <td className="p-4">
                    {extension.is_active ? t.geral.crud.active : t.geral.crud.inactive}
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => openEdit(extension)}
                        aria-label={`${ex.edit} ${extension.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300"
                      >
                        <FaPencilAlt size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredExtensions.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-gray-500">
                    {ex.empty}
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
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            >
              <h2 className="mb-4 text-lg font-semibold">
                {editingId ? ex.edit : ex.add}
              </h2>
              <div className="flex flex-col gap-4">
                <label className="flex flex-col gap-1 text-sm font-medium">
                  {t.geral.crud.name}
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    maxLength={100}
                    required
                    autoFocus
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
                  {ex.active}
                </label>
              </div>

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
