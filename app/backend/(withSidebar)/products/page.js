"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Topbar from "@/components/layout/Topbar";
import CharacterCounter from "@/components/items/CharacterCounter";
import {
  LuAccessibility,
  LuAirVent,
  LuAlarmClock,
  LuApple,
  LuBaby,
  LuBaggageClaim,
  LuBath,
  LuBedDouble,
  LuBedSingle,
  LuBeer,
  LuBell,
  LuBellRing,
  LuBike,
  LuBookOpen,
  LuBriefcaseBusiness,
  LuBuilding2,
  LuBus,
  LuCakeSlice,
  LuCamera,
  LuCandy,
  LuCar,
  LuCarrot,
  LuCherry,
  LuChefHat,
  LuCheck,
  LuCircleHelp,
  LuCircleParking,
  LuCigarette,
  LuClipboardList,
  LuClock3,
  LuCoffee,
  LuConciergeBell,
  LuCookie,
  LuCookingPot,
  LuCreditCard,
  LuCroissant,
  LuCupSoda,
  LuDoorClosed,
  LuDoorOpen,
  LuDrumstick,
  LuDumbbell,
  LuEgg,
  LuFan,
  LuFish,
  LuFlower2,
  LuGift,
  LuHandPlatter,
  LuGlassWater,
  LuGlobe,
  LuHeart,
  LuHotel,
  LuHouse,
  LuIceCreamBowl,
  LuImage,
  LuInfo,
  LuKeyRound,
  LuLamp,
  LuMail,
  LuMap,
  LuMapPin,
  LuMicrowave,
  LuMilk,
  LuMoon,
  LuMusic,
  LuPawPrint,
  LuPartyPopper,
  LuPhone,
  LuPizza,
  LuPlane,
  LuRefrigerator,
  LuRefreshCw,
  LuSalad,
  LuSandwich,
  LuScissors,
  LuShowerHead,
  LuShip,
  LuShoppingBag,
  LuShoppingCart,
  LuShirt,
  LuSofa,
  LuSoup,
  LuSparkles,
  LuStar,
  LuSun,
  LuTicket,
  LuTrees,
  LuTv,
  LuUmbrella,
  LuUpload,
  LuUtensils,
  LuWallet,
  LuWashingMachine,
  LuWaves,
  LuWifi,
  LuWine,
  LuX,
} from "react-icons/lu";
import {
  TbChevronLeft,
  TbChevronRight,
  TbChevronsLeft,
  TbChevronsRight,
  TbListDetails,
  TbListNumbers,
} from "react-icons/tb";
import { useTranslations } from "@/app/hooks/useTranslations";

// "label" é o nome em português; o texto mostrado vem de t.backend.products.icons
const PRODUCT_ICONS = [
  { name: "LuAccessibility", label: "Acessibilidade", keywords: "acessível mobilidade" , Icon: LuAccessibility },
  { name: "LuAirVent", label: "Ar condicionado", keywords: "climatização ventilação quarto hotel" , Icon: LuAirVent },
  { name: "LuAlarmClock", label: "Despertador", keywords: "relógio hora quarto hotel" , Icon: LuAlarmClock },
  { name: "LuApple", label: "Maçã", keywords: "fruta comida alimentação" , Icon: LuApple },
  { name: "LuBaby", label: "Bebé", keywords: "criança família" , Icon: LuBaby },
  { name: "LuBaggageClaim", label: "Bagagem", keywords: "malas aeroporto viagem hotel" , Icon: LuBaggageClaim },
  { name: "LuBath", label: "Banheira", keywords: "banho casa de banho" , Icon: LuBath },
  { name: "LuBedDouble", label: "Cama de casal", keywords: "quarto hotel alojamento dormir" , Icon: LuBedDouble },
  { name: "LuBedSingle", label: "Cama individual", keywords: "quarto hotel alojamento dormir" , Icon: LuBedSingle },
  { name: "LuBeer", label: "Cerveja", keywords: "bebida bar restaurante álcool" , Icon: LuBeer },
  { name: "LuBell", label: "Campainha", keywords: "receção chamada" , Icon: LuBell },
  { name: "LuBellRing", label: "Campainha de receção", keywords: "hotel receção chamada serviço" , Icon: LuBellRing },
  { name: "LuBike", label: "Bicicleta", keywords: "desporto transporte" , Icon: LuBike },
  { name: "LuBookOpen", label: "Livro", keywords: "leitura informação" , Icon: LuBookOpen },
  { name: "LuBriefcaseBusiness", label: "Pasta", keywords: "trabalho negócios" , Icon: LuBriefcaseBusiness },
  { name: "LuBuilding2", label: "Edifício", keywords: "hotel alojamento" , Icon: LuBuilding2 },
  { name: "LuBus", label: "Autocarro", keywords: "transporte" , Icon: LuBus },
  { name: "LuCakeSlice", label: "Fatia de bolo", keywords: "sobremesa pastelaria doce café" , Icon: LuCakeSlice },
  { name: "LuCamera", label: "Câmara", keywords: "fotografia imagem" , Icon: LuCamera },
  { name: "LuCandy", label: "Doces", keywords: "rebuçados sobremesa açúcar" , Icon: LuCandy },
  { name: "LuCar", label: "Carro", keywords: "transporte estacionamento" , Icon: LuCar },
  { name: "LuCarrot", label: "Legumes", keywords: "cenoura vegetais comida" , Icon: LuCarrot },
  { name: "LuCherry", label: "Cereja", keywords: "fruta sobremesa comida" , Icon: LuCherry },
  { name: "LuChefHat", label: "Chef", keywords: "cozinha restaurante" , Icon: LuChefHat },
  { name: "LuCheck", label: "Confirmado", keywords: "ok concluído" , Icon: LuCheck },
  { name: "LuCircleHelp", label: "Ajuda", keywords: "dúvida suporte" , Icon: LuCircleHelp },
  { name: "LuCircleParking", label: "Estacionamento", keywords: "carro parque" , Icon: LuCircleParking },
  { name: "LuCigarette", label: "Zona de fumadores", keywords: "tabaco fumar área permitida" , Icon: LuCigarette },
  { name: "LuClipboardList", label: "Lista de pedidos", keywords: "menu encomenda serviço tarefas" , Icon: LuClipboardList },
  { name: "LuClock3", label: "Relógio", keywords: "hora tempo" , Icon: LuClock3 },
  { name: "LuCoffee", label: "Café", keywords: "bebida pequeno almoço" , Icon: LuCoffee },
  { name: "LuConciergeBell", label: "Concierge", keywords: "hotel receção atendimento serviço" , Icon: LuConciergeBell },
  { name: "LuCookie", label: "Bolacha", keywords: "biscoito sobremesa doce" , Icon: LuCookie },
  { name: "LuCookingPot", label: "Panela", keywords: "cozinha restaurante cozinhar" , Icon: LuCookingPot },
  { name: "LuCreditCard", label: "Cartão", keywords: "pagamento" , Icon: LuCreditCard },
  { name: "LuCroissant", label: "Croissant", keywords: "comida pequeno almoço" , Icon: LuCroissant },
  { name: "LuCupSoda", label: "Refrigerante", keywords: "bebida sumo bar café" , Icon: LuCupSoda },
  { name: "LuDoorClosed", label: "Quarto ocupado", keywords: "hotel alojamento porta privacidade" , Icon: LuDoorClosed },
  { name: "LuDoorOpen", label: "Entrada", keywords: "porta acesso saída hotel" , Icon: LuDoorOpen },
  { name: "LuDrumstick", label: "Frango", keywords: "carne comida refeição restaurante" , Icon: LuDrumstick },
  { name: "LuDumbbell", label: "Halter", keywords: "ginásio exercício" , Icon: LuDumbbell },
  { name: "LuEgg", label: "Ovo", keywords: "pequeno almoço comida cozinha" , Icon: LuEgg },
  { name: "LuFan", label: "Ventoinha", keywords: "ar condicionado climatização quarto" , Icon: LuFan },
  { name: "LuFish", label: "Peixe", keywords: "marisco comida restaurante refeição" , Icon: LuFish },
  { name: "LuFlower2", label: "Flor", keywords: "jardim natureza" , Icon: LuFlower2 },
  { name: "LuGift", label: "Presente", keywords: "oferta" , Icon: LuGift },
  { name: "LuHandPlatter", label: "Serviço de mesa", keywords: "empregado mesa restaurante servir" , Icon: LuHandPlatter },
  { name: "LuGlassWater", label: "Copo de água", keywords: "bebida" , Icon: LuGlassWater },
  { name: "LuGlobe", label: "Globo", keywords: "mundo internacional" , Icon: LuGlobe },
  { name: "LuHeart", label: "Coração", keywords: "favorito amor" , Icon: LuHeart },
  { name: "LuHotel", label: "Hotel", keywords: "alojamento estadia edifício" , Icon: LuHotel },
  { name: "LuHouse", label: "Casa", keywords: "alojamento quarto" , Icon: LuHouse },
  { name: "LuIceCreamBowl", label: "Gelado", keywords: "sobremesa doce café" , Icon: LuIceCreamBowl },
  { name: "LuInfo", label: "Informação", keywords: "detalhes" , Icon: LuInfo },
  { name: "LuKeyRound", label: "Chave", keywords: "quarto acesso" , Icon: LuKeyRound },
  { name: "LuLamp", label: "Candeeiro", keywords: "luz quarto hotel iluminação" , Icon: LuLamp },
  { name: "LuMail", label: "Correio", keywords: "email contacto" , Icon: LuMail },
  { name: "LuMap", label: "Mapa", keywords: "localização" , Icon: LuMap },
  { name: "LuMapPin", label: "Localização", keywords: "morada mapa" , Icon: LuMapPin },
  { name: "LuMicrowave", label: "Micro-ondas", keywords: "cozinha aquecer comida" , Icon: LuMicrowave },
  { name: "LuMilk", label: "Leite", keywords: "bebida pequeno almoço café" , Icon: LuMilk },
  { name: "LuMoon", label: "Lua", keywords: "noite" , Icon: LuMoon },
  { name: "LuMusic", label: "Música", keywords: "som entretenimento" , Icon: LuMusic },
  { name: "LuPawPrint", label: "Animal", keywords: "animal estimação pet" , Icon: LuPawPrint },
  { name: "LuPartyPopper", label: "Festa", keywords: "evento celebração bar restaurante" , Icon: LuPartyPopper },
  { name: "LuPhone", label: "Telefone", keywords: "contacto chamada" , Icon: LuPhone },
  { name: "LuPizza", label: "Pizza", keywords: "comida restaurante" , Icon: LuPizza },
  { name: "LuPlane", label: "Avião", keywords: "viagem transporte" , Icon: LuPlane },
  { name: "LuRefrigerator", label: "Frigorífico", keywords: "cozinha minibar bebidas hotel" , Icon: LuRefrigerator },
  { name: "LuSalad", label: "Salada", keywords: "comida legumes restaurante refeição" , Icon: LuSalad },
  { name: "LuSandwich", label: "Sanduíche", keywords: "comida refeição" , Icon: LuSandwich },
  { name: "LuScissors", label: "Tesoura", keywords: "cabeleireiro serviço" , Icon: LuScissors },
  { name: "LuShowerHead", label: "Duche", keywords: "banho casa de banho hotel spa" , Icon: LuShowerHead },
  { name: "LuShip", label: "Barco", keywords: "viagem transporte" , Icon: LuShip },
  { name: "LuShoppingBag", label: "Saco de compras", keywords: "loja compras" , Icon: LuShoppingBag },
  { name: "LuShoppingCart", label: "Carrinho", keywords: "compras loja" , Icon: LuShoppingCart },
  { name: "LuShirt", label: "Vestuário", keywords: "roupa lavandaria" , Icon: LuShirt },
  { name: "LuSofa", label: "Sofá", keywords: "sala lounge lobby hotel conforto" , Icon: LuSofa },
  { name: "LuSoup", label: "Sopa", keywords: "comida refeição restaurante" , Icon: LuSoup },
  { name: "LuSparkles", label: "Brilhos", keywords: "limpeza especial" , Icon: LuSparkles },
  { name: "LuStar", label: "Estrela", keywords: "avaliação favorito" , Icon: LuStar },
  { name: "LuSun", label: "Sol", keywords: "dia exterior" , Icon: LuSun },
  { name: "LuTicket", label: "Bilhete", keywords: "evento reserva" , Icon: LuTicket },
  { name: "LuTrees", label: "Árvores", keywords: "natureza jardim" , Icon: LuTrees },
  { name: "LuTv", label: "Televisão", keywords: "quarto entretenimento" , Icon: LuTv },
  { name: "LuUmbrella", label: "Guarda-chuva", keywords: "chuva exterior" , Icon: LuUmbrella },
  { name: "LuUtensils", label: "Talheres", keywords: "comida restaurante refeição" , Icon: LuUtensils },
  { name: "LuWallet", label: "Carteira", keywords: "dinheiro pagamento" , Icon: LuWallet },
  { name: "LuWashingMachine", label: "Máquina de lavar", keywords: "lavandaria roupa limpeza hotel" , Icon: LuWashingMachine },
  { name: "LuWaves", label: "Ondas", keywords: "praia piscina mar" , Icon: LuWaves },
  { name: "LuWifi", label: "Wi-Fi", keywords: "internet" , Icon: LuWifi },
  { name: "LuWine", label: "Vinho", keywords: "bebida bar" , Icon: LuWine },
];

export default function ItemsPage() {
  const t = useTranslations();
  const pd = t.backend.products;
  const pg = t.geral.pagination;
  const ip = t.backend.imagePicker;
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [itemsError, setItemsError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [showImageLibrary, setShowImageLibrary] = useState(false);
  const [showIconLibrary, setShowIconLibrary] = useState(false);
  const [iconLibrarySearch, setIconLibrarySearch] = useState("");
  const [imageLibrary, setImageLibrary] = useState([]);
  const [imageLibrarySearch, setImageLibrarySearch] = useState("");
  const [isLoadingImageLibrary, setIsLoadingImageLibrary] = useState(false);
  const [imageLibraryError, setImageLibraryError] = useState("");
  const [imageUploadError, setImageUploadError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [activeTab, setActiveTab] = useState("base");
  const [showProductTypeError, setShowProductTypeError] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [form, setForm] = useState({
    item_name1: "",
    item_name2: "",
    item_name3: "",
    item_name4: "",
    item_name5: "",
    item_description1: "",
    item_description2: "",
    item_description3: "",
    item_description4: "",
    item_description5: "",
    item_image_url: "",
    item_type: "",
  });

  const [itemSubfamilyId, setItemSubfamilyId] = useState("");

  const filteredLibraryImages = imageLibrary.filter((image) =>
    (image.key.split("/").pop() || image.key)
      .toLowerCase()
      .includes(imageLibrarySearch.trim().toLowerCase())
  );
  const filteredProductIcons = PRODUCT_ICONS.filter((icon) =>
    `${icon.name} ${icon.label} ${pd.icons[icon.name] || ""} ${icon.keywords}`
      .toLowerCase()
      .includes(iconLibrarySearch.trim().toLowerCase())
  );

  async function fetchProducts() {
    const res = await fetch("/api/products");
    if (!res.ok) {
      throw new Error(`${pd.loadError} (${res.status})`);
    }

    const data = await res.json();
    setProducts(data);
    setItemsError("");
  }

  async function fetchCategories() {
    const res = await fetch("/api/productCategories");
    const data = await res.json();
    setCategories(data);
  }

  async function fetchLanguages() {
    const res = await fetch("/api/languages");
    const data = await res.json();
    const sorted = data.sort(
      (a, b) => (a.lang_order || 0) - (b.lang_order || 0)
    );
    setLanguages(sorted);
  }

  useEffect(() => {
    fetchProducts().catch((error) => {
      console.error(error);
      setItemsError(error.message || pd.loadError);
    });
    fetchCategories();
    fetchLanguages();
  }, []);

  function openCreate() {
    setEditingId(null);
    setActiveTab("base");
    setShowProductTypeError(false);
    setForm({
      item_name1: "",
      item_name2: "",
      item_name3: "",
      item_name4: "",
      item_name5: "",
      item_description1: "",
      item_description2: "",
      item_description3: "",
      item_description4: "",
      item_description5: "",
      item_image_url: "",
      item_type: "",
    });
    setItemSubfamilyId("");
    setShowModal(true);
  }

  function openEdit(product) {
    setEditingId(product.item_id);
    setActiveTab("base");
    setShowProductTypeError(false);

    setForm({
      item_name1: product.item_name1 || "",
      item_name2: product.item_name2 || "",
      item_name3: product.item_name3 || "",
      item_name4: product.item_name4 || "",
      item_name5: product.item_name5 || "",
      item_description1: product.item_description1 || "",
      item_description2: product.item_description2 || "",
      item_description3: product.item_description3 || "",
      item_description4: product.item_description4 || "",
      item_description5: product.item_description5 || "",
      item_image_url: product.item_image_url || "",
      item_type: product.item_type || "",
    });

    setItemSubfamilyId(
      product.item_cat_id ? String(product.item_cat_id) : ""
    );
    setShowModal(true);
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function uploadImage(file) {
    if (!file) return false;

    setImageUploadError("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok || !data.url) {
        throw new Error(data.error || ip.uploadError);
      }

      setForm((prev) => ({
        ...prev,
        item_image_url: data.url,
      }));
      return true;
    } catch (error) {
      console.error(error);
      setImageUploadError(
        error.message || ip.uploadError
      );
      return false;
    }
  }

  async function openImageLibrary() {
    setShowImageLibrary(true);
    setIsLoadingImageLibrary(true);
    setImageLibraryError("");

    try {
      const response = await fetch("/api/images");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || ip.loadError
        );
      }

      setImageLibrary(data);
    } catch (error) {
      console.error(error);
      setImageLibraryError(
        error.message || ip.loadError
      );
    } finally {
      setIsLoadingImageLibrary(false);
    }
  }

  function selectLibraryImage(image) {
    setForm((previousForm) => ({
      ...previousForm,
      item_image_url: image.url,
    }));
    setShowImageLibrary(false);
  }

  async function selectLibraryIcon(event) {
    const svg = event.currentTarget.querySelector("svg").cloneNode(true);
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    svg.setAttribute("width", "128");
    svg.setAttribute("height", "128");
    svg.setAttribute("color", "#dc2626");
    const iconFile = new File([svg.outerHTML], "product-icon.svg", {
      type: "image/svg+xml",
    });

    if (await uploadImage(iconFile)) {
      setShowIconLibrary(false);
    }
  }

  function removeImage() {
    setImageUploadError("");
    setForm((prev) => ({
      ...prev,
      item_image_url: "",
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.item_type) {
      setActiveTab("settings");
      setShowProductTypeError(true);
      return;
    }

    if (!form.item_name1) return;

    setIsSaving(true);

    const payload = {
      item_name1: form.item_name1,
      item_name2: form.item_name2,
      item_name3: form.item_name3,
      item_name4: form.item_name4,
      item_name5: form.item_name5,
      item_description1: form.item_description1,
      item_description2: form.item_description2,
      item_description3: form.item_description3,
      item_description4: form.item_description4,
      item_description5: form.item_description5,
      item_image_url: form.item_image_url,
      item_type: form.item_type,
      item_cat_id: itemSubfamilyId ? Number(itemSubfamilyId) : null,
    };

    try {
      if (!editingId) {
        const response = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error(pd.saveError);
      } else {
        const response = await fetch(`/api/products/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error(pd.saveError);
      }

      setShowModal(false);
      setEditingId(null);
      await fetchProducts();
    } catch (error) {
      console.error(error);
      alert(error.message || pd.saveError);
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteProduct(id) {
    try {
      setDeletingId(id);

      const response = await fetch(`/api/products/${id}`, { method: "DELETE" });

      if (!response.ok) throw new Error("Delete failed");

      await fetchProducts();
    } catch (err) {
      console.error(err);
      alert(pd.deleteError);
    } finally {
      setDeletingId(null);
    }
  }

  const filtered = products.filter((product) =>
    languages.some((lang) => {
      const field = `item_name${lang.lang_order}`;
      return (product[field] || "")
        .toLowerCase()
        .includes(search.toLowerCase());
    })
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const paginatedProducts = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );
  const pageWindowStart = Math.max(
    1,
    Math.min(currentPage - 2, pageCount - 4)
  );
  const pageNumbers = Array.from(
    { length: Math.min(5, pageCount) },
    (_, index) => pageWindowStart + index
  );

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="-mx-6 -mt-6">
        <Topbar title={t.sidebar.products} />
      </div>

      {/* HEADER */}
      <div className="flex items-center justify-between my-6">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={pd.search}
          className="h-11 w-72 border border-gray-300 rounded-lg px-3 focus:border-red-500 outline-none"
        />

        <button
          onClick={openCreate}
          disabled={showModal || isSaving}
          className={`h-11 px-5 rounded-lg ${showModal || isSaving ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 hover:bg-red-600 text-white"}`}
        >
          {`+ ${pd.create}`}
        </button>
      </div>

      {/* TABLE */}
      <div className="w-full bg-white border border-gray-200 rounded-2xl shadow-md overflow-hidden">
        {itemsError && (
          <p role="alert" className="p-4 text-sm text-red-600">
            {itemsError}
          </p>
        )}
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>
              <th className="p-4">ID</th>

              {languages.length > 0 ? (
                languages.map((lang) => (
                  <th key={lang.lang_id} className="p-4">
                    {lang.lang_name}
                  </th>
                ))
              ) : (
                <th className="p-4">{t.geral.crud.name}</th>
              )}

              <th className="p-4">{pd.category}</th>
              <th className="p-4 text-right">{t.geral.crud.actions}</th>
            </tr>
          </thead>

          <tbody>
            {paginatedProducts.map((product) => {
              const category = categories.find(
                (c) => c.item_subfamily_id === product.item_cat_id
              );

              return (
                <tr key={product.item_id} className="border-t border-gray-100">
                  <td className="p-4 text-gray-500">{product.item_id}</td>

                  {languages.length > 0 ? (
                    languages.map((lang) => {
                      const field = `item_name${lang.lang_order}`;
                      return (
                        <td
                          key={lang.lang_id}
                          className="p-4 font-medium text-gray-800"
                        >
                          {product[field] || "-"}
                        </td>
                      );
                    })
                  ) : (
                    <td className="p-4 font-medium text-gray-800">
                      {product.item_name1}
                    </td>
                  )}

                  <td className="p-4 text-gray-600">
                    {category?.category_name1 || "-"}
                  </td>

                  <td className="p-4 text-right flex justify-end gap-2">
                    <button
                      onClick={() => openEdit(product)}
                      className="px-3 py-1 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm"
                    >
                      {t.geral.crud.edit}
                    </button>

                    <button
                      onClick={() => deleteProduct(product.item_id)}
                      disabled={deletingId === product.item_id}
                      className={`px-3 py-1 rounded-lg text-sm ${deletingId === product.item_id ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 hover:bg-red-600 text-white"}`}
                    >
                      {deletingId === product.item_id ? t.geral.crud.deleting : t.geral.crud.delete}
                    </button>
                  </td>
                </tr>
              );
            })}
            {paginatedProducts.length === 0 && (
              <tr>
                <td
                  colSpan={Math.max(languages.length, 1) + 3}
                  className="border-t border-gray-100 p-6 text-center text-gray-500"
                >
                  {pd.empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="flex flex-col gap-3 border-t border-gray-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <TbListDetails
              aria-hidden="true"
              size={18}
              className="shrink-0 text-gray-400"
            />
            <span aria-live="polite">
              {filtered.length === 0
                ? pd.showingNone
                : pd.showing
                    .replace("{from}", (currentPage - 1) * pageSize + 1)
                    .replace("{to}", Math.min(currentPage * pageSize, filtered.length))
                    .replace("{total}", filtered.length)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="products-page-size"
              className="flex items-center gap-1.5 text-sm text-gray-700"
            >
              <TbListNumbers
                aria-hidden="true"
                size={17}
                className="text-gray-500"
              />
              {pg.perPage}
            </label>
            <select
              id="products-page-size"
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
              className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-800 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
            >
              {[15, 25, 50].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
            <span className="mx-1 hidden text-sm text-gray-500 sm:inline">
              {pg.pageOf.replace("{page}", currentPage).replace("{count}", pageCount)}
            </span>
            <div className="flex items-center gap-1" aria-label={pg.label}>
              <button
                type="button"
                onClick={() => setPage(1)}
                disabled={currentPage === 1}
                aria-label={pg.first}
                title={pg.first}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <TbChevronsLeft aria-hidden="true" size={18} />
              </button>
              <button
                type="button"
                onClick={() => setPage((currentPage) => currentPage - 1)}
                disabled={currentPage === 1}
                aria-label={pg.previous}
                title={pg.previous}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <TbChevronLeft aria-hidden="true" size={18} />
              </button>
              {pageNumbers.map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => setPage(pageNumber)}
                  aria-label={`${pg.page} ${pageNumber}`}
                  aria-current={currentPage === pageNumber ? "page" : undefined}
                  className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm font-medium ${
                    currentPage === pageNumber
                      ? "border-red-500 bg-red-500 text-white"
                      : "border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {pageNumber}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPage((currentPage) => currentPage + 1)}
                disabled={currentPage === pageCount}
                aria-label={pg.next}
                title={pg.next}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <TbChevronRight aria-hidden="true" size={18} />
              </button>
              <button
                type="button"
                onClick={() => setPage(pageCount)}
                disabled={currentPage === pageCount}
                aria-label={pg.last}
                title={pg.last}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <TbChevronsRight aria-hidden="true" size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b p-6">
              <h2 className="text-lg font-semibold">
                {editingId ? pd.edit : pd.create}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                disabled={isSaving}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <div className="border-b px-6">
              <div className="flex gap-6" role="tablist" aria-label={pd.sections}>
                {[
                  ["base", pd.namesAndDescriptions],
                  ["settings", pd.categoryTypeImage],
                ].map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    id={`item-tab-${tab}`}
                    aria-controls="item-form"
                    aria-selected={activeTab === tab}
                    onClick={() => setActiveTab(tab)}
                    className={`border-b-2 px-1 py-3 text-sm font-medium transition ${
                      activeTab === tab
                        ? "border-red-500 text-red-600"
                        : "border-transparent text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-6">
              <form
                id="item-form"
                role="tabpanel"
                aria-labelledby={`item-tab-${activeTab}`}
                noValidate
                onSubmit={handleSubmit}
                className="flex flex-col gap-6"
              >
                {activeTab === "base" ? (
                  <div>
                    <div>
                      <p className="text-sm font-semibold text-gray-600 mb-3">{t.geral.crud.names}</p>
                      {languages.length > 0 ? (
                        languages.map((language) => {
                          const field = `item_name${language.lang_order}`;
                          return (
                            <input
                              key={language.lang_id}
                              name={field}
                              value={form[field] || ""}
                              onChange={handleChange}
                              placeholder={`${t.geral.crud.name} (${language.lang_name})`}
                              className="h-11 w-full border border-gray-300 rounded-lg px-3 focus:border-red-500 outline-none mb-2"
                            />
                          );
                        })
                      ) : (
                        <input
                          name="item_name1"
                          value={form.item_name1}
                          onChange={handleChange}
                          placeholder={pd.namePlaceholder}
                          className="h-11 w-full border border-gray-300 rounded-lg px-3 focus:border-red-500 outline-none"
                        />
                      )}
                    </div>

                    <div className="mt-6">
                      <p className="text-sm font-semibold text-gray-600 mb-3">{pd.descriptions}</p>
                      {languages.length > 0 ? (
                        languages.map((language) => {
                          const field = `item_description${language.lang_order}`;
                          return (
                            <div
                              key={language.lang_id}
                              className="mb-2 flex flex-col"
                            >
                              <textarea
                                name={field}
                                value={form[field] || ""}
                                onChange={handleChange}
                                placeholder={`${t.geral.crud.description} (${language.lang_name})`}
                                maxLength={150}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:border-red-500 outline-none resize-none"
                                rows="2"
                              />
                              <CharacterCounter
                                value={form[field] || ""}
                                maxLength={150}
                              />
                            </div>
                          );
                        })
                      ) : (
                        <div className="flex flex-col">
                          <textarea
                            name="item_description1"
                            value={form.item_description1 || ""}
                            onChange={handleChange}
                            placeholder={pd.descriptionPlaceholder}
                            maxLength={150}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:border-red-500 outline-none resize-none"
                            rows="2"
                          />
                          <CharacterCounter
                            value={form.item_description1 || ""}
                            maxLength={150}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="text-sm font-semibold text-gray-600 mb-3">{pd.category}</p>
                      <select
                        value={itemSubfamilyId}
                        onChange={(e) => setItemSubfamilyId(e.target.value)}
                        className="w-full h-11 border border-gray-300 rounded-lg px-3 bg-white focus:border-red-500 outline-none"
                      >
                        <option value="">{pd.selectCategory}</option>
                        {categories.map((cat) => (
                          <option key={cat.item_subfamily_id} value={cat.item_subfamily_id}>
                            {cat.category_name1}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-gray-600 mb-3">{pd.type}</p>
                      <select
                        name="item_type"
                        value={form.item_type}
                        onChange={(e) => {
                          handleChange(e);
                          if (e.target.value) setShowProductTypeError(false);
                        }}
                        aria-invalid={showProductTypeError}
                        aria-describedby={showProductTypeError ? "product-type-error" : undefined}
                        className={`w-full h-11 border rounded-lg px-3 bg-white outline-none ${showProductTypeError ? "border-red-500 focus:border-red-500" : "border-gray-300 focus:border-red-500"}`}
                      >
                        <option value="">{pd.selectType}</option>
                        <option value="Produto">{pd.types.product}</option>
                        <option value="Serviço">{pd.types.service}</option>
                        <option value="Review">{pd.types.review}</option>
                        <option value="Informação">{pd.types.information}</option>
                        <option value="Reserva de mesa">{pd.types.tableReservation}</option>
                        <option value="Marcador">{pd.types.marker}</option>
                      </select>
                      {showProductTypeError && (
                        <p id="product-type-error" role="alert" className="mt-2 text-sm text-red-600">
                          {pd.typeRequired}
                        </p>
                      )}
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-gray-600 mb-3">{pd.image}</p>
                      <ImageUpload
                        value={form.item_image_url}
                        error={imageUploadError}
                        onUpload={uploadImage}
                        onRemove={removeImage}
                        onChooseFromLibrary={openImageLibrary}
                        onChooseIcon={() => {
                          setIconLibrarySearch("");
                          setShowIconLibrary(true);
                        }}
                      />
                    </div>

                  </>
                )}
              </form>
            </div>

            <div className="border-t p-6 flex justify-end gap-2">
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
                form="item-form"
                disabled={isSaving}
                className={`px-4 py-2 rounded-lg ${isSaving ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 hover:bg-red-600 text-white"}`}
              >
                {isSaving ? (editingId ? t.geral.buttons.saving : t.geral.crud.creating) : editingId ? t.geral.crud.save : t.geral.crud.create}
              </button>
            </div>
          </div>
        </div>
      )}

      {showImageLibrary && showModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-image-library-title"
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between gap-4 border-b border-gray-200 px-5 py-4">
              <div>
                <h2
                  id="product-image-library-title"
                  className="text-lg font-semibold text-gray-900"
                >
                  {ip.title}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {pd.pickerHint}
                </p>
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
                <p className="py-12 text-center text-sm text-gray-500">
                  {ip.empty}
                </p>
              ) : filteredLibraryImages.length === 0 ? (
                <p className="py-12 text-center text-sm text-gray-500">
                  {ip.noMatch}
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

      {showIconLibrary && showModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-icon-library-title"
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between gap-4 border-b border-gray-200 px-5 py-4">
              <div>
                <h2
                  id="product-icon-library-title"
                  className="text-lg font-semibold text-gray-900"
                >
                  {pd.iconTitle}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {pd.iconHint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIconLibrary(false)}
                aria-label={pd.closeIcons}
                className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100"
              >
                <LuX aria-hidden="true" className="h-5 w-5" />
              </button>
            </header>

            <div className="min-h-0 overflow-y-auto p-5">
              <input
                type="search"
                value={iconLibrarySearch}
                onChange={(event) => setIconLibrarySearch(event.target.value)}
                placeholder={pd.searchIcons}
                aria-label={pd.searchIcons}
                className="mb-4 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-red-500"
              />
              {imageUploadError && (
                <p role="alert" className="mb-4 text-sm text-red-600">
                  {imageUploadError}
                </p>
              )}
              {filteredProductIcons.length === 0 ? (
                <p className="py-12 text-center text-sm text-gray-500">
                  {pd.noIcons}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
                  {filteredProductIcons.map(({ name, label, Icon }) => (
                    <button
                      key={name}
                      type="button"
                      onClick={selectLibraryIcon}
                      title={`${pd.icons[name] || label} (${name})`}
                      className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white p-3 text-center text-sm text-gray-700 transition hover:border-red-400 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-400"
                    >
                      <Icon aria-hidden="true" size={30} />
                      <span className="line-clamp-2">{pd.icons[name] || label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* IMAGE UPLOAD COMPONENT */}
    </div>
  );
}

function ImageUpload({
  value,
  error,
  onUpload,
  onRemove,
  onChooseFromLibrary,
  onChooseIcon,
}) {
  const t = useTranslations();
  const pd = t.backend.products;
  const ip = t.backend.imagePicker;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition hover:bg-gray-50">
          <LuUpload aria-hidden="true" className="h-4 w-4" />
          {ip.upload}
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp,image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;

              if (file.size > 850 * 1024) {
                alert(ip.tooLarge);
                event.target.value = "";
                return;
              }

              onUpload(file);
              event.target.value = "";
            }}
          />
        </label>
        <button
          type="button"
          onClick={onChooseFromLibrary}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition hover:bg-gray-50"
        >
          <LuImage aria-hidden="true" className="h-4 w-4" />
          {ip.chooseFromLibrary}
        </button>
        <button
          type="button"
          onClick={onChooseIcon}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition hover:bg-gray-50"
        >
          <LuSparkles aria-hidden="true" className="h-4 w-4" />
          {pd.chooseIcon}
        </button>
      </div>
      <p className="text-xs text-gray-500">
        {pd.imageHint}
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {value && (
        <div
          className="
            relative
            overflow-hidden
            rounded-2xl
            border
            bg-gray-50
            w-fit
          "
        >
          <Image
            src={value}
            alt={pd.imagePreview}
            width={400}
            height={240}
            unoptimized
            className="
              max-h-48
              min-w-[250px]
              object-contain
            "
          />

          <button
            type="button"
            onClick={onRemove}
            className="
              absolute top-3 right-3
              h-8 w-8
              rounded-full
              bg-red-600
              text-white
              shadow-lg
              hover:bg-red-700
              transition
              flex items-center justify-center
            "
          >
            ✕
          </button>

          <div
            className="
              absolute bottom-0 left-0 right-0
              bg-black/50
              text-white
              text-xs
              px-3 py-2
            "
          >
            {pd.imageOrIconSelected}
          </div>
        </div>
      )}

    </div>
  );
}