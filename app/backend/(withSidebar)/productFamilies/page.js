"use client";

import { useEffect, useState } from "react";
import Topbar from "@/components/layout/Topbar";
import { useTranslations } from "@/app/hooks/useTranslations";

export default function ItemFamiliesPage() {
  const t = useTranslations();
  const p = t.backend.productFamilies;
  const [families, setFamilies] = useState([]);
  const [groups, setGroups] = useState([]);

  const [search, setSearch] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [itemGroupId, setItemGroupId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [editingId, setEditingId] = useState(null);

  async function fetchFamilies() {
    const res = await fetch("/api/productFamilies");
    const data = await res.json();
    setFamilies(data);
  }

  async function fetchGroups() {
    const res = await fetch("/api/productGroups");
    const data = await res.json();
    setGroups(data);
  }

  useEffect(() => {
    fetchFamilies();
    fetchGroups();
  }, []);

  function openCreate() {
    setEditingId(null);
    setName("");
    setItemGroupId("");
    setShowModal(true);
  }

  function openEdit(family) {
    setEditingId(family.item_family_id);
    setName(family.item_family_name || "");
    setItemGroupId(
      family.item_group_id ? String(family.item_group_id) : ""
    );
    setShowModal(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name) return;
    setIsSaving(true);

    const payload = {
      item_family_name: name,
      item_group_id: itemGroupId ? Number(itemGroupId) : null,
    };

    try {
      if (!editingId) {
        await fetch("/api/productFamilies", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        await fetch(`/api/productFamilies/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      setShowModal(false);
      setName("");
      setItemGroupId("");
      setEditingId(null);
      fetchFamilies();
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteFamily(id) {
    try {
      setDeletingId(id);

      const response = await fetch(`/api/productFamilies/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Delete failed");

      await fetchFamilies();
    } catch (err) {
      console.error(err);
      alert(p.deleteError);
    } finally {
      setDeletingId(null);
    }
  }

  const filtered = families.filter((f) =>
    (f.item_family_name || "")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="-mx-6 -mt-6">
        <Topbar title={t.sidebar.productFamilies} />
      </div>

      {/* HEADER */}
      <div className="flex items-center justify-between my-6">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={p.search}
          className="h-11 w-72 border border-gray-300 rounded-lg px-3 focus:border-red-500 outline-none"
        />

        <button
          onClick={openCreate}
          disabled={showModal || isSaving}
          className={`h-11 px-5 rounded-lg ${showModal || isSaving ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 hover:bg-red-600 text-white"}`}
        >
          {`+ ${p.create}`}
        </button>
      </div>

      {/* TABLE */}
      <div className="w-full bg-white border border-gray-200 rounded-2xl shadow-md overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>
              <th className="p-4">ID</th>
              <th className="p-4">{t.geral.crud.name}</th>
              <th className="p-4">{t.backend.preparation.group}</th>
              <th className="p-4 text-right">{t.geral.crud.actions}</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map((family) => {
              const group = groups.find(
                (g) => g.item_group_id === family.item_group_id
              );

              return (
                <tr
                  key={family.item_family_id}
                  className="border-t border-gray-100"
                >
                  <td className="p-4 text-gray-500">
                    {family.item_family_id}
                  </td>

                  <td className="p-4 font-medium text-gray-800">
                    {family.item_family_name}
                  </td>

                  <td className="p-4 text-gray-600">
                    {group?.item_group_name || "-"}
                  </td>

                  <td className="p-4 text-right flex justify-end gap-2">
                    <button
                      onClick={() => openEdit(family)}
                      className="px-3 py-1 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm"
                    >
                      {t.geral.crud.edit}
                    </button>

                    <button
                      onClick={() => deleteFamily(family.item_family_id)}
                      disabled={deletingId === family.item_family_id}
                      className={`px-3 py-1 rounded-lg text-sm ${deletingId === family.item_family_id ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 hover:bg-red-600 text-white"}`}
                    >
                      {deletingId === family.item_family_id ? t.geral.crud.deleting : t.geral.crud.delete}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-[380px]">
            <h2 className="text-lg font-semibold mb-4">
              {editingId ? p.edit : p.create}
            </h2>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {/* NAME */}
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={p.namePlaceholder}
                className="h-11 border border-gray-300 rounded-lg px-3 focus:border-red-500 outline-none"
              />

              {/* GROUP SELECT */}
              <select
                value={itemGroupId}
                onChange={(e) => setItemGroupId(e.target.value)}
                className="h-11 border border-gray-300 rounded-lg px-3 focus:border-red-500 outline-none bg-white"
              >
                <option value="">{t.backend.preparation.noGroup}</option>

                {groups.map((g) => (
                  <option
                    key={g.item_group_id}
                    value={g.item_group_id}
                  >
                    {g.item_group_name}
                  </option>
                ))}
              </select>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={isSaving}
                  className={`px-4 py-2 rounded-lg ${isSaving ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-gray-200 hover:bg-gray-300"}`}
                >
                  {t.geral.buttons.cancel}
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className={`px-4 py-2 rounded-lg ${isSaving ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 hover:bg-red-600 text-white"}`}
                >
                  {isSaving ? (editingId ? t.geral.buttons.saving : t.geral.crud.creating) : editingId ? t.geral.crud.save : t.geral.crud.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}