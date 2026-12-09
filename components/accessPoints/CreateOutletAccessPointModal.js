"use client";

import { useState } from "react";

export default function CreateOutletAccessPointModal({
  existingTypologies,
  draftTypologies,
  onClose,
  onCreate,
}) {
  const [name, setName] = useState("");
  const [typologyChoice, setTypologyChoice] = useState(() =>
    existingTypologies.length
      ? `existing:${existingTypologies[0].typology_id}`
      : draftTypologies.length
        ? `draft:${draftTypologies[0].client_id}`
        : "new"
  );
  const [typologyName, setTypologyName] = useState("");
  const [seats, setSeats] = useState("");
  const [error, setError] = useState("");
  const isNewTypology = typologyChoice === "new";

  function handleSubmit(event) {
    event.preventDefault();

    if (!name.trim()) {
      setError("Indique o nome do ponto de acesso.");
      return;
    }

    if (isNewTypology) {
      const seatCount = Number(seats);
      if (!typologyName.trim() || !Number.isSafeInteger(seatCount) || seatCount <= 0) {
        setError("Indique o nome da tipologia e um número de lugares válido.");
        return;
      }

      onCreate({
        access_point_name: name.trim(),
        new_typology: {
          name: typologyName.trim(),
          seats: seatCount,
        },
      });
      return;
    }

    const [type, value] = typologyChoice.split(":");
    if (type === "existing") {
      const typologyId = Number(value);
      if (!Number.isSafeInteger(typologyId) || typologyId <= 0) {
        setError("Selecione uma tipologia válida.");
        return;
      }
      onCreate({
        access_point_name: name.trim(),
        typology_id: typologyId,
      });
      return;
    }

    if (type === "draft" && value) {
      onCreate({
        access_point_name: name.trim(),
        draft_typology_id: value,
      });
      return;
    }

    setError("Selecione uma tipologia ou crie uma nova.");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-outlet-access-point-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2
          id="create-outlet-access-point-title"
          className="text-lg font-semibold"
        >
          Criar ponto de acesso
        </h2>

        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Nome do ponto
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={150}
            required
            className="h-10 rounded-lg border border-gray-300 px-3 font-normal outline-none focus:border-red-500"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Tipologia
          <select
            value={typologyChoice}
            onChange={(event) => setTypologyChoice(event.target.value)}
            className="h-10 rounded-lg border border-gray-300 bg-white px-3 font-normal outline-none focus:border-red-500"
          >
            {existingTypologies.length > 0 && (
              <optgroup label="Tipologias deste outlet">
                {existingTypologies.map((typology) => (
                  <option
                    key={typology.typology_id}
                    value={`existing:${typology.typology_id}`}
                  >
                    {typology.name} ({typology.seats} lugares)
                  </option>
                ))}
              </optgroup>
            )}
            {draftTypologies.length > 0 && (
              <optgroup label="Novas tipologias deste modal">
                {draftTypologies.map((typology) => (
                  <option
                    key={typology.client_id}
                    value={`draft:${typology.client_id}`}
                  >
                    {typology.name} ({typology.seats} lugares)
                  </option>
                ))}
              </optgroup>
            )}
            <option value="new">+ Criar nova tipologia</option>
          </select>
        </label>

        {isNewTypology && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              Nome da tipologia
              <input
                value={typologyName}
                onChange={(event) => setTypologyName(event.target.value)}
                maxLength={100}
                required
                className="h-10 rounded-lg border border-gray-300 px-3 font-normal outline-none focus:border-red-500"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
              Lugares
              <input
                type="number"
                min="1"
                step="1"
                value={seats}
                onChange={(event) => setSeats(event.target.value)}
                required
                className="h-10 rounded-lg border border-gray-300 px-3 font-normal outline-none focus:border-red-500"
              />
            </label>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-gray-200 px-4 py-2 hover:bg-gray-300"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-lg bg-red-500 px-4 py-2 text-white hover:bg-red-600"
          >
            Adicionar
          </button>
        </div>
      </form>
    </div>
  );
}
