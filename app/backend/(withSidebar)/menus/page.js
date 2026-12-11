"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Editor from "@/components/editor/page.js";
import { hasUnconfiguredProducts } from "@/components/editor/productContent";
import Topbar from "@/components/layout/Topbar";
import PlanLimitModal from "@/components/PlanLimitModal";
import { QRCodeCanvas } from "qrcode.react";
import { IoQrCode } from "react-icons/io5";
import { useOrderableRows } from "@/hooks/useOrderableRows";
import {
  LuGripVertical,
  LuImage,
  LuRefreshCw,
  LuUpload,
  LuX,
} from "react-icons/lu";

export default function MenusPage() {
  const [menus, setMenus] = useState([]);
  const [outlets, setOutlets] = useState([]);
  const [languages, setLanguages] = useState([]);

  const [search, setSearch] = useState("");
  const {
    getDragHandleProps,
    getDropTargetProps,
    isSavingOrder,
  } = useOrderableRows({
    rows: menus,
    setRows: setMenus,
    idField: "menu_id",
    endpoint: "/api/menus",
    disabled: Boolean(search.trim()),
  });

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [visibilityUpdatingId, setVisibilityUpdatingId] = useState(null);

  const [showContentModal, setShowContentModal] = useState(false);
  const [selectedMenu, setSelectedMenu] = useState(null);
  const [editorContent, setEditorContent] = useState(null);
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  const [isSavingContent, setIsSavingContent] = useState(false);
  const [contentError, setContentError] = useState("");
  const [qrMenu, setQrMenu] = useState(null);
  const [qrUrl, setQrUrl] = useState("");

  const [form, setForm] = useState({
    menu_name1: "",
    menu_name2: "",
    menu_name3: "",
    menu_name4: "",
    menu_name5: "",
    outlet_id: "",
    has_submenus: true,
  });

  // ---------------- IMAGE STATE ----------------

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [existingImage, setExistingImage] = useState(null);
  const [showImageLibrary, setShowImageLibrary] = useState(false);
  const [imageLibrary, setImageLibrary] = useState([]);
  const [imageLibrarySearch, setImageLibrarySearch] = useState("");
  const [isLoadingImageLibrary, setIsLoadingImageLibrary] = useState(false);
  const [imageLibraryError, setImageLibraryError] = useState("");
  const [planLimitMessage, setPlanLimitMessage] = useState("");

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

  function resetImageSelection() {
    releaseImagePreview();
    setImageFile(null);
    setImagePreview(null);
    setExistingImage(null);
    setShowImageLibrary(false);
    setImageLibrarySearch("");
  }

  function closeMenuModal() {
    resetImageSelection();
    setShowModal(false);
  }

  // ---------------- FETCH ----------------

  async function fetchData() {
    const [subs, cats, langs] = await Promise.all([
      fetch("/api/menus").then((r) => r.json()),
      fetch("/api/outlets").then((r) => r.json()),
      fetch("/api/languages").then((r) => r.json()),
    ]);

    const normalizedLangs = langs
      .sort((a, b) => (a.lang_order ?? 999) - (b.lang_order ?? 999))
      .map((l, i) => ({
        ...l,
        safe_order: l.lang_order ?? i + 1,
      }));

    setMenus(subs);
    setOutlets(cats);
    setLanguages(normalizedLangs);
  }

  useEffect(() => {
    fetchData();
  }, []);

  // ---------------- CREATE ----------------

  function openCreate() {
    setEditingId(null);
    resetImageSelection();

    setForm({
      menu_name1: "",
      menu_name2: "",
      menu_name3: "",
      menu_name4: "",
      menu_name5: "",
      outlet_id: "",
      has_submenus: true,
    });

    setShowModal(true);
  }

  // ---------------- EDIT ----------------

  function openEdit(sub) {
    setEditingId(sub.menu_id);
    resetImageSelection();

    setForm({
      menu_name1: sub.menu_name1 || "",
      menu_name2: sub.menu_name2 || "",
      menu_name3: sub.menu_name3 || "",
      menu_name4: sub.menu_name4 || "",
      menu_name5: sub.menu_name5 || "",
      outlet_id: sub.outlet_id || "",
      has_submenus: sub.has_submenus ?? true,
    });

    setImagePreview(sub.menu_card_background || null);

    setExistingImage(sub.menu_card_background || null);

    setShowModal(true);
  }

  // ---------------- CONTENT ----------------

  async function openContent(sub) {
    setSelectedMenu(sub);
    setEditorContent(null);
    setContentError("");
    setShowContentModal(true);
    setIsLoadingContent(true);

    try {
      const response = await fetch(`/api/menu-content?menu_id=${sub.menu_id}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao carregar conteúdo do menu.");
      }

      setEditorContent(
        data.content
          ? { ...data.content, banner_url: data.banner_url || "" }
          : {
              editor: { type: "doc", content: [{ type: "paragraph" }] },
              selectedProducts: [],
              banner_url: data.banner_url || "",
            }
      );
    } catch (error) {
      console.error(error);
      setContentError(error.message || "Erro ao carregar conteúdo do menu.");
    } finally {
      setIsLoadingContent(false);
    }
  }

  async function saveContent() {
    if (!selectedMenu || isSavingContent) return;

    if (hasUnconfiguredProducts(editorContent)) {
      alert("Abra o lápis vermelho de cada produto, configure-o e guarde antes de guardar o conteúdo.");
      return;
    }

    setIsSavingContent(true);
    try {
      const { banner_url, ...content } = editorContent || {};
      const response = await fetch("/api/menu-content", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          menu_id: selectedMenu.menu_id,
          content: Object.keys(content).length ? content : null,
          banner_url: banner_url || "",
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Erro ao guardar conteúdo do menu.");
      }

      setShowContentModal(false);
    } catch (error) {
      console.error(error);
      alert(error.message || "Erro ao guardar conteúdo do menu.");
    } finally {
      setIsSavingContent(false);
    }
  }

  // ---------------- FORM ----------------

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]:
        e.target.type === "checkbox" ? e.target.checked : e.target.value,
    });
  }

  // ---------------- IMAGE UPLOAD ----------------

  async function uploadImage(file) {
    const formData = new FormData();

    formData.append("file", file);

    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error("Upload failed");
    }

    const data = await response.json();

    return data.url;
  }

  async function openImageLibrary() {
    setShowImageLibrary(true);
    setIsLoadingImageLibrary(true);
    setImageLibraryError("");

    try {
      const response = await fetch("/api/images");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Não foi possível carregar o arquivo de imagens.");
      }

      setImageLibrary(data);
    } catch (error) {
      console.error(error);
      setImageLibraryError(
        error.message || "Não foi possível carregar o arquivo de imagens."
      );
    } finally {
      setIsLoadingImageLibrary(false);
    }
  }

  function selectLibraryImage(image) {
    releaseImagePreview();
    setImageFile(null);
    setImagePreview(image.url);
    setExistingImage(image.url);
    setShowImageLibrary(false);
  }

  function selectUploadedImage(file) {
    if (!file) return;

    if (file.size > 850 * 1024) {
      alert("A imagem não pode exceder 850 KB.");
      return;
    }

    releaseImagePreview();
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setExistingImage(null);
  }

  // ---------------- CRUD ----------------

  async function handleSubmit(e) {
    e.preventDefault();

    const outletId = Number(form.outlet_id);
    if (!Number.isInteger(outletId) || outletId <= 0) {
      alert("É obrigatório selecionar um outlet.");
      return;
    }

    setIsSaving(true);

    try {
      let imageUrl = existingImage;

      if (imageFile instanceof File) {
        imageUrl = await uploadImage(imageFile);
      }

      const payload = {
        menu_name1: form.menu_name1,
        menu_name2: form.menu_name2,
        menu_name3: form.menu_name3,
        menu_name4: form.menu_name4,
        menu_name5: form.menu_name5,
        outlet_id: outletId,
        has_submenus: form.has_submenus,
        menu_card_background: imageUrl,
      };

      const response = await fetch(
        editingId ? `/api/menus/${editingId}` : "/api/menus",
        {
          method: editingId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();
      if (!response.ok) {
        if (result?.code === "PLAN_LIMIT_EXCEEDED") {
          setPlanLimitMessage(result.error);
          return;
        }
        throw new Error(result.error || "Erro ao guardar menu.");
      }

      setShowModal(false);
      resetImageSelection();

      fetchData();
    } catch (err) {
      console.error(err);
      alert(err.message || "Erro ao guardar menu");
    } finally {
      setIsSaving(false);
    }
  }

  async function remove(id) {
    try {
      setDeletingId(id);

      const response = await fetch(`/api/menus/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Delete failed");

      await fetchData();
    } catch (err) {
      console.error(err);
      alert("Erro ao eliminar menu");
    } finally {
      setDeletingId(null);
    }
  }

  async function toggleVisible(menu) {
    try {
      setVisibilityUpdatingId(menu.menu_id);

      const response = await fetch(`/api/menus/${menu.menu_id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ visible: menu.visible === false }),
      });
      const result = await response.json();

      if (!response.ok) {
        if (result?.code === "PLAN_LIMIT_EXCEEDED") {
          setPlanLimitMessage(result.error);
          return;
        }
        throw new Error(result.error || "Erro ao atualizar estado do menu.");
      }

      await fetchData();
    } catch (error) {
      console.error(error);
      alert(error.message || "Erro ao atualizar estado do menu.");
    } finally {
      setVisibilityUpdatingId(null);
    }
  }

  // ---------------- FILTER ----------------

  const filtered = menus.filter((s) =>
    languages.some((lang) => {
      const field = `menu_name${lang.safe_order}`;

      return (s[field] || "")
        .toLowerCase()
        .includes(search.toLowerCase());
    })
  );

  function getOutletName(id) {
    const cat = outlets.find((c) => c.outlet_id === id);

    return cat?.outlet_name1 || "—";
  }

  function openMenuQr(menu) {
    const outlet = outlets.find(
      (item) => Number(item.outlet_id) === Number(menu.outlet_id)
    );
    const params = new URLSearchParams();

    if (outlet?.area_id != null) {
      params.set("area_id", outlet.area_id);
    }
    if (menu.outlet_id != null) {
      params.set("outlet_id", menu.outlet_id);
    }
    params.set("menu_id", menu.menu_id);

    setQrMenu(menu);
    setQrUrl(`${window.location.origin}/homepage?${params.toString()}`);
  }

  function downloadMenuQr() {
    const canvas = document.getElementById("menu-qr-code");
    if (!(canvas instanceof HTMLCanvasElement)) return;

    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `menu-${qrMenu?.menu_id}-qrcode.png`;
    link.click();
  }

  return (
    <div className="min-h-screen bg-gray-50">

      <div className="-mx-6 -mt-6">
        <Topbar title="Menus" />
      </div>

      {/* HEADER */}
      <div className="flex items-center justify-between my-6">

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar menus..."
          className="h-11 w-80 border border-gray-300 rounded-lg px-3 focus:border-red-500 outline-none bg-white"
        />

        <button
          onClick={openCreate}
          disabled={showModal || isSaving}
          className={`h-11 px-5 rounded-lg ${showModal || isSaving ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 hover:bg-red-600 text-white"}`}
        >
          + Criar Menu
        </button>

      </div>

      <p className="mb-3 text-sm text-gray-500">
        {search.trim()
          ? "Limpe a pesquisa para reordenar."
          : isSavingOrder
            ? "A guardar a ordenação..."
            : "Arraste pelo ícone para alterar a ordem."}
      </p>

      {/* TABLE */}
      <div className="bg-white border rounded-2xl shadow overflow-hidden">

        <table className="w-full text-sm">

          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>
              <th className="w-10 p-4" aria-label="Ordenar" />
              <th className="p-4">ID</th>

              {languages.map((lang) => (
                <th key={lang.lang_id} className="p-4">
                  {lang.lang_name}
                </th>
              ))}

              <th className="p-4">Outlet</th>
              <th className="p-4">Ativo</th>
              <th className="p-4 text-right">Ações</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map((sub) => (
              <tr
                key={sub.menu_id}
                className="border-t"
                {...getDropTargetProps(sub.menu_id)}
              >
                <td className="px-3 py-4">
                  <button
                    {...getDragHandleProps(sub.menu_id)}
                    className="cursor-grab text-gray-400 hover:text-gray-700 disabled:cursor-not-allowed"
                  >
                    <LuGripVertical size={18} aria-hidden="true" />
                  </button>
                </td>

                <td className="p-4">
                  {sub.menu_id}
                </td>

                {languages.map((lang) => {
                  const field = `menu_name${lang.safe_order}`;

                  return (
                    <td key={lang.lang_id} className="p-4">
                      {sub[field]}
                    </td>
                  );
                })}

                <td className="p-4">
                  {getOutletName(sub.outlet_id)}
                </td>

                <td className="p-4">
                  <button
                    type="button"
                    onClick={() => toggleVisible(sub)}
                    disabled={visibilityUpdatingId === sub.menu_id}
                    className={`px-3 py-1 rounded-lg text-white ${
                      visibilityUpdatingId === sub.menu_id
                        ? "bg-gray-400 cursor-not-allowed"
                        : sub.visible === false
                          ? "bg-gray-500 hover:bg-gray-600"
                          : "bg-green-600 hover:bg-green-700"
                    }`}
                  >
                    {visibilityUpdatingId === sub.menu_id
                      ? "A atualizar..."
                      : sub.visible === false
                        ? "Não"
                        : "Sim"}
                  </button>
                </td>

                <td className="p-4 flex gap-2 justify-end">

                  <button
                    type="button"
                    onClick={() => openMenuQr(sub)}
                    className="px-3 py-1 bg-green-500 text-white rounded-lg"
                  >
                    <IoQrCode />
                  </button>

                  {sub.has_submenus === false && (
                    <button
                      type="button"
                      onClick={() => openContent(sub)}
                      className="px-3 py-1 bg-blue-500 text-white rounded-lg"
                    >
                      Conteúdo
                    </button>
                  )}

                  <button
                    onClick={() => openEdit(sub)}
                    className="px-3 py-1 bg-gray-200 rounded-lg"
                  >
                    Editar
                  </button>

                  <button
                    onClick={() => remove(sub.menu_id)}
                    disabled={deletingId === sub.menu_id}
                    className={`px-3 py-1 rounded-lg ${deletingId === sub.menu_id ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 text-white"}`}
                  >
                    {deletingId === sub.menu_id ? "Eliminando..." : "Eliminar"}
                  </button>

                </td>

              </tr>
            ))}
          </tbody>

        </table>

      </div>

      {/* CREATE / EDIT MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">

          <form
            onSubmit={handleSubmit}
            className="bg-white p-6 rounded-2xl w-[450px] max-h-[90vh] overflow-y-auto flex flex-col gap-3"
          >

            <h2 className="text-lg font-semibold">
              {editingId ? "Editar" : "Criar"} Menu
            </h2>

            <select
              name="outlet_id"
              value={form.outlet_id}
              onChange={handleChange}
              className="h-10 border rounded-lg px-2"
              required
            >
              <option value="">Selecionar outlet</option>

              {outlets.map((o) => (
                <option
                  key={o.outlet_id}
                  value={o.outlet_id}
                >
                  {o.outlet_name1}
                </option>
              ))}
            </select>

            {outlets.length === 0 && (
              <p className="text-sm text-red-600">
                É necessário criar um outlet antes de guardar um menu.
              </p>
            )}

            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                name="has_submenus"
                checked={form.has_submenus}
                onChange={handleChange}
                className="h-4 w-4 rounded border-gray-300 text-red-500 focus:ring-red-500"
              />
              Permite submenus
            </label>

            {languages.map((lang) => {
              const field = `menu_name${lang.safe_order}`;

              return (
                <input
                  key={lang.lang_id}
                  name={field}
                  value={form[field] || ""}
                  onChange={handleChange}
                  placeholder={lang.lang_name}
                  className="h-10 border rounded-lg px-3"
                />
              );
            })}

            <div className="flex flex-col gap-3">
              <p className="text-sm font-medium text-gray-700">Imagem do menu</p>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition hover:bg-gray-50">
                  <LuUpload aria-hidden="true" className="h-4 w-4" />
                  Carregar imagem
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
                  Escolher do arquivo
                </button>
              </div>
              <p className="text-xs text-gray-500">
                PNG, JPG, JPEG ou WEBP. Upload até 850 KB.
              </p>

              {imagePreview && (
                <div className="relative overflow-hidden rounded-xl border bg-gray-50">
                  <Image
                    src={imagePreview}
                    alt="Pré-visualização da imagem do menu"
                    width={800}
                    height={450}
                    unoptimized
                    className="h-48 w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      resetImageSelection();
                    }}
                    aria-label="Remover imagem selecionada"
                    className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition hover:bg-red-700"
                  >
                    ✕
                  </button>
                  <div className="absolute bottom-0 left-0 right-0 bg-black/50 px-3 py-2 text-xs text-white">
                    Imagem selecionada
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 mt-2">

              <button
                type="button"
                onClick={closeMenuModal}
                disabled={isSaving}
                className={`px-4 py-2 rounded-lg ${isSaving ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-gray-200"}`}
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={isSaving || outlets.length === 0}
                className={`px-4 py-2 rounded-lg ${isSaving || outlets.length === 0 ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 text-white"}`}
              >
                {isSaving ? "Guardando..." : "Guardar"}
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
            aria-labelledby="menu-image-library-title"
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between gap-4 border-b border-gray-200 px-5 py-4">
              <div>
                <h2
                  id="menu-image-library-title"
                  className="text-lg font-semibold text-gray-900"
                >
                  Escolher do arquivo de imagens
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Selecione a imagem que pretende usar neste menu.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={openImageLibrary}
                  disabled={isLoadingImageLibrary}
                  aria-label="Atualizar arquivo de imagens"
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
                  aria-label="Fechar arquivo de imagens"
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
                placeholder="Pesquisar imagens..."
                className="mb-4 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-red-500"
              />

              {imageLibraryError ? (
                <p role="alert" className="py-12 text-center text-sm text-red-600">
                  {imageLibraryError}
                </p>
              ) : isLoadingImageLibrary ? (
                <p className="py-12 text-center text-sm text-gray-500">
                  A carregar imagens...
                </p>
              ) : imageLibrary.length === 0 ? (
                <p className="py-12 text-center text-sm text-gray-500">
                  Não existem imagens no arquivo.
                </p>
              ) : filteredLibraryImages.length === 0 ? (
                <p className="py-12 text-center text-sm text-gray-500">
                  Nenhuma imagem corresponde à pesquisa.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {filteredLibraryImages.map((image) => (
                    <button
                      key={image.key}
                      type="button"
                      onClick={() => selectLibraryImage(image)}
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

      {/* CONTENT MODAL */}
      {showContentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex h-[85vh] w-[90vw] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <h2 className="shrink-0 border-b border-gray-200 px-6 py-4 text-lg font-semibold">
              Conteúdo - {selectedMenu?.menu_name1}
            </h2>

            <div className="min-h-0 flex-1 overflow-hidden">
              {isLoadingContent ? (
                <div className="flex h-full items-center justify-center text-gray-500">
                  A carregar conteúdo...
                </div>
              ) : contentError ? (
                <div className="flex h-full items-center justify-center text-red-600">
                  {contentError}
                </div>
              ) : (
                <Editor
                  value={editorContent}
                  onChange={setEditorContent}
                  outletId={selectedMenu?.outlet_id}
                  previewTitle={
                    outlets.find(
                      (outlet) =>
                        Number(outlet.outlet_id) ===
                        Number(selectedMenu?.outlet_id)
                    )?.outlet_name1 || "Menus"
                  }
                  previewItems={menus
                    .filter(
                      (menu) =>
                        Number(menu.outlet_id) ===
                        Number(selectedMenu?.outlet_id)
                    )
                    .map((menu) => ({
                      id: menu.menu_id,
                      name: menu.menu_name1 || "Menu",
                      active:
                        Number(menu.menu_id) === Number(selectedMenu?.menu_id),
                    }))}
                />
              )}
            </div>

            <div className="flex shrink-0 justify-end gap-2 border-t border-gray-200 px-6 py-3">
              <button
                type="button"
                onClick={() => setShowContentModal(false)}
                className="rounded-lg border border-gray-300 bg-gray-100 px-5 py-2 text-sm text-gray-800 hover:bg-gray-200"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={saveContent}
                disabled={isLoadingContent || !!contentError || isSavingContent}
                className={`rounded-lg px-5 py-2 text-sm ${
                  isLoadingContent || contentError || isSavingContent
                    ? "cursor-not-allowed bg-gray-300 text-gray-500"
                    : "bg-red-700 text-white hover:bg-red-800"
                }`}
              >
                {isSavingContent ? "A guardar..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {qrMenu && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-xl">
            <h2 className="text-xl font-semibold">
              QR Code - {qrMenu.menu_name1 || `Menu ${qrMenu.menu_id}`}
            </h2>

            <p className="mt-2 break-all text-sm text-gray-500">{qrUrl}</p>

            <div className="my-6 flex justify-center">
              <QRCodeCanvas
                id="menu-qr-code"
                value={qrUrl}
                size={240}
                level="H"
                includeMargin
              />
            </div>

            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setQrMenu(null)}
                className="rounded-lg bg-gray-200 px-4 py-2"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={downloadMenuQr}
                className="rounded-lg bg-red-500 px-4 py-2 text-white"
              >
                Descarregar QR
              </button>
            </div>
          </div>
        </div>
      )}

      <PlanLimitModal
        message={planLimitMessage}
        onClose={() => setPlanLimitMessage("")}
      />

    </div>
  );
}