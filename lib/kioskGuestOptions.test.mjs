import assert from "node:assert/strict";
import test from "node:test";
import {
  getCountryOptions,
  getDoctypeOptions,
  getSalutationOptions,
  optionsLanguage,
} from "./kioskGuestOptions.mjs";

test("optionsLanguage: pt só para português, en para tudo o resto", () => {
  assert.equal(optionsLanguage("pt"), "pt");
  assert.equal(optionsLanguage(" PT "), "pt");
  for (const value of ["en", "fr", "", null, undefined]) {
    assert.equal(optionsLanguage(value), "en");
  }
});

for (const [getOptions, model, prefix, code] of [
  [getSalutationOptions, "Salutation", "salutation", "22"],
  [getDoctypeOptions, "Doctype", "doctype", 2],
]) {
  test(`${getOptions.name} devolve as opções do idioma pela ordem da tabela`, async () => {
    for (const [language, expected] of [["pt", "pt"], ["en", "en"], ["fr", "en"]]) {
      let query;
      const client = {
        [model]: {
          async findMany(args) {
            query = args;
            return [{ [`${prefix}_code`]: code, [`${prefix}_text`]: "Texto" }];
          },
        },
      };
      assert.deepEqual(await getOptions(client, language), [{ value: code, label: "Texto" }]);
      assert.deepEqual(query, {
        where: { [`${prefix}_land`]: expected },
        orderBy: { [`${prefix}_id`]: "asc" },
      });
    }
  });
}

test("getCountryOptions devolve todos os países por ordem alfabética", async () => {
  const client = {
    Country: {
      findMany: async () => [
        { country_code: 4, country_text: "França" },
        { country_code: 5, country_text: "Argélia" },
        { country_code: 9, country_text: "África do Sul" },
      ],
    },
  };
  assert.deepEqual(await getCountryOptions(client), [
    { value: 9, label: "África do Sul" },
    { value: 5, label: "Argélia" },
    { value: 4, label: "França" },
  ]);
});
