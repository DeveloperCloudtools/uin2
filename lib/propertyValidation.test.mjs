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
      RNET: "1234",
      NIF: "501234567",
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
        RNET: "1234",
        NIF: "501234567",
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
