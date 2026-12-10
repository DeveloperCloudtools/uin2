import assert from "node:assert/strict";
import test from "node:test";

import {
  validateProperty,
  validatePropertyPlan,
} from "./propertyValidation.mjs";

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

test("validates optional property plan assignment and expiration", () => {
  assert.deepEqual(
    validatePropertyPlan({
      plan_id: "3",
      plan_expiration_date: "2027-01-31",
    }),
    {
      data: {
        plan_id: 3,
        plan_expiration_date: new Date("2027-01-31T00:00:00.000Z"),
      },
    }
  );
  assert.deepEqual(
    validatePropertyPlan({ plan_id: "", plan_expiration_date: "" }),
    { data: { plan_id: null, plan_expiration_date: null } }
  );
});

test("rejects invalid plan IDs, dates, and dates without a plan", () => {
  assert.equal(
    validatePropertyPlan({
      plan_id: "0",
      plan_expiration_date: "",
    }).error,
    "Selecione um plano válido."
  );
  assert.equal(
    validatePropertyPlan({
      plan_id: "3",
      plan_expiration_date: "2027-02-29",
    }).error,
    "A validade do plano é inválida."
  );
  assert.equal(
    validatePropertyPlan({
      plan_id: "",
      plan_expiration_date: "2027-01-31",
    }).error,
    "Selecione um plano para definir a respetiva validade."
  );
});
