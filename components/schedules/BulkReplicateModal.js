"use client";

import { useState } from "react";
import { useTranslations } from "@/app/hooks/useTranslations";

export default function BulkReplicateModal({
  days,
  onClose,
  onConfirm,
}) {
  const t = useTranslations();
  const br = t.backend.schedules.bulk;
  const [selectedDayKeys, setSelectedDayKeys] = useState([]);
  const sourceDay = days[0];

  function toggleDay(dayKey) {
    setSelectedDayKeys((current) =>
      current.includes(dayKey)
        ? current.filter((key) => key !== dayKey)
        : [...current, dayKey]
    );
  }

  function selectAll() {
    setSelectedDayKeys(days.slice(1).map(({ key }) => key));
  }

  function clearSelection() {
    setSelectedDayKeys([]);
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-replicate-title"
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl"
      >
        <div className="border-b p-5">
          <h2 id="bulk-replicate-title" className="text-lg font-semibold">
            {br.title}
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {br.hint}{" "}
            {sourceDay.label}.
          </p>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-200"
            >
              {br.selectAll}
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-200"
            >
              {t.backend.imageLibrary.clearSelection}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {days.map(({ key, label }, index) => {
              const isSource = index === 0;
              const checked = isSource || selectedDayKeys.includes(key);

              return (
                <label
                  key={key}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                    isSource
                      ? "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-500"
                      : "cursor-pointer border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isSource}
                    onChange={() => toggleDay(key)}
                    className="h-4 w-4 accent-red-500"
                  />
                  {label}
                  {isSource && (
                    <span className="ml-auto text-xs text-gray-400">
                      {br.source}
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t p-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-gray-200 px-4 py-2 text-sm text-gray-700 hover:bg-gray-300"
          >
            {t.geral.buttons.cancel}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(selectedDayKeys)}
            disabled={selectedDayKeys.length === 0}
            className="rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            {br.confirm}
          </button>
        </div>
      </section>
    </div>
  );
}
