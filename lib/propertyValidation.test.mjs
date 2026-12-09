import assert from "node:assert/strict";
import test from "node:test";

import { validateProperty } from "./propertyValidation.mjs";

test("validates and normalizes property fields", () => {
  assert.deepEqual(
    validateProperty({
      property_tag: " HOTEL-01 ",
      property_name: " Hotel Exemplo ",
      mpe_hotel: "12",
      hotel_name: "",
      hotel_phone: " 210000000 ",
      hotel_email: null,
      hotel_address: " Rua Principal ",
      postal_code: "",
      hotel_website: " https://hotel.example ",
      RNET: "1234",
      NIF: "501234567",
      company_name: " Empresa Exemplo ",
      company_phone: " 210000001 ",
      company_email: " geral@example.com ",
      company_address: " Avenida Central ",
      company_postal_code: "1000-001",
      company_website: " https://empresa.example ",
      company_NIF: "509876543",
      company_RNET: " RNET-987 ",
    }),
    {
      data: {
        property_tag: "HOTEL-01",
        property_name: "Hotel Exemplo",
        mpe_hotel: 12,
        hotel_name: null,
        hotel_phone: "210000000",
        hotel_email: null,
        hotel_address: "Rua Principal",
        postal_code: null,
        hotel_website: "https://hotel.example",
        RNET: "1234",
        NIF: "501234567",
        company_name: "Empresa Exemplo",
        company_phone: "210000001",
        company_email: "geral@example.com",
        company_address: "Avenida Central",
        company_postal_code: "1000-001",
        company_website: "https://empresa.example",
        company_NIF: "509876543",
        company_RNET: "RNET-987",
      },
    }
  );
});

test("rejects missing required fields and invalid MPE values", () => {
  assert.ok(
    validateProperty({ property_tag: "", property_name: "Hotel" }).error
  );
  assert.equal(
    validateProperty({
      property_tag: "HOTEL-01",
      property_name: "Hotel",
      mpe_hotel: "12.5",
    }).error,
    "O MPE Hotel deve ser um número inteiro."
  );
  assert.ok(
    validateProperty({
      property_tag: "HOTEL-01",
      property_name: "Hotel",
      mpe_hotel: true,
    }).error
  );
});
