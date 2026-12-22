"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useSession } from "next-auth/react";
import Topbar from "@/components/layout/Topbar";
import { hasAnyPermission } from "@/lib/backendAccess.mjs";
import { FaKey, FaPencilAlt, FaPlus, FaTrashAlt } from "react-icons/fa";
import { LuImage, LuRefreshCw, LuUpload, LuX } from "react-icons/lu";

const IMAGE_MAX_BYTES = 850 * 1024;
import { useTranslations } from "@/app/hooks/useTranslations";

// Catálogos (iguais a lib/kiosks.mjs; não importado para não levar node:crypto para o cliente)
const PMS_TYPES = ["none", "mpe"];
const LOCK_TYPES = ["none", "salto", "assa_abloy", "dormakaba"];
const PERIPHERAL_TYPES = [
  "card_dispenser",
  "card_encoder",
  "printer",
  "document_scanner",
  "payment_terminal",
  "camera",
];
const OPERATING_SYSTEMS = ["windows", "linux", "android", "ios"];
const OPERATION_MODES = ["localhost", "online"];
const KIOSK_FEATURES = [
  "checkin",
  "checkin_without_reservation",
  "checkout",
  "key_card",
];

const emptyForm = {
  property_id: "",
  name: "",
  ip_address: "",
  pms_type: "none",
  lock_type: "none",
  operating_system: "windows",
  operation_mode: "localhost",
  is_active: true,
  pin: "",
  peripherals: {},
  features: [],
};

async function getErrorMessage(response, fallback) {
  const result = await response.json().catch(() => null);
  return result?.error || fallback;
}

function format(text, values) {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    text ?? ""
  );
}

export default function KiosksPage() {
  const t = useTranslations();
  const k = t.backend.kiosks;
  const { data: session } = useSession();
  const [kiosks, setKiosks] = useState([]);
  const [properties, setProperties] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalTab, setModalTab] = useState("general");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [apiKeyInfo, setApiKeyInfo] = useState(null);
  const [copied, setCopied] = useState(false);
  // Imagem da página inicial do kiosk: ficheiro novo (enviado ao guardar) ou URL existente.
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [existingImage, setExistingImage] = useState(null);
  const [showImageLibrary, setShowImageLibrary] = useState(false);
  const [imageLibrary, setImageLibrary] = useState([]);
  const [imageLibrarySearch, setImageLibrarySearch] = useState("");
  const [isLoadingImageLibrary, setIsLoadingImageLibrary] = useState(false);
  const [imageLibraryError, setImageLibraryError] = useState("");
  const ip = t.backend.imagePicker;

  const accessToken = {
    isSuperAdmin: session?.user?.isSuperAdmin === true,
    permissionKeys: session?.user?.permissionKeys || [],
    permissionGrants: session?.user?.permissionGrants || [],
  };
  const can = (action) =>
    hasAnyPermission(accessToken, [{ permissionKey: "kiosks", action }]);
  const canInsert = can("insert");
  const canEdit = can("edit");
  const canDelete = can("delete");

  async function loadKiosks() {
    const response = await fetch("/api/kiosks");
    if (!response.ok) {
      throw new Error(await getErrorMessage(response, k.loadError));
    }
    const data = await response.json();
    setKiosks(data.kiosks);
    setProperties(data.properties);
  }

  useEffect(() => {
    loadKiosks()
      .catch((loadError) => {
        console.error(loadError);
        setError(loadError.message);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const propertyById = useMemo(
    () => new Map(properties.map((property) => [property.property_id, property])),
    [properties]
  );

  const filteredKiosks = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return kiosks;
    return kiosks.filter((kiosk) =>
      [kiosk.kiosk_tag, kiosk.name, kiosk.ip_address]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [kiosks, search]);

  const canCreateMore = properties.some(
    (property) => property.active_count < property.quantity
  );

  const filteredLibraryImages = imageLibrary.filter((image) =>
    (image.key.split("/").pop() || image.key)
      .toLowerCase()
      .includes(imageLibrarySearch.trim().toLowerCase())
  );

  function releaseImagePreview() {
    if (imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
  }

  function setImageSelection(url) {
    releaseImagePreview();
    setImageFile(null);
    setImagePreview(url);
    setExistingImage(url);
    setShowImageLibrary(false);
    setImageLibrarySearch("");
  }

  function selectUploadedImage(file) {
    if (!file) return;
    if (file.size > IMAGE_MAX_BYTES) {
      setError(ip.tooLarge);
      return;
    }
    releaseImagePreview();
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setExistingImage(null);
  }

  async function openImageLibrary() {
    setShowImageLibrary(true);
    setIsLoadingImageLibrary(true);
    setImageLibraryError("");
    try {
      const response = await fetch("/api/images");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || ip.loadError);
      setImageLibrary(data);
    } catch (libraryError) {
      console.error(libraryError);
      setImageLibraryError(libraryError.message || ip.loadError);
    } finally {
      setIsLoadingImageLibrary(false);
    }
  }

  async function uploadImage(file) {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch("/api/upload", { method: "POST", body: formData });
    if (!response.ok) {
      throw new Error(await getErrorMessage(response, ip.uploadError));
    }
    const data = await response.json();
    return data.url;
  }

  function closeModal() {
    setShowModal(false);
    setImageSelection(null);
  }

  function openCreate() {
    const firstAvailable =
      properties.find((property) => property.active_count < property.quantity) ??
      properties[0];
    setEditingId(null);
    setForm({ ...emptyForm, property_id: firstAvailable?.property_id ?? "" });
    setImageSelection(null);
    setModalTab("general");
    setError("");
    setShowModal(true);
  }

  function openEdit(kiosk) {
    setEditingId(kiosk.kiosk_id);
    setForm({
      property_id: kiosk.property_id,
      name: kiosk.name,
      ip_address: kiosk.ip_address ?? "",
      pms_type: kiosk.pms_type,
      lock_type: kiosk.lock_type,
      operating_system: kiosk.operating_system,
      operation_mode: kiosk.operation_mode,
      is_active: kiosk.is_active,
      pin: "",
      peripherals: Object.fromEntries(
        kiosk.peripherals.map((row) => [row.peripheral_type, row.quantity])
      ),
      features: kiosk.features,
    });
    setImageSelection(kiosk.image_url || null);
    setModalTab("general");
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

  function togglePeripheral(type) {
    setForm((current) => {
      const peripherals = { ...current.peripherals };
      if (type in peripherals) delete peripherals[type];
      else peripherals[type] = 1;
      return { ...current, peripherals };
    });
  }

  function changePeripheralQuantity(type, value) {
    setForm((current) => ({
      ...current,
      peripherals: {
        ...current.peripherals,
        [type]: value === "" ? "" : Number(value),
      },
    }));
  }

  function toggleFeature(feature) {
    setForm((current) => ({
      ...current,
      features: current.features.includes(feature)
        ? current.features.filter((item) => item !== feature)
        : [...current.features, feature],
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");

    let imageUrl = existingImage;
    if (imageFile instanceof File) {
      try {
        imageUrl = await uploadImage(imageFile);
      } catch (uploadError) {
        console.error(uploadError);
        setError(uploadError.message);
        setSaving(false);
        return;
      }
    }

    const payload = {
      property_id: Number(form.property_id),
      image_url: imageUrl || null,
      name: form.name,
      ip_address: form.ip_address,
      pms_type: form.pms_type,
      lock_type: form.lock_type,
      operating_system: form.operating_system,
      operation_mode: form.operation_mode,
      is_active: form.is_active,
      pin: form.pin,
      peripherals: Object.entries(form.peripherals).map(
        ([peripheral_type, quantity]) => ({ peripheral_type, quantity })
      ),
      features: form.features,
    };

    try {
      const response = await fetch(
        editingId ? `/api/kiosks/${editingId}` : "/api/kiosks",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, k.saveError));
      }
      const result = await response.json();
      await loadKiosks();
      closeModal();
      if (!editingId && result.api_key) {
        setCopied(false);
        setApiKeyInfo({ tag: result.kiosk.kiosk_tag, apiKey: result.api_key });
      }
    } catch (saveError) {
      console.error(saveError);
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(kiosk) {
    if (!window.confirm(format(k.deleteConfirm, { name: kiosk.name }))) return;
    setError("");
    try {
      const response = await fetch(`/api/kiosks/${kiosk.kiosk_id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, k.deleteError));
      }
      await loadKiosks();
    } catch (deleteError) {
      console.error(deleteError);
      setError(deleteError.message);
    }
  }

  async function handleRegenerateKey(kiosk) {
    if (!window.confirm(k.apiKeyRegenerateConfirm)) return;
    setError("");
    try {
      const response = await fetch(`/api/kiosks/${kiosk.kiosk_id}/api-key`, {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, k.saveError));
      }
      const result = await response.json();
      setCopied(false);
      setApiKeyInfo({ tag: kiosk.kiosk_tag, apiKey: result.api_key });
    } catch (keyError) {
      console.error(keyError);
      setError(keyError.message);
    }
  }

  async function copyApiKey() {
    try {
      await navigator.clipboard.writeText(apiKeyInfo.apiKey);
      setCopied(true);
    } catch (copyError) {
      console.error(copyError);
    }
  }

  const selectField = (name, label, options, optionLabels) => (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <select
        name={name}
        value={form[name]}
        onChange={handleChange}
        className="h-10 rounded-lg border border-gray-300 px-3 font-normal"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {optionLabels?.[option] ?? option}
          </option>
        ))}
      </select>
    </label>
  );

  if (loading) {
    return (
      <div className="-mx-6 -mt-6">
        <Topbar title={t.sidebar.kiosks} />
        <div className="p-6">{t.geral.loading}</div>
      </div>
    );
  }

  return (
    <div className="-mx-6 -mt-6">
      <Topbar title={t.sidebar.kiosks} />
      <div className="p-6">
        {properties.length === 0 && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            {k.noExtension}
          </p>
        )}

        {properties.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {properties.map((property) => (
              <span
                key={property.property_id}
                className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700"
              >
                {properties.length > 1 && `${property.property_name}: `}
                {format(k.usage, {
                  used: property.active_count,
                  total: property.quantity,
                })}
              </span>
            ))}
          </div>
        )}

        <div className="mb-4 flex items-center justify-between gap-3">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={k.search}
            className="h-10 w-full max-w-sm rounded-lg border border-gray-300 px-3"
          />
          {canInsert && (
            <button
              type="button"
              onClick={openCreate}
              disabled={!canCreateMore}
              title={canCreateMore ? undefined : k.limitReached}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-red-500 px-4 text-sm font-medium text-white hover:bg-red-600 disabled:bg-red-300"
            >
              <FaPlus size={12} />
              {k.add}
            </button>
          )}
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
                <th className="p-4">{k.tag}</th>
                <th className="p-4">{k.name}</th>
                <th className="p-4">{k.ip}</th>
                <th className="p-4">{k.mode}</th>
                <th className="p-4">{k.os}</th>
                <th className="p-4">{k.status}</th>
                <th className="p-4 text-right">{t.geral.crud.actions}</th>
              </tr>
            </thead>
            <tbody>
              {filteredKiosks.map((kiosk) => (
                <tr key={kiosk.kiosk_id} className="border-t border-gray-100">
                  <td className="p-4 font-mono text-xs">{kiosk.kiosk_tag}</td>
                  <td className="p-4 font-medium">
                    {kiosk.name}
                    {properties.length > 1 && (
                      <span className="block text-xs font-normal text-gray-500">
                        {propertyById.get(kiosk.property_id)?.property_name}
                      </span>
                    )}
                  </td>
                  <td className="p-4">{kiosk.ip_address || "—"}</td>
                  <td className="p-4">{k.options.mode[kiosk.operation_mode]}</td>
                  <td className="p-4">{k.options.os[kiosk.operating_system]}</td>
                  <td className="p-4">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                        kiosk.online
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                      title={`${k.lastSeen}: ${
                        kiosk.last_seen_at
                          ? new Date(kiosk.last_seen_at).toLocaleString()
                          : k.never
                      }`}
                    >
                      {kiosk.online ? k.online : k.offline}
                    </span>
                    {!kiosk.is_active && (
                      <span className="ml-2 text-xs text-gray-500">
                        {t.geral.crud.inactive}
                      </span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRegenerateKey(kiosk)}
                            aria-label={`${k.apiKeyRegenerate} ${kiosk.name}`}
                            title={k.apiKeyRegenerate}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300"
                          >
                            <FaKey size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(kiosk)}
                            aria-label={`${k.edit} ${kiosk.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300"
                          >
                            <FaPencilAlt size={14} />
                          </button>
                        </>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(kiosk)}
                          aria-label={`${t.geral.crud.delete} ${kiosk.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-red-100 text-red-600 hover:bg-red-200"
                        >
                          <FaTrashAlt size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredKiosks.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-gray-500">
                    {k.empty}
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
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            >
              <h2 className="mb-4 text-lg font-semibold">
                {editingId ? k.edit : k.add}
              </h2>

              <div role="tablist" className="mb-4 flex gap-2 border-b border-gray-200">
                {["general", "peripherals", "features"].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={modalTab === tab}
                    onClick={() => setModalTab(tab)}
                    className={`-mb-px border-b-2 px-3 py-2 text-sm ${
                      modalTab === tab
                        ? "border-red-500 font-medium text-red-600"
                        : "border-transparent text-gray-500"
                    }`}
                  >
                    {k.tabs[tab]}
                  </button>
                ))}
              </div>

              <section hidden={modalTab !== "general"} className="grid min-h-72 content-start gap-4 sm:grid-cols-2">
                {properties.length > 1 && !editingId && (
                  <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
                    {k.property}
                    <select
                      name="property_id"
                      value={form.property_id}
                      onChange={handleChange}
                      className="h-10 rounded-lg border border-gray-300 px-3 font-normal"
                    >
                      {properties.map((property) => (
                        <option key={property.property_id} value={property.property_id}>
                          {property.property_name} (
                          {format(k.usage, {
                            used: property.active_count,
                            total: property.quantity,
                          })}
                          )
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="flex flex-col gap-1 text-sm font-medium">
                  {k.name}
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    maxLength={100}
                    autoFocus
                    className="h-10 rounded-lg border border-gray-300 px-3 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  {k.ip}
                  <input
                    name="ip_address"
                    value={form.ip_address}
                    onChange={handleChange}
                    maxLength={45}
                    placeholder="192.168.1.50"
                    className="h-10 rounded-lg border border-gray-300 px-3 font-normal"
                  />
                </label>
                {selectField("pms_type", k.pms, PMS_TYPES, k.options.pms)}
                {selectField("lock_type", k.lock, LOCK_TYPES, k.options.lock)}
                {selectField("operating_system", k.os, OPERATING_SYSTEMS, k.options.os)}
                {selectField("operation_mode", k.mode, OPERATION_MODES, k.options.mode)}
                <label className="flex flex-col gap-1 text-sm font-medium">
                  {k.pin}
                  <input
                    name="pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    value={form.pin}
                    onChange={handleChange}
                    placeholder={editingId ? k.pinKeep : ""}
                    className="h-10 rounded-lg border border-gray-300 px-3 font-normal"
                  />
                </label>
                <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium">
                  <input
                    name="is_active"
                    type="checkbox"
                    checked={form.is_active}
                    onChange={handleChange}
                    className="h-4 w-4"
                  />
                  {k.active}
                </label>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <p className="text-sm font-medium">{k.image}</p>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition hover:bg-gray-50">
                      <LuUpload aria-hidden="true" className="h-4 w-4" />
                      {ip.upload}
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,image/*"
                        className="sr-only"
                        onChange={(event) => {
                          selectUploadedImage(event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={openImageLibrary}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition hover:bg-gray-50"
                    >
                      <LuImage aria-hidden="true" className="h-4 w-4" />
                      {ip.chooseFromLibrary}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500">
                    {ip.formats} {k.imageHint}
                  </p>

                  {imagePreview && (
                    <div className="relative overflow-hidden rounded-xl border bg-gray-50">
                      <Image
                        src={imagePreview}
                        alt={k.imagePreview}
                        width={800}
                        height={450}
                        unoptimized
                        className="h-40 w-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setImageSelection(null)}
                        aria-label={ip.removeSelected}
                        className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition hover:bg-red-700"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              </section>

              <section hidden={modalTab !== "peripherals"} className="grid min-h-72 content-start gap-2 sm:grid-cols-2">
                {PERIPHERAL_TYPES.map((type) => {
                  const selected = type in form.peripherals;
                  return (
                    <div
                      key={type}
                      className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm"
                    >
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => togglePeripheral(type)}
                          className="h-4 w-4"
                        />
                        {k.options.peripherals[type]}
                      </label>
                      {selected && (
                        <input
                          type="number"
                          min={1}
                          max={20}
                          step={1}
                          aria-label={`${k.peripheralQuantity} ${k.options.peripherals[type]}`}
                          value={form.peripherals[type]}
                          onChange={(event) =>
                            changePeripheralQuantity(type, event.target.value)
                          }
                          className="h-8 w-16 rounded-lg border border-gray-300 px-2"
                        />
                      )}
                    </div>
                  );
                })}
              </section>

              <section hidden={modalTab !== "features"} className="grid min-h-72 content-start gap-2 sm:grid-cols-2">
                {KIOSK_FEATURES.map((feature) => (
                  <label
                    key={feature}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={form.features.includes(feature)}
                      onChange={() => toggleFeature(feature)}
                      className="h-4 w-4"
                    />
                    {k.options.features[feature]}
                  </label>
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
                  onClick={closeModal}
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

        {showImageLibrary && showModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="kiosk-image-library-title"
              className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <header className="flex items-center justify-between gap-4 border-b border-gray-200 px-5 py-4">
                <div>
                  <h2 id="kiosk-image-library-title" className="text-lg font-semibold text-gray-900">
                    {ip.title}
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">{k.imagePickerHint}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={openImageLibrary}
                    disabled={isLoadingImageLibrary}
                    aria-label={ip.refresh}
                    className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100 disabled:opacity-50"
                  >
                    <LuRefreshCw
                      aria-hidden="true"
                      className={`h-5 w-5 ${isLoadingImageLibrary ? "animate-spin" : ""}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowImageLibrary(false)}
                    aria-label={ip.close}
                    className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100"
                  >
                    <LuX aria-hidden="true" className="h-5 w-5" />
                  </button>
                </div>
              </header>

              <div className="min-h-0 overflow-y-auto p-5">
                <input
                  type="search"
                  value={imageLibrarySearch}
                  onChange={(event) => setImageLibrarySearch(event.target.value)}
                  placeholder={ip.search}
                  className="mb-4 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-red-500"
                />

                {imageLibraryError ? (
                  <p role="alert" className="py-12 text-center text-sm text-red-600">
                    {imageLibraryError}
                  </p>
                ) : isLoadingImageLibrary ? (
                  <p className="py-12 text-center text-sm text-gray-500">
                    {t.backend.imageLibrary.loading}
                  </p>
                ) : imageLibrary.length === 0 ? (
                  <p className="py-12 text-center text-sm text-gray-500">{ip.empty}</p>
                ) : filteredLibraryImages.length === 0 ? (
                  <p className="py-12 text-center text-sm text-gray-500">{ip.noMatch}</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {filteredLibraryImages.map((image) => (
                      <button
                        key={image.key}
                        type="button"
                        onClick={() => setImageSelection(image.url)}
                        title={image.key}
                        className="overflow-hidden rounded-lg border border-gray-200 bg-white text-left transition hover:border-red-400 hover:ring-2 hover:ring-red-100 focus:outline-none focus:ring-2 focus:ring-red-400"
                      >
                        <Image
                          src={image.url}
                          alt={image.key.split("/").pop() || image.key}
                          width={320}
                          height={220}
                          unoptimized
                          className="h-36 w-full bg-gray-50 object-contain"
                        />
                        <span className="block truncate border-t border-gray-100 px-3 py-2 text-sm text-gray-700">
                          {image.key.split("/").pop() || image.key}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {apiKeyInfo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
              <h2 className="mb-2 text-lg font-semibold">{k.apiKeyTitle}</h2>
              <p className="mb-4 text-sm text-gray-600">{k.apiKeyInfo}</p>
              <dl className="mb-4 grid gap-2 text-sm">
                <dt className="font-medium">{k.tag}</dt>
                <dd className="rounded-lg bg-gray-50 p-2 font-mono">{apiKeyInfo.tag}</dd>
                <dt className="font-medium">{k.apiKey}</dt>
                <dd className="break-all rounded-lg bg-gray-50 p-2 font-mono">
                  {apiKeyInfo.apiKey}
                </dd>
              </dl>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={copyApiKey}
                  className="rounded-lg bg-gray-200 px-4 py-2"
                >
                  {copied ? k.copied : k.copy}
                </button>
                <button
                  type="button"
                  onClick={() => setApiKeyInfo(null)}
                  className="rounded-lg bg-red-500 px-4 py-2 text-white"
                >
                  {k.close}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
