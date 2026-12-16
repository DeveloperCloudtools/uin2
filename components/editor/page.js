"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useEditor, EditorContent } from "@tiptap/react";
import { NodeSelection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import BulletList from "@tiptap/extension-bullet-list";
import ListItem from "@tiptap/extension-list-item";
import OrderedList from "@tiptap/extension-ordered-list";
import {
  FiAlignJustify,
  FiAlignCenter,
  FiAlignLeft,
  FiAlignRight,
  FiEye,
} from "react-icons/fi";
import { LuImage, LuUpload, LuX } from "react-icons/lu";
import ItemModal from "@/components/items/ItemModal";
import ImageWithDelete, {
  TextAlign,
  Underline,
} from "./ImageWithDelete/page";
import ProductNode from "./ProductNode";
import { useTranslations } from "@/app/hooks/useTranslations";
import "./editor.css";

const MAX_EDITOR_IMAGE_SIZE = 850 * 1024;
const SUPPORTED_EDITOR_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function normalizeInlineImages(value) {
  if (Array.isArray(value)) {
    return value.map(normalizeInlineImages);
  }

  if (!value || typeof value !== "object") {
    return value;
  }

  const normalized = Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      key === "content" && Array.isArray(entry)
        ? entry
            .map(normalizeInlineImages)
            .flatMap((child) =>
              value.type !== "paragraph" && child?.type === "image"
                ? [{ type: "paragraph", content: [child] }]
                : [child]
            )
        : normalizeInlineImages(entry),
    ])
  );

  return normalized;
}

function collectProductIds(value, ids = []) {
  if (Array.isArray(value)) {
    value.forEach((item) => collectProductIds(item, ids));
  } else if (value && typeof value === "object") {
    if (value.type === "product" && value.attrs?.productId != null) {
      ids.push(Number(value.attrs.sourceItemId ?? value.attrs.productId));
    }

    Object.values(value).forEach((item) => collectProductIds(item, ids));
  }

  return [...new Set(ids.filter((id) => !Number.isNaN(id)))];
}

function hasIncompleteProductNode(value) {
  if (Array.isArray(value)) {
    return value.some(hasIncompleteProductNode);
  }

  if (!value || typeof value !== "object") {
    return false;
  }

  if (value.type === "product") {
    return !value.attrs?.name || value.attrs?.sourceItemId == null;
  }

  return Object.values(value).some(hasIncompleteProductNode);
}

function hydrateProductNodes(value, productsById) {
  if (Array.isArray(value)) {
    return value.map((item) => hydrateProductNodes(item, productsById));
  }

  if (!value || typeof value !== "object") {
    return value;
  }

  if (value.type === "product" && value.attrs?.productId != null) {
    const product = productsById.get(
      Number(value.attrs.sourceItemId ?? value.attrs.productId)
    );

    if (product) {
      return {
        ...value,
        attrs: {
          productId: product.outlet_item_id,
          sourceItemId: product.item_id,
          name: product.item_name1 || "Item sem nome",
          description: product.item_description1 || "",
          imageUrl: product.item_image_url || "",
          productType: product.item_type || "",
          price: product.item_price,
          order: product.order,
        },
      };
    }
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      hydrateProductNodes(entry, productsById),
    ])
  );
}

const DEFAULT_TREE_LABELS = {
  noGroup: "Sem grupo",
  noFamily: "Sem família",
  noSubfamily: "Sem subfamília",
  unnamedGroup: "Grupo sem nome",
  unnamedFamily: "Família sem nome",
  unnamedSubfamily: "Subfamília sem nome",
  unnamedItem: "Item sem nome",
};

function buildItemTree(
  groups,
  families,
  categories,
  products,
  labels = DEFAULT_TREE_LABELS
) {
  const tree = groups.map((group) => ({
    key: `group-${group.item_group_id}`,
    type: "group",
    id: Number(group.item_group_id),
    name: group.item_group_name || labels.unnamedGroup,
    children: [],
  }));
  const groupsById = new Map(
    tree.map((node) => [node.id, node])
  );
  let unassignedGroup = null;
  let unassignedFamily = null;
  let unassignedSubfamily = null;

  function getUnassignedGroup() {
    if (!unassignedGroup) {
      unassignedGroup = {
        key: "group-unassigned",
        type: "group",
        name: labels.noGroup,
        children: [],
      };
      tree.push(unassignedGroup);
    }

    return unassignedGroup;
  }

  function getUnassignedFamily() {
    if (!unassignedFamily) {
      unassignedFamily = {
        key: "family-unassigned",
        type: "family",
        name: labels.noFamily,
        children: [],
      };
      getUnassignedGroup().children.push(unassignedFamily);
    }

    return unassignedFamily;
  }

  function getUnassignedSubfamily() {
    if (!unassignedSubfamily) {
      unassignedSubfamily = {
        key: "subfamily-unassigned",
        type: "subfamily",
        name: labels.noSubfamily,
        children: [],
      };
      getUnassignedFamily().children.push(unassignedSubfamily);
    }

    return unassignedSubfamily;
  }

  const familiesById = new Map();
  families.forEach((family) => {
    const familyNode = {
      key: `family-${family.item_family_id}`,
      type: "family",
      id: Number(family.item_family_id),
      name: family.item_family_name || labels.unnamedFamily,
      children: [],
    };
    const groupNode = groupsById.get(Number(family.item_group_id));
    (groupNode || getUnassignedGroup()).children.push(familyNode);
    familiesById.set(Number(family.item_family_id), familyNode);
  });

  const subfamiliesById = new Map();
  categories.forEach((category) => {
    const subfamilyNode = {
      key: `subfamily-${category.item_subfamily_id}`,
      type: "subfamily",
      id: Number(category.item_subfamily_id),
      name: category.category_name1 || labels.unnamedSubfamily,
      children: [],
    };
    const familyNode =
      familiesById.get(Number(category.item_family_id)) ||
      getUnassignedFamily();
    familyNode.children.push(subfamilyNode);
    subfamiliesById.set(Number(category.item_subfamily_id), subfamilyNode);
  });

  products.forEach((product) => {
    const subfamilyNode =
      subfamiliesById.get(Number(product.item_cat_id)) ||
      getUnassignedSubfamily();
    subfamilyNode.children.push({
      key: `item-${product.item_id}`,
      type: "item",
      id: Number(product.item_id),
      name: product.item_name1 || labels.unnamedItem,
      product,
      children: [],
    });
  });

  function finalizeNode(node) {
    node.children.sort((first, second) =>
      first.name.localeCompare(second.name, "pt")
    );
    node.productIds =
      node.type === "item"
        ? [Number(node.product.item_id)]
        : node.children.flatMap(finalizeNode);
    return node.productIds;
  }

  tree.sort((first, second) => first.name.localeCompare(second.name, "pt"));
  tree.forEach(finalizeNode);
  return tree;
}

function filterItemTree(node, filters) {
  const selectedId = filters[`${node.type}Id`];
  if (selectedId && node.type !== "item" && node.id !== Number(selectedId)) {
    return null;
  }

  if (node.type === "item") {
    const matchesSearch = node.name.toLowerCase().includes(filters.search);
    const matchesType =
      !filters.itemType || node.product.item_type === filters.itemType;
    return matchesSearch && matchesType ? node : null;
  }

  const children = node.children
    .map((child) => filterItemTree(child, filters))
    .filter(Boolean);

  if (children.length === 0) return null;

  return {
    ...node,
    children,
    productIds: children.flatMap((child) => child.productIds),
  };
}

function ItemTreeNode({
  node,
  depth,
  selectedIds,
  expandedNodeIds,
  forceExpanded,
  onToggleSelection,
  onToggleExpanded,
}) {
  const t = useTranslations();
  const ed = t.backend.editor;
  const productIds = node.productIds;
  const selectedCount = productIds.filter((id) => selectedIds.has(id)).length;
  const isSelected = productIds.length > 0 && selectedCount === productIds.length;
  const isPartiallySelected = selectedCount > 0 && !isSelected;
  const isExpanded = forceExpanded || expandedNodeIds.has(node.key);
  const hasChildren = node.children.length > 0;

  return (
    <li
      role="treeitem"
      aria-expanded={hasChildren ? isExpanded : undefined}
      aria-selected={isSelected}
    >
      <div
        className="flex min-h-10 items-center gap-2 rounded-lg pr-3 hover:bg-gray-50"
        style={{ paddingLeft: `${depth * 18 + 8}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggleExpanded(node.key)}
            aria-label={`${isExpanded ? ed.collapse : ed.expand} ${node.name}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-gray-500 hover:bg-gray-200"
          >
            {isExpanded ? "▾" : "▸"}
          </button>
        ) : (
          <span className="h-7 w-7 shrink-0" />
        )}

        <input
          type="checkbox"
          checked={isSelected}
          disabled={productIds.length === 0}
          ref={(element) => {
            if (element) element.indeterminate = isPartiallySelected;
          }}
          onChange={() => onToggleSelection(productIds)}
          aria-label={`${ed.select} ${node.name}`}
          className="h-4 w-4 shrink-0 accent-blue-600"
        />
        <button
          type="button"
          onClick={() =>
            hasChildren ? onToggleExpanded(node.key) : onToggleSelection(productIds)
          }
          className={`min-w-0 flex-1 truncate text-left text-sm ${
            node.type === "item"
              ? "text-gray-700"
              : "font-medium text-gray-800"
          }`}
        >
          {node.name}
        </button>
        {node.type !== "item" && (
          <span className="shrink-0 text-xs text-gray-400">
            {productIds.length}
          </span>
        )}
      </div>

      {hasChildren && isExpanded && (
        <ul role="group">
          {node.children.map((child) => (
            <ItemTreeNode
              key={child.key}
              node={child}
              depth={depth + 1}
              selectedIds={selectedIds}
              expandedNodeIds={expandedNodeIds}
              forceExpanded={forceExpanded}
              onToggleSelection={onToggleSelection}
              onToggleExpanded={onToggleExpanded}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function Editor({
  value,
  onChange,
  outletId,
  previewTitle,
  previewItems = [],
}) {
  const t = useTranslations();
  const ed = t.backend.editor;
  const ip = t.backend.imagePicker;
  const resolvedPreviewTitle = previewTitle ?? t.backend.content.title;
  // As extensões do TipTap são criadas uma vez; leem os textos atuais através desta ref
  const editorLabelsRef = useRef(null);
  editorLabelsRef.current = {
    placeholder: ed.placeholder,
    productNode: t.productNode,
    image: ed.imageNode,
  };
  const [selectedPos, setSelectedPos] = useState(null);
  const [squareImages, setSquareImages] = useState(() =>
    Boolean(value && typeof value === "object" && value.squareImages)
  );
  const [toolbarPos, setToolbarPos] = useState({ top: 0, left: 0 });
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [bannerFile, setBannerFile] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [imageWidthDraft, setImageWidthDraft] = useState("");
  const [imageSizeModal, setImageSizeModal] = useState(null);
  const [bannerUrl, setBannerUrl] = useState(
    value && typeof value === "object" ? value.banner_url || "" : ""
  );
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [bannerError, setBannerError] = useState("");
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [imageUploadStatus, setImageUploadStatus] = useState("");
  const [imageUploadError, setImageUploadError] = useState("");
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageModalView, setImageModalView] = useState("options");
  const [isImageDragOver, setIsImageDragOver] = useState(false);
  const [imageGallery, setImageGallery] = useState([]);
  const [imageGallerySearch, setImageGallerySearch] = useState("");
  const [isLoadingImageGallery, setIsLoadingImageGallery] = useState(false);
  const [imageGalleryError, setImageGalleryError] = useState("");
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [draftProductIds, setDraftProductIds] = useState([]);
  const [categories, setCategories] = useState([]);
  const [families, setFamilies] = useState([]);
  const [groups, setGroups] = useState([]);
  const [productSearch, setProductSearch] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [selectedFamilyId, setSelectedFamilyId] = useState("");
  const [selectedSubfamilyId, setSelectedSubfamilyId] = useState("");
  const [selectedItemType, setSelectedItemType] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [expandedNodeIds, setExpandedNodeIds] = useState(new Set());
  const [itemTreeLoading, setItemTreeLoading] = useState(true);
  const [itemTreeError, setItemTreeError] = useState("");
  const [editingProductId, setEditingProductId] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productEditError, setProductEditError] = useState("");
  const [isLoadingProductEdit, setIsLoadingProductEdit] = useState(false);
  const bannerUrlRef = useRef(bannerUrl);
  const bannerFileInputRef = useRef(null);
  const editorImageInputRef = useRef(null);
  const squareImagesRef = useRef(squareImages);
  const editorRef = useRef(null);

  useEffect(() => {
    const nextBannerUrl =
      value && typeof value === "object" ? value.banner_url || "" : "";
    bannerUrlRef.current = nextBannerUrl;
    setBannerUrl(nextBannerUrl);
    const nextSquareImages = Boolean(
      value && typeof value === "object" && value.squareImages
    );
    squareImagesRef.current = nextSquareImages;
    setSquareImages(nextSquareImages);
  }, [value]);

  useEffect(() => {
    async function fetchItemTreeData() {
      try {
        const endpoints = [
          "/api/productGroups",
          "/api/productFamilies",
          "/api/productCategories",
          "/api/products",
        ];
        const responses = await Promise.all(
          endpoints.map(async (endpoint) => {
            const response = await fetch(endpoint);
            if (!response.ok) {
              throw new Error(
                `${ed.errors.loadEndpoint.replace("{endpoint}", endpoint)} (${response.status})`
              );
            }
            return response.json();
          })
        );

        if (responses.some((data) => !Array.isArray(data))) {
          throw new Error(ed.errors.invalidTree);
        }

        const [loadedGroups, loadedFamilies, loadedCategories, loadedProducts] =
          responses;
        setGroups(loadedGroups);
        setFamilies(loadedFamilies);
        setCategories(loadedCategories);
        setProducts(loadedProducts);
        setItemTreeError("");
      } catch (err) {
        console.error("Failed to load item structure", err);
        setItemTreeError(ed.errors.loadTree);
      } finally {
        setItemTreeLoading(false);
      }
    }

    fetchItemTreeData();
  }, []);

  const ensureOutletItem = useCallback(async (itemId) => {
    const normalizedOutletId = Number(outletId);
    if (!Number.isSafeInteger(normalizedOutletId) || normalizedOutletId <= 0) {
      throw new Error(ed.errors.outletRequired);
    }

    const response = await fetch("/api/outlet-items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        outlet_id: normalizedOutletId,
        item_id: Number(itemId),
      }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(result?.error || ed.errors.saveOutletItem);
    }
    return result;
  }, [outletId]);

  useEffect(() => {
    if (editingProductId === null) return;

    let cancelled = false;
    setEditingProduct(null);
    setProductEditError("");
    setIsLoadingProductEdit(true);

    async function fetchProduct() {
      try {
        const response = await fetch(`/api/outlet-items/${editingProductId}`);
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(result?.error || ed.errors.loadProduct);
        }
        if (!result || Number(result.outlet_item_id) !== editingProductId) {
          throw new Error(ed.errors.invalidProduct);
        }
        if (!cancelled) setEditingProduct(result);
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          setProductEditError(
            error.message || ed.errors.loadProduct
          );
        }
      } finally {
        if (!cancelled) setIsLoadingProductEdit(false);
      }
    }

    fetchProduct();
    return () => {
      cancelled = true;
    };
  }, [editingProductId]);

  const resolveSelectedProducts = useCallback(async (ids) => {
    const normalizedIds = (ids || [])
      .map((id) => {
        const parsedId = Number(id);
        return Number.isNaN(parsedId) ? null : parsedId;
      })
      .filter(Boolean);

    if (normalizedIds.length === 0) {
      return [];
    }

    try {
      const resolvedProducts = await Promise.all(
        normalizedIds.map(async (id) => {
          const res = await fetch(`/api/products/${id}`);
          if (!res.ok) {
            throw new Error(ed.errors.loadItem.replace("{id}", id));
          }
          const item = await res.json();
          const outletItem = await ensureOutletItem(item.item_id);
          return {
            ...outletItem,
            item_image_url:
              outletItem.item_image_url || item.item_image_url || "",
          };
        })
      );

      return resolvedProducts;
    } catch (err) {
      console.error("Failed to load selected products", err);
      return [];
    }
  }, [ensureOutletItem]);

  const initialEditorContent =
    value && typeof value === "object" && value.editor
      ? normalizeInlineImages(value.editor)
      : normalizeInlineImages(value || "<p></p>");

  const editor = useEditor({
    editorProps: {
      handleClick(view, event) {
        const target = event.target;

        if (!(target instanceof HTMLElement)) return false;

        const img = target.closest("img");
        if (!img) {
          setSelectedPos(null);
          return false;
        }

        const pos = view.posAtDOM(img, 0);
        if (pos == null || pos < 0) return false;

        const node = view.state.doc.nodeAt(pos);
        if (!node || node.type.name !== "image") return false;

        const coords = view.coordsAtPos(pos);

        view.dispatch(
          view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos))
        );
        setSelectedPos(pos);
        setToolbarPos({
          top: coords.top + 30,
          left: coords.left,
        });

        return true;
      },
    },

    extensions: [
      StarterKit.configure({
        bulletList: false,
        orderedList: false,
        listItem: false,
      }),
      BulletList,
      OrderedList,
      ListItem,
      ImageWithDelete.configure({
        inline: true,
        getLabels: () => editorLabelsRef.current?.image,
        onImageEdit: (position, dimensions) =>
          setImageSizeModal(() => {
            const width = dimensions.width || "";
            const height = dimensions.height || "";
            const ratio = width && height ? width / height : 1;
            return {
              position,
              width: String(width),
              height: String(height),
              keepRatio: true,
              ratio: Number.isFinite(ratio) && ratio > 0 ? ratio : 1,
            };
          }),
      }),
      TextAlign,
      Underline,
      ProductNode.configure({
        getLabels: () => editorLabelsRef.current?.productNode,
        onProductEdit: (productId, sourceItemId) =>
          openProductForEdit(productId, sourceItemId),
      }),
      Placeholder.configure({
        placeholder: () => editorLabelsRef.current?.placeholder || "",
      }),
    ],

    // 👉 Só define conteúdo inicial
    content: initialEditorContent,

    immediatelyRender: false,

    onUpdate: ({ editor }) => {
      const productNodes = editor.state.doc.content.content.filter(
        (node) => node.type.name === "product"
      );
      const editorProductIds = productNodes.map(
        (node) => node.attrs.sourceItemId ?? node.attrs.productId
      );

      setSelectedProductIds(editorProductIds);
      onChange?.({
        editor: editor.getJSON(),
        selectedProducts: productNodes.map((node) => node.attrs.productId),
        banner_url: bannerUrlRef.current,
        squareImages: squareImagesRef.current,
      });
    },
  });
  editorRef.current = editor;

  useEffect(() => {
    const node =
      selectedPos === null ? null : editor?.state.doc.nodeAt(selectedPos);
    setImageWidthDraft(
      node?.type.name === "image" && node.attrs.width
        ? String(node.attrs.width)
        : ""
    );
  }, [editor, selectedPos]);

  useEffect(() => {
    if (!editor) return;

    const rawValue = value;
    const rawContentValue =
      rawValue && typeof rawValue === "object" && rawValue.editor
        ? rawValue.editor
        : rawValue || "<p></p>";
    const contentValue = normalizeInlineImages(rawContentValue);

    const currentContentString =
      typeof contentValue === "string"
        ? editor.getHTML()
        : JSON.stringify(editor.getJSON());
    const nextContentString =
      typeof contentValue === "string" ? contentValue : JSON.stringify(contentValue);

    if (nextContentString !== currentContentString) {
      editor.commands.setContent(contentValue, false);
    }

    const productIds = collectProductIds(contentValue);
    setSelectedProductIds(productIds);

    if (productIds.length === 0 || !hasIncompleteProductNode(contentValue)) {
      return;
    }

    let cancelled = false;

    resolveSelectedProducts(productIds).then((resolvedProducts) => {
      if (cancelled || resolvedProducts.length === 0) return;

      const productsById = new Map(
        resolvedProducts.map((product) => [Number(product.item_id), product])
      );

      const currentContent = editor.getJSON();
      const hydratedContent = hydrateProductNodes(
        currentContent,
        productsById
      );
      editor.commands.setContent(hydratedContent, false);
      const updatedContent = editor.getJSON();
      const hydratedProductNodes = (updatedContent.content || []).filter(
        (node) => node.type === "product"
      );
      onChange?.({
        editor: updatedContent,
        selectedProducts: hydratedProductNodes.map(
          (node) => node.attrs.productId
        ),
        banner_url: bannerUrlRef.current,
        squareImages: squareImagesRef.current,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [editor, onChange, resolveSelectedProducts, value]);

  useEffect(() => {
    if (!productModalOpen) return;
    setDraftProductIds(selectedProductIds);
  }, [productModalOpen, selectedProductIds]);
  // removed effect that emitted onChange on selectedProducts changes to avoid cycles

  if (!editor) {
    return (
      <div className="h-[70vh] flex items-center justify-center text-gray-400 border rounded-lg">
        {ed.loading}
      </div>
    );
  }

  function removeImage() {
    if (selectedPos == null) return;

    const node = editor.state.doc.nodeAt(selectedPos);
    if (!node) return;

    editor
      .chain()
      .focus()
      .deleteRange({
        from: selectedPos,
        to: selectedPos + node.nodeSize,
      })
      .run();

    setSelectedPos(null);
  }

  function resizeSelectedImage(width) {
    if (selectedPos == null) return;

    const node = editor.state.doc.nodeAt(selectedPos);
    if (!node || node.type.name !== "image") return;

    const transaction = editor.state.tr.setNodeMarkup(selectedPos, undefined, {
      ...node.attrs,
      width: width || null,
    });
    editor.view.dispatch(transaction);
  }

  function saveImageDimensions() {
    if (!imageSizeModal) return;

    const width = Number(imageSizeModal.width);
    const height = Number(imageSizeModal.height);
    if (
      !Number.isInteger(width) ||
      width < 1 ||
      width > 10000 ||
      !Number.isInteger(height) ||
      height < 1 ||
      height > 10000
    ) {
      return;
    }

    const node = editor.state.doc.nodeAt(imageSizeModal.position);
    if (!node || node.type.name !== "image") {
      setImageSizeModal(null);
      return;
    }

    editor.view.dispatch(
      editor.state.tr.setNodeMarkup(imageSizeModal.position, undefined, {
        ...node.attrs,
        width,
        height,
      })
    );
    setImageSizeModal(null);
  }

  function applyTextAlign(textAlign) {
    if (selectedPos !== null) {
      const resolvedPosition = editor.state.doc.resolve(selectedPos);
      const parent = resolvedPosition.parent;
      if (parent.type.name === "paragraph" || parent.type.name === "heading") {
        const parentPosition =
          selectedPos - resolvedPosition.parentOffset - 1;
        editor.view.dispatch(
          editor.state.tr.setNodeMarkup(parentPosition, undefined, {
            ...parent.attrs,
            textAlign,
          })
        );
        editor.view.focus();
        return;
      }
    }

    editor.chain().focus().setTextAlign(textAlign).run();
  }

  function insertEditorImages(imageUrls) {
    const images = imageUrls.map((url) => ({
      type: "image",
      attrs: { src: url },
    }));
    const inserted = editor
      .chain()
      .focus()
      .insertContent([...images, { type: "hardBreak" }])
      .run();

    if (!inserted) {
      throw new Error(ed.errors.insertImages);
    }
  }

  async function uploadEditorImages(files) {
    if (files.length === 0) return;

    setShowImageModal(false);
    setImageModalView("options");
    setIsUploadingImages(true);
    setImageUploadStatus("");
    setImageUploadError("");

    const images = [];
    const failures = [];
    const validFiles = files.filter((file) => {
      if (!SUPPORTED_EDITOR_IMAGE_TYPES.has(file.type.toLowerCase())) {
        failures.push(
          `${file.name}: ${ed.errors.unsupportedFormat}`
        );
        return false;
      }

      if (file.size > MAX_EDITOR_IMAGE_SIZE) {
        failures.push(`${file.name}: ${ed.errors.tooLarge}`);
        return false;
      }

      return true;
    });

    try {
      for (let index = 0; index < validFiles.length; index += 1) {
        const file = validFiles[index];
        setImageUploadStatus(
          ed.uploadingImage
            .replace("{index}", index + 1)
            .replace("{total}", validFiles.length)
        );

        try {
          const formData = new FormData();
          formData.append("file", file);

          const response = await fetch("/api/upload", {
            method: "POST",
            body: formData,
          });
          const data = await response.json().catch(() => null);

          if (!response.ok || !data?.url) {
            throw new Error(data?.error || ed.errors.uploadFailed);
          }

          images.push(data.url);
        } catch (uploadError) {
          console.error(uploadError);
          failures.push(
            `${file.name}: ${uploadError.message || ed.errors.uploadFailed}`
          );
        }
      }

      if (images.length > 0) {
        insertEditorImages(images);
      }

      if (failures.length > 0) {
        setImageUploadStatus(
          ed.imagesInserted
            .replace("{count}", images.length)
            .replace("{total}", files.length)
        );
        setImageUploadError(failures.join(" "));
      } else {
        setImageUploadStatus(
          `${images.length} ${
            images.length === 1 ? "imagem inserida" : "imagens inseridas"
          } no editor com sucesso.`
        );
      }
    } catch (uploadError) {
      console.error(uploadError);
      setImageUploadError(
        uploadError.message || ed.errors.uploadImages
      );
    } finally {
      setIsUploadingImages(false);
    }
  }

  async function openImageGallery() {
    setImageModalView("gallery");
    setIsLoadingImageGallery(true);
    setImageGalleryError("");
    setImageGallerySearch("");

    try {
      const response = await fetch("/api/images");
      const data = await response.json().catch(() => null);

      if (!response.ok || !Array.isArray(data)) {
        throw new Error(
          data?.error || ed.errors.loadGallery
        );
      }

      setImageGallery(data);
    } catch (error) {
      console.error(error);
      setImageGalleryError(
        error.message || ed.errors.loadGallery
      );
    } finally {
      setIsLoadingImageGallery(false);
    }
  }

  function insertGalleryImage(image) {
    if (!image?.url) {
      setImageGalleryError(ed.errors.invalidImageUrl);
      return;
    }

    try {
      insertEditorImages([image.url]);
      setImageUploadStatus(ed.galleryImageInserted);
      setImageUploadError("");
      setShowImageModal(false);
    } catch (error) {
      console.error(error);
      setImageGalleryError(
        error.message || ed.errors.insertImage
      );
    }
  }

  async function uploadBanner() {
    if (!bannerFile) return;

    setIsUploadingBanner(true);
    setBannerError("");

    try {
      const formData = new FormData();
      formData.append("file", bannerFile);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok || !data.url) {
        throw new Error(data.error || ed.errors.uploadBanner);
      }

      bannerUrlRef.current = data.url;
      setBannerUrl(data.url);
      onChange?.({
        editor: editor.getJSON(),
        selectedProducts: editor.state.doc.content.content
          .filter((node) => node.type.name === "product")
          .map((node) => node.attrs.productId),
        banner_url: data.url,
        squareImages: squareImagesRef.current,
      });
      setBannerFile(null);
      setBannerModalOpen(false);
    } catch (error) {
      console.error("Erro ao carregar banner:", error);
      setBannerError(error.message || ed.errors.uploadBanner);
    } finally {
      setIsUploadingBanner(false);
    }
  }

  function removeBanner() {
    bannerUrlRef.current = "";
    setBannerUrl("");
    setBannerFile(null);
    setBannerError("");
    if (bannerFileInputRef.current) {
      bannerFileInputRef.current.value = "";
    }

    onChange?.({
      editor: editor.getJSON(),
      selectedProducts: editor.state.doc.content.content
        .filter((node) => node.type.name === "product")
        .map((node) => node.attrs.productId),
      banner_url: "",
      squareImages: squareImagesRef.current,
    });
  }

  async function openProductForEdit(productId, sourceItemId) {
    try {
      let outletItemId = Number(productId);
      if (sourceItemId == null) {
        const snapshot = await ensureOutletItem(productId);
        outletItemId = Number(snapshot.outlet_item_id);

        const currentEditor = editorRef.current;
        if (currentEditor && !currentEditor.isDestroyed) {
          const transaction = currentEditor.state.tr;
          currentEditor.state.doc.descendants((node, position) => {
            if (
              node.type.name === "product" &&
              Number(node.attrs.productId) === Number(productId) &&
              node.attrs.sourceItemId == null
            ) {
              transaction.setNodeMarkup(position, undefined, {
                ...node.attrs,
                productId: snapshot.outlet_item_id,
                sourceItemId: snapshot.item_id,
              });
            }
          });
          if (transaction.docChanged) currentEditor.view.dispatch(transaction);
        }
      }

      setEditingProductId(outletItemId);
    } catch (error) {
      console.error(error);
      window.alert(error.message || ed.errors.openItem);
    }
  }

  async function saveEditedProduct(item) {
    const response = await fetch(
      `/api/outlet-items/${editingProduct.outlet_item_id}`,
      {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        item_name1: item.item_name1,
        item_description1: item.item_description1,
        item_price: item.item_price,
        item_vat: item.item_vat,
        ...(editingProduct.item_type === "Serviço"
          ? {
              item_duration: item.item_duration,
              schedule_id: item.schedule_id,
            }
          : {}),
        takeaway_order: item.takeaway_order,
        cart: item.cart,
        order: item.order,
        sendStaychat: item.sendStaychat,
        checkin: item.checkin,
        campaigns: item.campaigns,
        campaignIds: item.campaignIds,
      }),
      }
    );
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(result?.error || ed.errors.saveProduct);
    }

    const currentEditor = editorRef.current;
    if (currentEditor && !currentEditor.isDestroyed) {
      const transaction = currentEditor.state.tr;
      currentEditor.state.doc.descendants((node, position) => {
        if (
          node.type.name !== "product" ||
          Number(node.attrs.productId) !== Number(result.outlet_item_id)
        ) {
          return;
        }

        transaction.setNodeMarkup(position, undefined, {
          ...node.attrs,
          productId: result.outlet_item_id,
          sourceItemId: result.item_id,
          name: result.item_name1 || "Item sem nome",
          description: result.item_description1 || "",
          imageUrl: result.item_image_url || node.attrs.imageUrl || "",
          productType: result.item_type || "",
          price: result.item_price,
          order: result.order,
          isConfigured: true,
        });
      });
      if (transaction.docChanged) currentEditor.view.dispatch(transaction);
    }

    setEditingProductId(null);
    setEditingProduct(null);
  }

  function toggleNodeSelection(productIds) {
    setDraftProductIds((current) => {
      const currentIds = new Set(current.map(Number));
      const shouldDeselect = productIds.every((id) => currentIds.has(id));

      productIds.forEach((id) => {
        if (shouldDeselect) {
          currentIds.delete(id);
        } else {
          currentIds.add(id);
        }
      });

      return [...currentIds];
    });
  }

  function toggleNodeExpanded(nodeId) {
    setExpandedNodeIds((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }

  function getEditorProductIds() {
    return editor.state.doc.content.content
      .filter((node) => node.type.name === "product")
      .map((node) => node.attrs.sourceItemId ?? node.attrs.productId);
  }

  async function addSelectedProducts() {
    const editorProductIds = getEditorProductIds();
    const editorProductIdSet = new Set(editorProductIds.map(Number));
    const newProductIds = draftProductIds.filter((productId) =>
      !editorProductIdSet.has(Number(productId))
    );

    if (newProductIds.length === 0) {
      setDraftProductIds([]);
      setProductModalOpen(false);
      return;
    }

    let productsToInsert;
    try {
      productsToInsert = await Promise.all(
        newProductIds
          .map((productId) =>
            products.find(
              (product) => Number(product.item_id) === Number(productId)
            )
          )
          .filter(Boolean)
          .map(async (product) => {
            const outletItem = await ensureOutletItem(product.item_id);
            return {
              ...outletItem,
              item_image_url:
                outletItem.item_image_url || product.item_image_url || "",
            };
          })
      );
    } catch (error) {
      console.error(error);
      alert(error.message || ed.errors.addItems);
      return;
    }

    editor
      .chain()
      .focus()
      .insertContentAt(
        editor.state.doc.content.size,
        productsToInsert.map((product) => ({
          type: "product",
          attrs: {
            productId: product.outlet_item_id,
            sourceItemId: product.item_id,
            name: product.item_name1 || "Item sem nome",
            description: product.item_description1 || "",
            imageUrl: product.item_image_url || "",
            productType: product.item_type || "",
            price: product.item_price,
            order: product.order,
            isConfigured: false,
          },
        }))
      )
      .run();

    const nextProductIds = [...editorProductIds, ...newProductIds];
    setSelectedProductIds(nextProductIds);

    setDraftProductIds([]);
    setProductModalOpen(false);
  }

  const itemTree = buildItemTree(groups, families, categories, products, ed.tree);
  const normalizedSearch = productSearch.trim().toLowerCase();
  const treeFilters = {
    search: normalizedSearch,
    groupId: selectedGroupId,
    familyId: selectedFamilyId,
    subfamilyId: selectedSubfamilyId,
    itemType: selectedItemType,
  };
  const visibleItemTree = normalizedSearch
    || selectedGroupId
    || selectedFamilyId
    || selectedSubfamilyId
    || selectedItemType
    ? itemTree.map((node) => filterItemTree(node, treeFilters)).filter(Boolean)
    : itemTree;
  const availableFamilies = selectedGroupId
    ? families.filter(
        (family) => Number(family.item_group_id) === Number(selectedGroupId)
      )
    : families;
  const availableSubfamilies = selectedFamilyId
    ? categories.filter(
        (category) =>
          Number(category.item_family_id) === Number(selectedFamilyId)
      )
    : selectedGroupId
      ? categories.filter((category) =>
          availableFamilies.some(
            (family) =>
              Number(family.item_family_id) ===
              Number(category.item_family_id)
          )
        )
      : categories;
  const availableItemTypes = [
    ...new Set(products.map((product) => product.item_type).filter(Boolean)),
  ].sort((first, second) => first.localeCompare(second, "pt"));
  const hasActiveFilters = Boolean(
    selectedGroupId ||
      selectedFamilyId ||
      selectedSubfamilyId ||
      selectedItemType
  );
  const clearItemFilters = () => {
    setSelectedGroupId("");
    setSelectedFamilyId("");
    setSelectedSubfamilyId("");
    setSelectedItemType("");
  };
  const draftProductIdSet = new Set(draftProductIds.map(Number));

  const hasNewDraftProducts = draftProductIds.some(
    (id) => !selectedProductIds.map(Number).includes(Number(id))
  );
  const selectedImage =
    selectedPos === null ? null : editor.state.doc.nodeAt(selectedPos);
  const selectedImageAlignment =
    selectedImage?.type.name === "image"
      ? editor.state.doc.resolve(selectedPos).parent.attrs.textAlign
      : null;
  const editorHtml = editor.getHTML();
  const filteredImageGallery = imageGallery.filter((image) =>
    (image.key.split("/").pop() || image.key)
      .toLowerCase()
      .includes(imageGallerySearch.trim().toLowerCase())
  );

  return (
    <div
      className={`content-editor relative flex h-full flex-col overflow-hidden bg-white${squareImages ? " is-square-images" : ""}`}
    >
      {/* TOOLBAR */}
      <div className="sticky top-0 z-40 flex flex-wrap items-center gap-2 border-b border-gray-200 bg-white px-4 py-2">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          aria-label={ed.toolbar.bold}
          aria-pressed={editor.isActive("bold")}
          className={`editor-toolbar-button font-bold ${editor.isActive("bold") ? "is-active" : ""}`}
        >
          B
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          aria-label={ed.toolbar.italic}
          aria-pressed={editor.isActive("italic")}
          className={`editor-toolbar-button italic ${editor.isActive("italic") ? "is-active" : ""}`}
        >
          I
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleMark("underline").run()}
          aria-label={ed.toolbar.underline}
          aria-pressed={editor.isActive("underline")}
          className={`editor-toolbar-button underline ${editor.isActive("underline") ? "is-active" : ""}`}
        >
          U
        </button>

        <button
          type="button"
          onClick={() => applyTextAlign("left")}
          aria-label={ed.toolbar.alignLeft}
          title={ed.toolbar.alignLeft}
          className={`editor-toolbar-button ${editor.isActive("paragraph", { textAlign: "left" }) || editor.isActive("heading", { textAlign: "left" }) || selectedImageAlignment === "left" ? "is-active" : ""}`}
        >
          <FiAlignLeft aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => applyTextAlign("center")}
          aria-label={ed.toolbar.alignCenter}
          title={ed.toolbar.alignCenter}
          className={`editor-toolbar-button ${editor.isActive("paragraph", { textAlign: "center" }) || editor.isActive("heading", { textAlign: "center" }) || selectedImageAlignment === "center" ? "is-active" : ""}`}
        >
          <FiAlignCenter aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => applyTextAlign("right")}
          aria-label={ed.toolbar.alignRight}
          title={ed.toolbar.alignRight}
          className={`editor-toolbar-button ${editor.isActive("paragraph", { textAlign: "right" }) || editor.isActive("heading", { textAlign: "right" }) || selectedImageAlignment === "right" ? "is-active" : ""}`}
        >
          <FiAlignRight aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => applyTextAlign("justify")}
          aria-label={ed.toolbar.justify}
          title={ed.toolbar.justify}
          className={`editor-toolbar-button ${editor.isActive("paragraph", { textAlign: "justify" }) || editor.isActive("heading", { textAlign: "justify" }) || selectedImageAlignment === "justify" ? "is-active" : ""}`}
        >
          <FiAlignJustify aria-hidden="true" />
        </button>

        <label className="flex items-center gap-2 px-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={squareImages}
            onChange={(event) => {
              const nextSquareImages = event.target.checked;
              squareImagesRef.current = nextSquareImages;
              setSquareImages(nextSquareImages);
              onChange?.({
                editor: editor.getJSON(),
                selectedProducts: editor.state.doc.content.content
                  .filter((node) => node.type.name === "product")
                  .map((node) => node.attrs.productId),
                banner_url: bannerUrlRef.current,
                squareImages: nextSquareImages,
              });
            }}
            aria-label={ed.toolbar.squareImages}
            className="h-4 w-4 accent-blue-600"
          />
          {ed.toolbar.squareImages}
        </label>

        <input
          ref={editorImageInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          multiple
          disabled={isUploadingImages}
          className="hidden"
          id="image-upload"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files || []);
            event.currentTarget.value = "";
            uploadEditorImages(files);
          }}
        />

        <button
          type="button"
          onClick={() => {
            setImageModalView("options");
            setImageGalleryError("");
            setShowImageModal(true);
          }}
          disabled={isUploadingImages}
          className={`editor-toolbar-action editor-toolbar-upload ${isUploadingImages ? "cursor-wait opacity-60" : ""}`}
        >
          🖼 Imagens
        </button>
        {imageUploadStatus && (
          <span role="status" className="text-sm text-gray-600">
            {imageUploadStatus}
          </span>
        )}
        {imageUploadError && (
          <span role="alert" className="basis-full text-sm text-red-600">
            {imageUploadError}
          </span>
        )}

        <button
          type="button"
          onClick={() => {
            setBannerError("");
            setBannerModalOpen(true);
          }}
          className="editor-toolbar-action editor-toolbar-banner"
        >
          {bannerUrl ? ed.banner.edit : ed.banner.add}
        </button>

        <button
          type="button"
          onClick={() => setProductModalOpen(true)}
          className="editor-toolbar-action editor-toolbar-products"
        >
          🛒 Adicionar itens
        </button>

        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="editor-toolbar-preview ml-auto"
        >
          <FiEye aria-hidden="true" />
          {ed.preview}
        </button>
      </div>

      {showImageModal && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowImageModal(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="editor-image-modal-title"
            className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between gap-4 border-b border-gray-200 px-5 py-4">
              <div>
                <h2
                  id="editor-image-modal-title"
                  className="text-lg font-semibold text-gray-900"
                >
                  {ed.images.title}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {imageModalView === "options"
                    ? ed.images.chooseHow
                    : ed.images.selectOne}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImageModal(false)}
                aria-label={ed.images.close}
                className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100"
              >
                <LuX aria-hidden="true" className="h-5 w-5" />
              </button>
            </header>

            {imageModalView === "options" ? (
              <div className="grid gap-4 p-5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => editorImageInputRef.current?.click()}
                  onDragEnter={(event) => {
                    if (Array.from(event.dataTransfer.types).includes("Files")) {
                      event.preventDefault();
                      setIsImageDragOver(true);
                    }
                  }}
                  onDragOver={(event) => {
                    if (Array.from(event.dataTransfer.types).includes("Files")) {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "copy";
                      setIsImageDragOver(true);
                    }
                  }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) {
                      setIsImageDragOver(false);
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setIsImageDragOver(false);
                    uploadEditorImages(Array.from(event.dataTransfer.files || []));
                  }}
                  disabled={isUploadingImages}
                  className={`flex min-h-40 flex-col items-center justify-center rounded-xl border p-6 text-center transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    isImageDragOver
                      ? "border-red-500 bg-red-50 ring-2 ring-red-200"
                      : "border-gray-200 hover:border-red-400 hover:bg-red-50"
                  }`}
                >
                  <LuUpload
                    aria-hidden="true"
                    className="mb-3 h-8 w-8 text-red-500"
                  />
                  <span className="font-medium text-gray-900">
                    {ed.images.upload}
                  </span>
                  <span className="mt-1 text-sm text-gray-500">
                    {isImageDragOver
                      ? ed.images.drop
                      : ed.images.dragHint}
                  </span>
                  <span className="mt-2 text-xs text-gray-500">
                    {ed.images.formats}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={openImageGallery}
                  className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-gray-200 p-6 text-center transition hover:border-red-400 hover:bg-red-50"
                >
                  <LuImage
                    aria-hidden="true"
                    className="mb-3 h-8 w-8 text-red-500"
                  />
                  <span className="font-medium text-gray-900">
                    {ed.images.fromGallery}
                  </span>
                  <span className="mt-1 text-sm text-gray-500">
                    {ed.images.fromGalleryHint}
                  </span>
                </button>
              </div>
            ) : (
              <div className="min-h-0 overflow-y-auto p-5">
                <button
                  type="button"
                  onClick={() => setImageModalView("options")}
                  className="mb-4 text-sm font-medium text-gray-600 hover:text-gray-900"
                >
                  ← Voltar às opções
                </button>
                <input
                  type="search"
                  value={imageGallerySearch}
                  onChange={(event) => setImageGallerySearch(event.target.value)}
                  placeholder={ip.search}
                  aria-label={ed.images.searchGallery}
                  className="mb-4 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-red-500"
                />

                {imageGalleryError ? (
                  <p role="alert" className="py-12 text-center text-sm text-red-600">
                    {imageGalleryError}
                  </p>
                ) : isLoadingImageGallery ? (
                  <p className="py-12 text-center text-sm text-gray-500">
                    {t.backend.imageLibrary.loading}
                  </p>
                ) : imageGallery.length === 0 ? (
                  <p className="py-12 text-center text-sm text-gray-500">
                    {ed.images.emptyGallery}
                  </p>
                ) : filteredImageGallery.length === 0 ? (
                  <p className="py-12 text-center text-sm text-gray-500">
                    {ip.noMatch}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {filteredImageGallery.map((image) => {
                      const fileName =
                        image.key.split("/").pop() || image.key;

                      return (
                        <button
                          key={image.key}
                          type="button"
                          onClick={() => insertGalleryImage(image)}
                          title={fileName}
                          className="overflow-hidden rounded-lg border border-gray-200 bg-white text-left transition hover:border-red-400 hover:ring-2 hover:ring-red-100 focus:outline-none focus:ring-2 focus:ring-red-400"
                        >
                          <Image
                            src={image.url}
                            alt={fileName}
                            width={320}
                            height={220}
                            unoptimized
                            className="h-36 w-full bg-gray-50 object-contain"
                          />
                          <span className="block truncate border-t border-gray-100 px-3 py-2 text-sm text-gray-700">
                            {fileName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {previewOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="content-preview-title"
        >
          <div className="flex h-[96vh] w-[98vw] max-w-[1800px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3">
              <h2
                id="content-preview-title"
                className="text-lg font-semibold text-gray-900"
              >
                {ed.previewTitle}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
              >
                {t.geral.buttons.close}
              </button>
            </div>

            <div className="content-preview-viewport min-h-0 flex-1 overflow-auto">
              <div
                className={`content-preview-page${squareImages ? " is-square-images" : ""}`}
              >
                <header className="content-preview-toolbar">
                  <span className="content-preview-back" aria-hidden="true">
                    ‹
                  </span>
                  <span className="content-preview-page-title">
                    {previewTitle}
                  </span>
                  <span className="content-preview-menu" aria-hidden="true">
                    ☰
                  </span>
                </header>

                <div className="content-preview-layout">
                  <aside className="content-preview-sidebar">
                    <div className="content-preview-sidebar-heading">
                      <span className="content-preview-eyebrow">{ed.navigation}</span>
                      <strong>{resolvedPreviewTitle}</strong>
                    </div>
                    <nav aria-label={ed.navigationPreview}>
                      {previewItems.length ? (
                        previewItems.map((item, index) => (
                          <div
                            key={`${item.id ?? item.name}-${index}`}
                            className={`content-preview-nav-item${item.active ? " is-active" : ""}${item.nested ? " is-nested" : ""}`}
                          >
                            {item.name}
                          </div>
                        ))
                      ) : (
                        <div className="content-preview-nav-item is-active">
                          {resolvedPreviewTitle}
                        </div>
                      )}
                    </nav>
                  </aside>

                  <main className="content-preview-main">
                    {bannerUrl && (
                      <div
                        className="content-preview-banner"
                        role="img"
                        aria-label="Banner"
                        style={{ backgroundImage: `url("${bannerUrl}")` }}
                      />
                    )}
                    <section className="content-preview-container">
                      <div
                        className="content-preview-body ProseMirror"
                        dangerouslySetInnerHTML={{ __html: editorHtml }}
                      />
                    </section>
                  </main>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {bannerModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="banner-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="banner-modal-title"
                className="text-lg font-semibold text-gray-900"
              >
                {ed.banner.title}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setBannerFile(null);
                  setBannerModalOpen(false);
                }}
                className="rounded-lg px-3 py-1 text-gray-600 hover:bg-gray-100"
              >
                {t.geral.buttons.close}
              </button>
            </div>

            {bannerUrl && !bannerFile && (
              <div
                role="img"
                aria-label={ed.banner.current}
                className="mb-4 h-48 w-full rounded-lg bg-cover bg-center"
                style={{ backgroundImage: `url("${bannerUrl}")` }}
              />
            )}

            <label
              htmlFor="banner-image-upload"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              {ed.banner.selectImage}
            </label>
            <input
              ref={bannerFileInputRef}
              id="banner-image-upload"
              type="file"
              accept="image/*"
              onChange={(event) => {
                setBannerFile(event.target.files?.[0] || null);
                setBannerError("");
              }}
              className="block w-full text-sm text-gray-700"
            />
            <p className="mt-2 text-sm text-gray-500">
              {ed.banner.hint}
            </p>
            {bannerError && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {bannerError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              {bannerUrl && (
                <button
                  type="button"
                  onClick={removeBanner}
                  className="mr-auto rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700 hover:bg-red-100"
                >
                  {ed.banner.remove}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setBannerFile(null);
                  setBannerModalOpen(false);
                }}
                className="rounded-lg bg-gray-100 px-4 py-2 text-sm text-gray-700 hover:bg-gray-200"
              >
                {t.geral.buttons.cancel}
              </button>
              <button
                type="button"
                onClick={uploadBanner}
                disabled={!bannerFile || isUploadingBanner}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                {isUploadingBanner ? t.geral.loading : ed.banner.upload}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDITOR */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <EditorContent editor={editor} className="content-editor-surface" />
      </div>

      {/* FLOATING TOOLBAR */}
      {selectedImage?.type.name === "image" && (
        <div
          className="absolute z-50 flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-white px-2 py-1.5 shadow-lg"
          style={{
            top: toolbarPos.top,
            left: toolbarPos.left,
          }}
        >
          <label className="flex items-center gap-2 text-sm text-gray-700">
            {ed.size.width}
            <input
              type="number"
              min="50"
              max="2000"
              step="10"
              value={imageWidthDraft}
              placeholder={ed.size.auto}
              onChange={(event) => setImageWidthDraft(event.target.value)}
              onBlur={() => {
                const width = Number(imageWidthDraft);
                if (!imageWidthDraft) {
                  resizeSelectedImage(null);
                } else if (
                  Number.isFinite(width) &&
                  width >= 50 &&
                  width <= 2000
                ) {
                  resizeSelectedImage(width);
                } else {
                  setImageWidthDraft(
                    selectedImage?.attrs.width
                      ? String(selectedImage.attrs.width)
                      : ""
                  );
                }
              }}
              aria-label={ed.size.widthPx}
              className="w-20 rounded border border-gray-300 px-2 py-1"
            />
            px
          </label>
          <button
            type="button"
            onClick={() => {
              setImageWidthDraft("");
              resizeSelectedImage(null);
            }}
            className="rounded bg-gray-100 px-2 py-1 text-sm hover:bg-gray-200"
          >
            {ed.size.autoWidth}
          </button>
          <button
            type="button"
            onClick={removeImage}
            className="rounded bg-red-500 px-2 py-1 text-sm text-white hover:bg-red-600"
          >
            🗑 Eliminar
          </button>

          <button
            type="button"
            onClick={() => setSelectedPos(null)}
            className="rounded bg-gray-100 px-2 py-1 text-sm hover:bg-gray-200"
          >
            {t.geral.buttons.close}
          </button>
        </div>
      )}

      {imageSizeModal && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="image-size-modal-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setImageSizeModal(null);
            }
          }}
        >
          <form
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onSubmit={(event) => {
              event.preventDefault();
              saveImageDimensions();
            }}
          >
            <h2
              id="image-size-modal-title"
              className="text-lg font-semibold text-gray-900"
            >
              {ed.size.title}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {ed.size.hint}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
                {`${ed.size.width} (px)`}
                <input
                  type="number"
                  min="1"
                  max="10000"
                  step="1"
                  required
                  autoFocus
                  value={imageSizeModal.width}
                  onChange={(event) => {
                    const width = event.target.value;
                    setImageSizeModal((current) => ({
                      ...current,
                      width,
                      height:
                        current.keepRatio &&
                        width &&
                        Number.isFinite(Number(width)) &&
                        current.ratio > 0
                          ? String(
                              Math.round(Number(width) / current.ratio)
                            )
                          : current.height,
                    }));
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
                {`${ed.size.height} (px)`}
                <input
                  type="number"
                  min="1"
                  max="10000"
                  step="1"
                  required
                  value={imageSizeModal.height}
                  onChange={(event) => {
                    const height = event.target.value;
                    setImageSizeModal((current) => ({
                      ...current,
                      height,
                      width:
                        current.keepRatio &&
                        height &&
                        Number.isFinite(Number(height)) &&
                        current.ratio > 0
                          ? String(
                              Math.round(Number(height) * current.ratio)
                            )
                          : current.width,
                    }));
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>
            </div>
            <label className="mt-4 flex w-fit items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={imageSizeModal.keepRatio}
                onChange={(event) =>
                  setImageSizeModal((current) => {
                    const keepRatio = event.target.checked;
                    const width = Number(current.width);
                    const height = Number(current.height);
                    const ratio = width > 0 && height > 0 ? width / height : current.ratio;
                    return {
                      ...current,
                      keepRatio,
                      ratio:
                        Number.isFinite(ratio) && ratio > 0
                          ? ratio
                          : current.ratio,
                    };
                  })
                }
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              {ed.size.keepRatio}
            </label>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setImageSizeModal(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                {t.geral.buttons.cancel}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {t.geral.crud.save}
              </button>
            </div>
          </form>
        </div>
      )}

{productModalOpen && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
    <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
      <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-6 py-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">{ed.items.title}</h2>
          <p className="text-sm text-gray-500">
            {ed.items.hint}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setProductModalOpen(false)}
          className="rounded-full border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
        >
          {t.geral.buttons.close}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 px-6 py-4">
        <div className="relative flex shrink-0 gap-2">
          <input
            type="search"
            value={productSearch}
            onChange={(event) => setProductSearch(event.target.value)}
            placeholder={ed.items.search}
            aria-label={ed.items.search}
            className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-haspopup="dialog"
            aria-label={ed.items.openFilters}
            className={`relative flex shrink-0 items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition ${
              hasActiveFilters
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 5h18M6 12h12m-8 7h4"
              />
            </svg>
            <span>{ed.items.filters}</span>
            {hasActiveFilters && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">
                {
                  [
                    selectedGroupId,
                    selectedFamilyId,
                    selectedSubfamilyId,
                    selectedItemType,
                  ].filter(Boolean).length
                }
              </span>
            )}

          </button>

          {filtersOpen && (
            <div
              role="dialog"
              aria-label={ed.items.itemFilters}
              className="absolute right-0 top-full z-30 mt-2 w-full rounded-xl border border-gray-200 bg-white p-4 shadow-xl"
            >
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={selectedGroupId}
              onChange={(event) => {
                setSelectedGroupId(event.target.value);
                setSelectedFamilyId("");
                setSelectedSubfamilyId("");
              }}
              aria-label={ed.items.filterGroup}
              className="min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">{ed.items.allGroups}</option>
              {groups.map((group) => (
                <option key={group.item_group_id} value={group.item_group_id}>
                  {group.item_group_name || ed.tree.unnamedGroup}
                </option>
              ))}
            </select>

            <select
              value={selectedFamilyId}
              onChange={(event) => {
                setSelectedFamilyId(event.target.value);
                setSelectedSubfamilyId("");
              }}
              aria-label={ed.items.filterFamily}
              disabled={availableFamilies.length === 0}
              className="min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none disabled:bg-gray-100"
            >
              <option value="">{ed.items.allFamilies}</option>
              {availableFamilies.map((family) => (
                <option key={family.item_family_id} value={family.item_family_id}>
                  {family.item_family_name || ed.tree.unnamedFamily}
                </option>
              ))}
            </select>

            <select
              value={selectedSubfamilyId}
              onChange={(event) => setSelectedSubfamilyId(event.target.value)}
              aria-label={ed.items.filterSubfamily}
              disabled={availableSubfamilies.length === 0}
              className="min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none disabled:bg-gray-100"
            >
              <option value="">{ed.items.allSubfamilies}</option>
              {availableSubfamilies.map((category) => (
                <option
                  key={category.item_subfamily_id}
                  value={category.item_subfamily_id}
                >
                  {category.category_name1 || ed.tree.unnamedSubfamily}
                </option>
              ))}
            </select>

            <select
              value={selectedItemType}
              onChange={(event) => setSelectedItemType(event.target.value)}
              aria-label={ed.items.filterType}
              className="min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">{ed.items.allTypes}</option>
              {availableItemTypes.map((itemType) => (
                <option key={itemType} value={itemType}>
                  {ed.itemTypes[itemType] || itemType}
                </option>
              ))}
            </select>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={clearItemFilters}
                  disabled={!hasActiveFilters}
                  className="text-sm font-medium text-blue-600 hover:text-blue-700 disabled:cursor-not-allowed disabled:text-gray-400"
                >
                  {ed.items.clearFilters}
                </button>
              </div>
            </div>
          )}

        </div>

        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-gray-200 p-2">
          {itemTreeLoading ? (
            <p className="px-3 py-4 text-sm text-gray-500">{ed.items.loadingTree}</p>
          ) : itemTreeError ? (
            <p role="alert" className="px-3 py-4 text-sm text-red-600">{itemTreeError}</p>
          ) : visibleItemTree.length === 0 ? (
            <p className="px-3 py-4 text-sm text-gray-500">
              {normalizedSearch || hasActiveFilters
                ? ed.items.noMatch
                : ed.items.empty}
            </p>
          ) : (
            <ul role="tree" aria-label={ed.items.tree} className="space-y-0.5">
              {visibleItemTree.map((node) => (
                <ItemTreeNode
                  key={node.key}
                  node={node}
                  depth={0}
                  selectedIds={draftProductIdSet}
                  expandedNodeIds={expandedNodeIds}
                  forceExpanded={Boolean(normalizedSearch || hasActiveFilters)}
                  onToggleSelection={toggleNodeSelection}
                  onToggleExpanded={toggleNodeExpanded}
                />
              ))}
            </ul>
          )}
        </div>

        <p className="shrink-0 text-sm text-gray-500">
          {ed.items.selectedCount.replace("{count}", draftProductIds.length)}
        </p>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-3 border-t border-gray-200 px-6 py-4">
        <button
          type="button"
          onClick={() => setProductModalOpen(false)}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
        >
          {t.geral.buttons.cancel}
        </button>
        <button
          type="button"
          disabled={!hasNewDraftProducts}
          onClick={addSelectedProducts}
          className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
            !hasNewDraftProducts
              ? "cursor-not-allowed bg-gray-300"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {ed.items.add}
        </button>
      </div>
    </div>
  </div>
)}
      {editingProductId !== null && (
        editingProduct ? (
          <ItemModal
           key={editingProduct.outlet_item_id}
            item={editingProduct}
            onClose={() => {
              setEditingProductId(null);
              setEditingProduct(null);
              setProductEditError("");
            }}
            onSaved={saveEditedProduct}
          />
        ) : (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
              {isLoadingProductEdit ? (
                <p role="status" className="text-sm text-gray-600">
                  {ed.loadingProduct}
                </p>
              ) : (
                <>
                  <p role="alert" className="text-sm text-red-600">
                    {productEditError || ed.errors.loadProduct}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProductId(null);
                      setProductEditError("");
                    }}
                    className="mt-4 rounded-lg bg-gray-200 px-4 py-2"
                  >
                    {t.geral.buttons.close}
                  </button>
                </>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}