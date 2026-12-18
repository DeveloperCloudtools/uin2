export const EXTENSION_NAME_MAX_LENGTH = 100;

// Valida os dados de uma extensão (nome obrigatório e estado ativo).
export function validateExtension(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Dados inválidos." };
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > EXTENSION_NAME_MAX_LENGTH) {
    return {
      error: `O nome da extensão é obrigatório e deve ter até ${EXTENSION_NAME_MAX_LENGTH} caracteres.`,
    };
  }

  const isActive = body.is_active === undefined ? true : body.is_active;
  if (typeof isActive !== "boolean") {
    return { error: "Indique se a extensão está ativa." };
  }

  return { data: { name, is_active: isActive } };
}

// Valida a lista de extensões atribuídas a uma propriedade.
export function validateExtensionIds(value) {
  if (!Array.isArray(value)) {
    return { error: "A lista de extensões é inválida." };
  }

  const ids = new Set();
  for (const id of value) {
    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
      return { error: "A lista de extensões é inválida." };
    }
    ids.add(id);
  }

  return { data: [...ids] };
}

export const EXTENSION_QUANTITY_MAX = 99;

// Valida as extensões atribuídas a uma propriedade, com quantidade opcional.
// Aceita ids simples ([1, 2]) ou objetos ([{ extension_id: 1, quantity: 2 }]).
export function validatePropertyExtensions(value) {
  if (!Array.isArray(value)) {
    return { error: "A lista de extensões é inválida." };
  }

  const byId = new Map();
  for (const item of value) {
    const isObject = item && typeof item === "object" && !Array.isArray(item);
    const id = isObject ? item.extension_id : item;
    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
      return { error: "A lista de extensões é inválida." };
    }

    const rawQuantity = isObject ? item.quantity : null;
    let quantity = null;
    if (rawQuantity !== null && rawQuantity !== undefined && rawQuantity !== "") {
      quantity = Number(rawQuantity);
      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > EXTENSION_QUANTITY_MAX
      ) {
        return {
          error: `A quantidade deve ser um número inteiro entre 1 e ${EXTENSION_QUANTITY_MAX}.`,
        };
      }
    }
    byId.set(id, quantity);
  }

  return {
    data: [...byId].map(([extension_id, quantity]) => ({
      extension_id,
      quantity,
    })),
  };
}

// Extensões com quantidade obrigatória (por código), ex.: kiosks.
export const EXTENSION_CODES_WITH_QUANTITY = ["kiosk"];

export function extensionRequiresQuantity(extension) {
  return EXTENSION_CODES_WITH_QUANTITY.includes(extension?.code);
}
