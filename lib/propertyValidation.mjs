const optionalStringFields = {
  hotel_name: 100,
  hotel_phone: 20,
  hotel_email: 255,
  hotel_address: 255,
  postal_code: 255,
  hotel_website: 255,
  RNET: 50,
  NIF: 50,
  company_name: 100,
  company_phone: 20,
  company_email: 255,
  company_address: 255,
  company_postal_code: 255,
  company_website: 255,
  company_NIF: 50,
  company_RNET: 50,
};

export function validateProperty(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Dados inválidos." };
  }

  const propertyTag =
    typeof body.property_tag === "string" ? body.property_tag.trim() : "";
  const propertyName =
    typeof body.property_name === "string" ? body.property_name.trim() : "";

  if (!propertyTag || propertyTag.length > 100) {
    return {
      error: "A tag da propriedade é obrigatória e deve ter até 100 caracteres.",
    };
  }
  if (!propertyName || propertyName.length > 100) {
    return {
      error: "O nome da propriedade é obrigatório e deve ter até 100 caracteres.",
    };
  }

  if (
    body.mpe_hotel != null &&
    typeof body.mpe_hotel !== "string" &&
    typeof body.mpe_hotel !== "number"
  ) {
    return { error: "O MPE Hotel deve ser um número inteiro." };
  }

  const mpeValue =
    typeof body.mpe_hotel === "string"
      ? body.mpe_hotel.trim()
      : body.mpe_hotel;
  const mpeHotel = mpeValue == null || mpeValue === "" ? null : Number(mpeValue);
  if (
    mpeHotel !== null &&
    (!Number.isInteger(mpeHotel) ||
      mpeHotel < -2147483648 ||
      mpeHotel > 2147483647)
  ) {
    return { error: "O MPE Hotel deve ser um número inteiro." };
  }

  const data = {
    property_tag: propertyTag,
    property_name: propertyName,
    mpe_hotel: mpeHotel,
  };

  for (const [field, maxLength] of Object.entries(optionalStringFields)) {
    const value = body[field];
    if (value != null && typeof value !== "string") {
      return { error: `O campo ${field} deve ser texto.` };
    }

    const normalizedValue = typeof value === "string" ? value.trim() : "";
    if (normalizedValue.length > maxLength) {
      return {
        error: `O campo ${field} deve ter até ${maxLength} caracteres.`,
      };
    }
    data[field] = normalizedValue || null;
  }

  return { data };
}

export function validatePropertyPlan(body) {
  const rawPlanId = body.plan_id;
  const planId =
    rawPlanId === null || rawPlanId === undefined || rawPlanId === ""
      ? null
      : Number(rawPlanId);

  if (
    (planId !== null &&
      (!Number.isSafeInteger(planId) || planId <= 0 || planId > 2147483647)) ||
    (rawPlanId != null &&
      rawPlanId !== "" &&
      typeof rawPlanId !== "string" &&
      typeof rawPlanId !== "number")
  ) {
    return { error: "Selecione um plano válido." };
  }

  const rawExpirationDate = body.plan_expiration_date;
  let planExpirationDate = null;
  if (rawExpirationDate !== null && rawExpirationDate !== undefined && rawExpirationDate !== "") {
    if (
      typeof rawExpirationDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(rawExpirationDate)
    ) {
      return { error: "A validade do plano é inválida." };
    }

    planExpirationDate = new Date(`${rawExpirationDate}T00:00:00.000Z`);
    if (
      Number.isNaN(planExpirationDate.getTime()) ||
      planExpirationDate.toISOString().slice(0, 10) !== rawExpirationDate
    ) {
      return { error: "A validade do plano é inválida." };
    }
  }

  if (planId === null && planExpirationDate !== null) {
    return {
      error: "Selecione um plano para definir a respetiva validade.",
    };
  }

  return {
    data: {
      plan_id: planId,
      plan_expiration_date: planExpirationDate,
    },
  };
}
