import { Node } from "@tiptap/core";

// Textos por omissão (pt-PT); as páginas passam os traduzidos através de getLabels
const DEFAULT_LABELS = {
  editProduct: "Editar produto",
  configureRequiredTitle: "Obrigatório: configurar e guardar produto",
  configureRequiredLabel: "Configurar e guardar produto (obrigatório)",
  order: "Pedir",
  orderProduct: "Pedir produto",
  reserve: "Reservar",
  reserveService: "Reservar serviço",
  removeProduct: "Remover produto",
  rateItem: "Avalie {name} de 1 a 5 estrelas",
  thisItem: "este item",
  selectStar: "Selecionar {value} estrela",
  selectStars: "Selecionar {value} estrelas",
};

const ProductNode = Node.create({
  name: "product",
  group: "block",
  atom: true,
  draggable: true,

  addOptions() {
    return {
      onProductClick: null,
      onProductEdit: null,
      onProductOrder: null,
      onServiceReservation: null,
      canReserveService: () => false,
      showReviewRating: false,
      getLabels: null,
    };
  },

  addNodeView() {
    const options = this.options;
    const getLabels = () => ({
      ...DEFAULT_LABELS,
      ...(options.getLabels?.() || {}),
    });

    return ({ node: initialNode, editor, getPos }) => {
      let node = initialNode;
      const dom = document.createElement("div");
      dom.dataset.productNode = "true";
      dom.contentEditable = "false";

      if (options.onProductClick) {
        dom.classList.add("product-node-clickable");
        dom.addEventListener("click", (event) => {
          if (event.target instanceof Element && event.target.closest("button")) return;

          event.preventDefault();
          event.stopPropagation();
          options.onProductClick(
            node.attrs.productId,
            node.attrs.sourceItemId,
            node.attrs
          );
        });
      }

      const content = document.createElement("div");
      content.className = "product-node-content";
      let selectedRating = 0;
      let reviewStarButtons = [];

      function updateReviewStars() {
        reviewStarButtons.forEach((button, index) => {
          const isSelected = index < selectedRating;
          button.textContent = isSelected ? "★" : "☆";
          button.classList.toggle("is-selected", isSelected);
          button.setAttribute(
            "aria-pressed",
            String(selectedRating === index + 1)
          );
        });
      }

      const actions = document.createElement("div");
      actions.className = "product-node-actions";

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "product-node-action product-node-edit";
      editButton.disabled = typeof options.onProductEdit !== "function";

      const editIcon = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
      );
      editIcon.setAttribute("viewBox", "0 0 24 24");
      editIcon.setAttribute("aria-hidden", "true");
      editIcon.innerHTML =
        '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/>';
      editButton.appendChild(editIcon);
      editButton.onclick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        options.onProductEdit?.(
          node.attrs.productId,
          node.attrs.sourceItemId
        );
      };
      actions.appendChild(editButton);

      const orderButton = document.createElement("button");
      orderButton.type = "button";
      orderButton.className = "product-node-order";
      orderButton.onclick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        options.onProductOrder?.(
          node.attrs.productId,
          node.attrs.sourceItemId
        );
      };
      const serviceReservationButton = document.createElement("button");
      serviceReservationButton.type = "button";
      serviceReservationButton.className = "product-node-order";
      serviceReservationButton.onclick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        options.onServiceReservation?.(
          node.attrs.productId,
          node.attrs.sourceItemId
        );
      };
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "product-node-action product-node-delete";

      const deleteIcon = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
      );
      deleteIcon.setAttribute("viewBox", "0 0 24 24");
      deleteIcon.setAttribute("aria-hidden", "true");
      deleteIcon.innerHTML =
        '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/>';
      deleteButton.appendChild(deleteIcon);
      deleteButton.onclick = (event) => {
        event.preventDefault();
        event.stopPropagation();

        const position = getPos();
        editor
          .chain()
          .focus()
          .deleteRange({ from: position, to: position + node.nodeSize })
          .run();
      };
      actions.appendChild(deleteButton);

      let image = null;
      function updateNodeView(updatedNode) {
        node = updatedNode;
        const attrs = node.attrs;
        const labels = getLabels();
        const requiresConfiguration = attrs.isConfigured === false;
        orderButton.textContent = labels.order;
        orderButton.setAttribute("aria-label", labels.orderProduct);
        serviceReservationButton.textContent = labels.reserve;
        serviceReservationButton.setAttribute("aria-label", labels.reserveService);
        deleteButton.setAttribute("aria-label", labels.removeProduct);
        deleteButton.title = labels.removeProduct;
        editButton.classList.toggle(
          "product-node-edit-required",
          requiresConfiguration
        );
        editButton.title = requiresConfiguration
          ? labels.configureRequiredTitle
          : labels.editProduct;
        editButton.setAttribute(
          "aria-label",
          requiresConfiguration
            ? labels.configureRequiredLabel
            : labels.editProduct
        );
        content.replaceChildren();

        const heading = document.createElement("div");
        heading.className = "product-node-heading";
        const name = document.createElement("strong");
        name.textContent = attrs.name;
        heading.appendChild(name);

        const canOrder =
          typeof options.onProductOrder === "function" &&
          [true, 1, "1"].includes(attrs.order);
        orderButton.hidden = !canOrder;
        serviceReservationButton.hidden =
          attrs.productType !== "Serviço" ||
          typeof options.onServiceReservation !== "function" ||
          !options.canReserveService();
        content.appendChild(heading);

        const description = document.createElement("p");
        description.className = "product-node-description";
        description.textContent = attrs.description || "";
        if (attrs.description) content.appendChild(description);

        reviewStarButtons = [];
        if (attrs.productType === "Review" && options.showReviewRating) {
          const rating = document.createElement("div");
          rating.className = "product-node-review-rating";
          rating.setAttribute("role", "group");
          rating.setAttribute(
            "aria-label",
            labels.rateItem.replace("{name}", attrs.name || labels.thisItem)
          );

          reviewStarButtons = Array.from({ length: 5 }, (_, index) => {
            const value = index + 1;
            const button = document.createElement("button");
            button.type = "button";
            button.className = "product-node-review-star";
            button.setAttribute(
              "aria-label",
              (value === 1 ? labels.selectStar : labels.selectStars).replace(
                "{value}",
                String(value)
              )
            );
            button.onclick = (event) => {
              event.preventDefault();
              event.stopPropagation();
              selectedRating = value;
              updateReviewStars();
            };
            rating.appendChild(button);
            return button;
          });

          updateReviewStars();
          content.appendChild(rating);
        }

        if (attrs.productType === "Produto" && attrs.price != null) {
          const price = document.createElement("p");
          price.className = "product-node-price";
          price.textContent = `${Number(attrs.price).toFixed(2)} €`;
          content.appendChild(price);
        }

        if (attrs.imageUrl) {
          if (!image) {
            image = document.createElement("img");
            dom.insertBefore(image, content);
          }
          image.src = attrs.imageUrl;
          image.alt = attrs.name;
        } else if (image) {
          image.remove();
          image = null;
        }
      }

      dom.appendChild(content);
      dom.appendChild(orderButton);
      dom.appendChild(serviceReservationButton);
      dom.appendChild(actions);
      updateNodeView(node);

      return {
        dom,
        update(updatedNode) {
          if (updatedNode.type !== node.type) return false;
          updateNodeView(updatedNode);
          return true;
        },
      };
    };
  },

  addAttributes() {
    return {
      productId: { default: null },
      sourceItemId: { default: null },
      name: { default: "Produto sem nome" },
      description: { default: "" },
      imageUrl: { default: "" },
      productType: { default: "" },
      price: { default: null },
      order: { default: false },
      isConfigured: { default: true },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-product-node]" }];
  },

  renderHTML({ HTMLAttributes }) {
    const heading = [["strong", {}, HTMLAttributes.name]];
    const content = [["div", { class: "product-node-heading" }, ...heading]];

    if (HTMLAttributes.description) {
      content.push([
        "p",
        { class: "product-node-description" },
        HTMLAttributes.description,
      ]);
    }

    if (
      HTMLAttributes.productType === "Produto" &&
      HTMLAttributes.price != null
    ) {
      content.push([
        "p",
        { class: "product-node-price" },
        `${Number(HTMLAttributes.price).toFixed(2)} €`,
      ]);
    }

    const children = [];

    if (HTMLAttributes.imageUrl) {
      children.push([
        "img",
        { src: HTMLAttributes.imageUrl, alt: HTMLAttributes.name },
      ]);
    }

    children.push(["div", { class: "product-node-content" }, ...content]);

    if ([true, 1, "1"].includes(HTMLAttributes.order)) {
      children.push([
        "button",
        {
          type: "button",
          class: "product-node-order",
          "aria-label": "Pedir produto",
        },
        "Pedir",
      ]);
    }

    return ["div", { ...HTMLAttributes, "data-product-node": "true" }, ...children];
  },
});

export default ProductNode;
