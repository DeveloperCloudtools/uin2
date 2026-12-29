// Opções dos selects da ficha do hóspede no check-in do UIN Kiosk (tabelas Salutation,
// Doctype e Country). Devolvem [{ value, label }]: value = código do Protel, label = texto a mostrar.

// Idioma das opções: "pt" se o kiosk estiver em português; qualquer outro usa "en".
export function optionsLanguage(value) {
  return String(value ?? "").trim().toLowerCase() === "pt" ? "pt" : "en";
}

export async function getSalutationOptions(client, language) {
  const rows = await client.Salutation.findMany({
    where: { salutation_land: optionsLanguage(language) },
    orderBy: { salutation_id: "asc" },
  });
  return rows.map((row) => ({ value: row.salutation_code, label: row.salutation_text }));
}

export async function getDoctypeOptions(client, language) {
  const rows = await client.Doctype.findMany({
    where: { doctype_land: optionsLanguage(language) },
    orderBy: { doctype_id: "asc" },
  });
  return rows.map((row) => ({ value: row.doctype_code, label: row.doctype_text }));
}

// Países, por ordem alfabética. A tabela não tem idioma: a lista é igual em todos.
export async function getCountryOptions(client) {
  const rows = await client.Country.findMany();
  return rows
    .map((row) => ({ value: row.country_code, label: row.country_text }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt"));
}
