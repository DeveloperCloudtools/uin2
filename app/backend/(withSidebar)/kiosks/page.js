"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useSession } from "next-auth/react";
import Topbar from "@/components/layout/Topbar";
import { hasAnyPermission } from "@/lib/backendAccess.mjs";
import { FaKey, FaPencilAlt, FaPlus, FaTrashAlt } from "react-icons/fa";
import { LuImage, LuRefreshCw, LuUpload, LuX } from "react-icons/lu";

import { useTranslations } from "@/app/hooks/useTranslations";
import { KIOSK_FEATURES, isActionFeature } from "@/lib/kioskFeatureCatalog.mjs";

const IMAGE_MAX_BYTES = 850 * 1024;
// Destino da imagem da página inicial; os outros destinos são chaves de funcionalidades-ação.
const KIOSK_IMAGE = "kiosk";
// Escurecimento das imagens de fundo no UIN Kiosk (iguais a lib/kiosks.mjs).
const OVERLAY_DEFAULT_COLOR = "#000000";
const OVERLAY_DEFAULT_OPACITY = 75;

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
  overlay_color: OVERLAY_DEFAULT_COLOR,
  overlay_opacity: OVERLAY_DEFAULT_OPACITY,
  // "" = automático (o kiosk usa branco sobre imagem ou as cores do Personalizar).
  title_color: "",
  text_color: "",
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
  // Imagens por destino: KIOSK_IMAGE (página inicial) ou a chave de uma funcionalidade-ação.
  // { [destino]: { file, url } }: file é um ficheiro novo (enviado ao guardar) e url
  // é a pré-visualização (blob:) ou o URL já guardado.
  const [images, setImages] = useState({});
  // Funcionalidade cuja imagem está a ser editada (modal do lápis).
  const [featureImageTarget, setFeatureImageTarget] = useState(null);
  // Destino da imagem escolhida na biblioteca (null = biblioteca fechada).
  const [libraryTarget, setLibraryTarget] = useState(null);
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

  function releasePreview(image) {
    if (image?.url?.startsWith("blob:")) URL.revokeObjectURL(image.url);
  }

  // Substitui todas as imagens (abrir/fechar o modal, depois de enviar ao guardar).
  function resetImages(next = {}) {
    Object.values(images).forEach(releasePreview);
    setImages(next);
  }

  // image = { file, url } ou null para remover.
  function setImage(target, image) {
    releasePreview(images[target]);
    setImages((current) => {
      const next = { ...current };
      if (image) next[target] = image;
      else delete next[target];
      return next;
    });
  }

  function selectUploadedImage(target, file) {
    if (!file) return;
    if (file.size > IMAGE_MAX_BYTES) {
      setError(ip.tooLarge);
      return;
    }
    setError("");
    setImage(target, { file, url: URL.createObjectURL(file) });
  }

  function chooseLibraryImage(url) {
    setImage(libraryTarget, { file: null, url });
    setLibraryTarget(null);
    setImageLibrarySearch("");
  }

  async function openImageLibrary(target) {
    setLibraryTarget(target);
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

  // Envia os ficheiros novos das imagens em uso (página inicial e funcionalidades
  // ativas) e devolve { [destino]: url }.
  async function uploadPendingImages() {
    const entries = await Promise.all(
      Object.entries(images)
        .filter(
          ([target]) => target === KIOSK_IMAGE || form.features.includes(target)
        )
        .map(async ([target, image]) => [
          target,
          image.file ? await uploadImage(image.file) : image.url,
        ])
    );
    return Object.fromEntries(entries);
  }

  function closeModal() {
    setShowModal(false);
    setFeatureImageTarget(null);
    setLibraryTarget(null);
    resetImages();
  }

  function openCreate() {
    const firstAvailable =
      properties.find((property) => property.active_count < property.quantity) ??
      properties[0];
    setEditingId(null);
    setForm({ ...emptyForm, property_id: firstAvailable?.property_id ?? "" });
    resetImages();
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
      overlay_color: kiosk.overlay_color ?? OVERLAY_DEFAULT_COLOR,
      overlay_opacity: kiosk.overlay_opacity ?? OVERLAY_DEFAULT_OPACITY,
      title_color: kiosk.title_color ?? "",
      text_color: kiosk.text_color ?? "",
      pin: "",
      peripherals: Object.fromEntries(
        kiosk.peripherals.map((row) => [row.peripheral_type, row.quantity])
      ),
      features: kiosk.features,
    });
    resetImages(
      Object.fromEntries(
        [
          [KIOSK_IMAGE, kiosk.image_url],
          ...Object.entries(kiosk.feature_images ?? {}),
        ]
          .filter(([, url]) => url)
          .map(([target, url]) => [target, { file: null, url }])
      )
    );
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

    let imageUrls;
    try {
      imageUrls = await uploadPendingImages();
    } catch (uploadError) {
      console.error(uploadError);
      setError(uploadError.message);
      setSaving(false);
      return;
    }
    // Já enviadas: se a gravação falhar, não voltam a ser enviadas.
    resetImages(
      Object.fromEntries(
        Object.entries(imageUrls).map(([target, url]) => [target, { file: null, url }])
      )
    );

    const payload = {
      property_id: Number(form.property_id),
      image_url: imageUrls[KIOSK_IMAGE] || null,
      overlay_color: form.overlay_color,
      overlay_opacity: form.overlay_opacity === "" ? null : Number(form.overlay_opacity),
      title_color: form.title_color || null,
      text_color: form.text_color || null,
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
      features: form.features.map((feature_key) =>
        isActionFeature(feature_key)
          ? { feature_key, image_url: imageUrls[feature_key] || null }
          : { feature_key }
      ),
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

  // Carregar / escolher da biblioteca / pré-visualizar a imagem de um destino.
  const imagePicker = (target, hint, previewAlt) => {
    const preview = images[target]?.url;
    return (
      <>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition hover:bg-gray-50">
            <LuUpload aria-hidden="true" className="h-4 w-4" />
            {ip.upload}
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/*"
              className="sr-only"
              onChange={(event) => {
                selectUploadedImage(target, event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => openImageLibrary(target)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition hover:bg-gray-50"
          >
            <LuImage aria-hidden="true" className="h-4 w-4" />
            {ip.chooseFromLibrary}
          </button>
        </div>
        <p className="text-xs text-gray-500">
          {ip.formats} {hint}
        </p>

        {preview && (
          <div className="relative overflow-hidden rounded-xl border bg-gray-50">
            <Image
              src={preview}
              alt={previewAlt}
              width={800}
              height={450}
              unoptimized
              className="h-40 w-full object-contain"
            />
            {/* Pré-visualiza o escurecimento aplicado no UIN Kiosk. */}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                backgroundColor: form.overlay_color,
                opacity: Number(form.overlay_opacity) / 100 || 0,
              }}
            />
            {/* Exemplo das cores do texto (automático sobre imagem = branco). */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 px-12 text-center"
            >
              <span
                className="text-xl font-semibold"
                style={{ color: form.title_color || "#ffffff" }}
              >
                {k.titleSample}
              </span>
              <span className="text-sm" style={{ color: form.text_color || "#ffffff" }}>
                {k.textSample}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setImage(target, null)}
              aria-label={ip.removeSelected}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition hover:bg-red-700"
            >
              ✕
            </button>
          </div>
        )}
      </>
    );
  };

  // Cor opcional: vazia = automático; "Automático" volta a limpar a cor.
  const optionalColorField = (name, label) => {
    const value = form[name];
    return (
      <div className="flex flex-col gap-1 text-sm font-medium">
        <span id={`kiosk-${name}-label`}>{label}</span>
        <div className="flex h-10 items-center gap-2 rounded-lg border border-gray-300 px-2">
          <input
            type="color"
            name={name}
            value={value || "#ffffff"}
            onChange={handleChange}
            aria-labelledby={`kiosk-${name}-label`}
            className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
          />
          <span className="flex-1 font-mono text-sm font-normal uppercase text-gray-700">
            {value || <span className="font-sans normal-case text-gray-500">{k.colorAutomatic}</span>}
          </span>
          {value && (
            <button
              type="button"
              onClick={() => setForm((current) => ({ ...current, [name]: "" }))}
              className="rounded-md px-2 py-1 text-xs font-normal text-gray-600 hover:bg-gray-100"
            >
              {k.colorReset}
            </button>
          )}
        </div>
      </div>
    );
  };

  const featureLabel = (feature) => k.options.features[feature] ?? feature;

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
                  {imagePicker(KIOSK_IMAGE, k.imageHint, k.imagePreview)}
                </div>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <p className="text-sm font-medium">{k.overlay}</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 text-sm font-medium">
                      {k.overlayColor}
                      <div className="flex h-10 items-center gap-2 rounded-lg border border-gray-300 px-2">
                        <input
                          type="color"
                          name="overlay_color"
                          value={form.overlay_color}
                          onChange={handleChange}
                          className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-sm font-normal uppercase text-gray-700">
                          {form.overlay_color}
                        </span>
                      </div>
                    </label>
                    <label className="flex flex-col gap-1 text-sm font-medium">
                      {k.overlayOpacity}
                      <div className="flex h-10 items-center gap-3">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          name="overlay_opacity"
                          value={form.overlay_opacity}
                          onChange={handleChange}
                          className="flex-1 accent-red-500"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={1}
                            name="overlay_opacity"
                            value={form.overlay_opacity}
                            onChange={handleChange}
                            aria-label={k.overlayOpacity}
                            className="h-10 w-16 rounded-lg border border-gray-300 px-2 font-normal"
                          />
                          <span className="font-normal text-gray-500">%</span>
                        </div>
                      </div>
                    </label>
                  </div>
                  <p className="text-xs text-gray-500">{k.overlayHint}</p>
                </div>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <p className="text-sm font-medium">{k.textColors}</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {optionalColorField("title_color", k.titleColor)}
                    {optionalColorField("text_color", k.textColor)}
                  </div>
                  <p className="text-xs text-gray-500">{k.textColorsHint}</p>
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
                {KIOSK_FEATURES.map((feature) => {
                  const enabled = form.features.includes(feature);
                  const image = images[feature]?.url;
                  return (
                    <div
                      key={feature}
                      className="flex min-h-12 items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm"
                    >
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={() => toggleFeature(feature)}
                          className="h-4 w-4"
                        />
                        {featureLabel(feature)}
                      </label>
                      {isActionFeature(feature) && (
                        <div className="flex shrink-0 items-center gap-2">
                          {image && enabled && (
                            <Image
                              src={image}
                              alt=""
                              width={48}
                              height={32}
                              unoptimized
                              className="h-8 w-12 rounded border border-gray-200 object-cover"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setError("");
                              setFeatureImageTarget(feature);
                            }}
                            disabled={!enabled}
                            aria-label={`${k.featureImageEdit} ${featureLabel(feature)}`}
                            title={enabled ? k.featureImageEdit : k.featureImageEnableFirst}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <FaPencilAlt size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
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

        {featureImageTarget && showModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="kiosk-feature-image-title"
              className="flex w-full max-w-lg flex-col gap-2 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <h2 id="kiosk-feature-image-title" className="text-lg font-semibold text-gray-900">
                {format(k.featureImageTitle, { feature: featureLabel(featureImageTarget) })}
              </h2>
              {imagePicker(
                featureImageTarget,
                k.featureImageHint,
                featureLabel(featureImageTarget)
              )}
              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setFeatureImageTarget(null)}
                  className="rounded-lg bg-red-500 px-4 py-2 text-white"
                >
                  {k.close}
                </button>
              </div>
            </section>
          </div>
        )}

        {libraryTarget && showModal && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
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
                  <p className="mt-1 text-sm text-gray-500">
                    {libraryTarget === KIOSK_IMAGE
                      ? k.imagePickerHint
                      : format(k.featureImagePickerHint, {
                          feature: featureLabel(libraryTarget),
                        })}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openImageLibrary(libraryTarget)}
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
                    onClick={() => setLibraryTarget(null)}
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
                        onClick={() => chooseLibraryImage(image.url)}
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
