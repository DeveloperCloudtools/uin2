"use client";

import { useTranslations } from "@/app/hooks/useTranslations";

export default function PlanLimitModal({ message, onClose }) {
  const t = useTranslations();

  if (!message) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-limit-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2 id="plan-limit-title" className="text-lg font-semibold text-gray-900">
          {t.backend.planLimit.title}
        </h2>
        <p className="mt-3 text-sm leading-6 text-gray-600">{message}</p>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600"
          >
            {t.geral.buttons.ok}
          </button>
        </div>
      </section>
    </div>
  );
}
