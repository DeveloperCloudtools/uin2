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
