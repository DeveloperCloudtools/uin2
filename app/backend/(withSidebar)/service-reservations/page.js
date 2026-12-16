"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  TbChevronLeft,
  TbChevronRight,
  TbChevronsLeft,
  TbChevronsRight,
  TbListDetails,
  TbListNumbers,
  TbRefresh,
  TbSearch,
} from "react-icons/tb";
import { FaPencilAlt, FaRegTrashAlt } from "react-icons/fa";
import Topbar from "@/components/layout/Topbar";
import { useTranslations } from "@/app/hooks/useTranslations";

// Os rótulos estão em t.backend.serviceReservations.statuses
const STATUSES = [
  { value: "confirmed" },
  { value: "cancelled" },
  { value: "completed" },
  { value: "no-show" },
];

function getLocalDateString(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getOutletName(outlet) {
  return (
    outlet?.outlet_name1 ||
    outlet?.outlet_name2 ||
    outlet?.outlet_name3 ||
    outlet?.outlet_name4 ||
    outlet?.outlet_name5 ||
    (outlet?.outlet_id ? `Outlet ${outlet.outlet_id}` : "—")
  );
}

function formatDate(value, locale = "pt-PT") {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short",
      }).format(date);
}

function getStatusLabel(status, labels) {
  return labels?.[status] || status || "—";
}

export default function ServiceReservationsPage() {
  const t = useTranslations();
  const sv = t.backend.serviceReservations;
  const pg = t.geral.pagination;
  const [reservations, setReservations] = useState([]);
  const [dateDefaults] = useState(() => ({
    startDate: getLocalDateString(),
    endDate: getLocalDateString(1),
  }));
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [outletFilter, setOutletFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [startDate, setStartDate] = useState(dateDefaults.startDate);
  const [endDate, setEndDate] = useState(dateDefaults.endDate);
  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState("");
  const [updatingReservationId, setUpdatingReservationId] = useState(null);
  const [updateError, setUpdateError] = useState("");
  const [updateSuccess, setUpdateSuccess] = useState("");
  const [updateEmailWarning, setUpdateEmailWarning] = useState("");
  const [editingReservation, setEditingReservation] = useState(null);
  const [draftStatus, setDraftStatus] = useState("");

  const fetchReservations = useCallback(async () => {
    setLoading(true);
    setLoadingError("");
    try {
      const response = await fetch("/api/service-reservations/manage", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error || sv.loadError
        );
      }
      if (!Array.isArray(data)) {
        throw new TypeError(t.backend.reservations.invalidReservations);
      }

      setReservations(data);
      setUpdateSuccess("");
      setUpdateEmailWarning("");
    } catch (error) {
      console.error(error);
      setLoadingError(
        error.message || sv.loadError
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReservations();
  }, [fetchReservations]);

  const outlets = useMemo(() => {
    const outletsById = new Map();
    reservations.forEach((reservation) => {
      const outlet = reservation.Outlets;
      if (outlet?.outlet_id != null) {
        outletsById.set(String(outlet.outlet_id), outlet);
      }
    });
    return [...outletsById.values()].sort(
      (left, right) => left.outlet_id - right.outlet_id
    );
  }, [reservations]);

  function openStatusModal(reservation) {
    setEditingReservation(reservation);
    setDraftStatus(reservation.status || "");
    setUpdateError("");
    setUpdateEmailWarning("");
  }

  async function updateReservationStatus() {
    if (!editingReservation || !draftStatus || updatingReservationId !== null) {
      return;
    }

    const reservationId = editingReservation.reservation_service_id;
    const currentReservation = reservations.find(
      (reservation) =>
        reservation.reservation_service_id === reservationId
    );
    if (!currentReservation || currentReservation.status === draftStatus) {
      setEditingReservation(null);
      return;
    }

    setUpdatingReservationId(reservationId);
    setUpdateError("");
    setUpdateSuccess("");
    setUpdateEmailWarning("");
    try {
      const response = await fetch(
        `/api/service-reservations/manage/${reservationId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: draftStatus }),
        }
      );
      const updatedReservation = await response.json();
      if (!response.ok) {
        throw new Error(
          updatedReservation?.error ||
            sv.updateError
        );
      }

      setReservations((currentReservations) =>
        currentReservations.map((reservation) =>
          reservation.reservation_service_id === reservationId
            ? updatedReservation
            : reservation
        )
      );
      setEditingReservation(null);
      setUpdateEmailWarning(updatedReservation.emailWarning || "");
      setUpdateSuccess(`${sv.statusUpdated
        .replace("{id}", reservationId)
        .replace("{status}", getStatusLabel(draftStatus, sv.statuses))}${
        updatedReservation.emailWarning
          ? ""
          : updatedReservation.emailSent
            ? ` ${t.serviceReservation.emailSentTo} ${updatedReservation.customer_email}.`
            : ` ${sv.emailNotResent}`
      }`);
    } catch (error) {
      console.error(error);
      setUpdateError(
        error.message || sv.updateError
      );
    } finally {
      setUpdatingReservationId(null);
    }
  }

  const filteredReservations = useMemo(() => {
    const normalize = (value) =>
      String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("pt-PT");
    const normalizedSearch = normalize(search.trim());
    const start = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const end = endDate ? new Date(`${endDate}T23:59:59.999`) : null;

    return reservations.filter((reservation) => {
      const reservationDate = reservation.start_at
        ? new Date(reservation.start_at)
        : null;
      const outletId = reservation.Outlets?.outlet_id ?? reservation.outlet_id;

      if (statusFilter && reservation.status !== statusFilter) return false;
      if (outletFilter && String(outletId ?? "") !== outletFilter) return false;
      if (
        start &&
        (!reservationDate ||
          Number.isNaN(reservationDate.getTime()) ||
          reservationDate < start)
      ) {
        return false;
      }
      if (
        end &&
        (!reservationDate ||
          Number.isNaN(reservationDate.getTime()) ||
          reservationDate > end)
      ) {
        return false;
      }
      if (!normalizedSearch) return true;

      return normalize(
        [
          reservation.reservation_service_id,
          reservation.OutletItems?.item_name1,
          reservation.customer_name,
          reservation.customer_surname,
          reservation.customer_email,
          getOutletName(reservation.Outlets),
          formatDate(reservation.start_at),
          getStatusLabel(reservation.status, sv.statuses),
        ].join(" ")
      ).includes(normalizedSearch);
    });
  }, [
    reservations,
    search,
    statusFilter,
    outletFilter,
    startDate,
    endDate,
  ]);

  const pageCount = Math.max(1, Math.ceil(filteredReservations.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const paginatedReservations = filteredReservations.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );
  const pageWindowStart = Math.max(
    1,
    Math.min(currentPage - 2, pageCount - 4)
  );
  const pageNumbers = Array.from(
    { length: Math.min(5, pageCount) },
    (_, index) => pageWindowStart + index
  );
  const hasActiveFilters = Boolean(
    search.trim() ||
      statusFilter ||
      outletFilter ||
      startDate !== dateDefaults.startDate ||
      endDate !== dateDefaults.endDate
  );

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, outletFilter, startDate, endDate]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <div className="-mx-6 -mt-6">
        <Topbar title={t.sidebar.serviceReservations} />
      </div>

      <div className="my-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="service-reservations-search"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              {sv.search}
            </label>
            <div className="relative">
              <TbSearch
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                id="service-reservations-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={sv.searchPlaceholder}
                className="h-11 w-full rounded-lg border border-gray-300 bg-white pl-10 pr-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
              />
            </div>
          </div>

          <div className="w-full lg:w-44">
            <label
              htmlFor="service-reservations-status-filter"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              {t.geral.crud.status}
            </label>
            <select
              id="service-reservations-status-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-800 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
            >
              <option value="">{t.backend.usersFo.allStatuses}</option>
              {STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {sv.statuses[status.value]}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full lg:w-48">
            <label
              htmlFor="service-reservations-outlet-filter"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              {t.geral.outlet}
            </label>
            <select
              id="service-reservations-outlet-filter"
              value={outletFilter}
              onChange={(event) => setOutletFilter(event.target.value)}
              className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-800 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
            >
              <option value="">{t.backend.orders.allOutlets}</option>
              {outlets.map((outlet) => (
                <option key={outlet.outlet_id} value={outlet.outlet_id}>
                  {getOutletName(outlet)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:w-[320px]">
            <div>
              <label
                htmlFor="service-reservations-start-date"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                {t.backend.orders.from}
              </label>
              <input
                id="service-reservations-start-date"
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(event) => setStartDate(event.target.value)}
                className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-800 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
              />
            </div>
            <div>
              <label
                htmlFor="service-reservations-end-date"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                {t.backend.orders.to}
              </label>
              <input
                id="service-reservations-end-date"
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) => setEndDate(event.target.value)}
                className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-800 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("");
                  setOutletFilter("");
                  setStartDate(dateDefaults.startDate);
                  setEndDate(dateDefaults.endDate);
                }}
                aria-label={t.backend.imageLibrary.clearFilters}
                title={t.backend.imageLibrary.clearFilters}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gray-200 text-gray-800 hover:bg-gray-300"
              >
                <FaRegTrashAlt size={18} color="red" />
              </button>
            )}
            <button
              type="button"
              onClick={fetchReservations}
              disabled={loading}
              aria-label={sv.refresh}
              title={sv.refresh}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gray-200 text-gray-800 hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <TbRefresh size={18} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>
        <p aria-live="polite" className="mt-3 text-sm text-gray-500">
          {sv.count.replace("{count}", filteredReservations.length).replace("{total}", reservations.length)}
        </p>
      </div>

      {loadingError && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {loadingError}
        </p>
      )}
      {updateError && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {updateError}
        </p>
      )}
      {updateSuccess && (
        <p
          role="status"
          className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {updateSuccess}
        </p>
      )}
      {updateEmailWarning && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800"
        >
          {updateEmailWarning}
        </p>
      )}

      <div className="overflow-x-auto overflow-hidden rounded-2xl border bg-white shadow">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-gray-100 text-gray-600">
            <tr>
              <th className="p-4">ID</th>
              <th className="p-4">{sv.service}</th>
              <th className="p-4">{t.backend.orders.customer}</th>
              <th className="p-4">{t.geral.outlet}</th>
              <th className="p-4">{sv.dateTime}</th>
              <th className="p-4">{t.geral.crud.status}</th>
              <th className="p-4 text-right">{t.geral.crud.actions}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-gray-500">
                  {sv.loading}
                </td>
              </tr>
            ) : filteredReservations.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-gray-500">
                  {reservations.length === 0
                    ? sv.empty
                    : sv.noMatch}
                </td>
              </tr>
            ) : (
              paginatedReservations.map((reservation) => (
                <tr
                  key={reservation.reservation_service_id}
                  className="border-t border-gray-100"
                >
                  <td className="p-4 text-gray-500">
                    {reservation.reservation_service_id}
                  </td>
                  <td className="p-4 font-medium text-gray-800">
                    <p>{reservation.OutletItems?.item_name1 || sv.service}</p>
                    <p className="mt-1 text-xs font-normal text-gray-500">
                      {reservation.duration_minutes} {t.serviceReservation.minutes}
                    </p>
                  </td>
                  <td className="p-4 text-gray-700">
                    <p>
                      {[reservation.customer_name, reservation.customer_surname]
                        .filter(Boolean)
                        .join(" ") || "—"}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {reservation.customer_email || t.backend.usersFo.noEmail}
                    </p>
                  </td>
                  <td className="p-4 text-gray-700">
                    {getOutletName(reservation.Outlets)}
                  </td>
                  <td className="whitespace-nowrap p-4 text-gray-600">
                    {formatDate(reservation.start_at, t.geral.dateLocale)}
                  </td>
                  <td className="p-4 text-gray-700">
                    {getStatusLabel(reservation.status, sv.statuses)}
                  </td>
                  <td className="p-4 text-right">
                    <button
                      type="button"
                      onClick={() => openStatusModal(reservation)}
                      disabled={updatingReservationId !== null}
                      aria-label={`${sv.changeStatusOf} ${reservation.reservation_service_id}`}
                      title={t.backend.orders.changeStatus}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <FaPencilAlt size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div
        className="fixed bottom-0 z-30 border-t border-gray-200 bg-white/95 px-6 py-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur"
        style={{
          left: "var(--sidebar-width)",
          width: "calc(100vw - var(--sidebar-width))",
        }}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <TbListDetails
              aria-hidden="true"
              size={18}
              className="shrink-0 text-gray-400"
            />
            <span aria-live="polite">
              {filteredReservations.length === 0
                ? sv.showingNone
                : sv.showing
                    .replace("{from}", (currentPage - 1) * pageSize + 1)
                    .replace("{to}", Math.min(currentPage * pageSize, filteredReservations.length))
                    .replace("{total}", filteredReservations.length)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="service-reservations-page-size"
              className="flex items-center gap-1.5 text-sm text-gray-700"
            >
              <TbListNumbers
                aria-hidden="true"
                size={17}
                className="text-gray-500"
              />
              {pg.perPage}
            </label>
            <select
              id="service-reservations-page-size"
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
              className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-800 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
            >
              {[15, 25, 50].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
            <span className="mx-1 hidden text-sm text-gray-500 sm:inline">
              {pg.pageOf.replace("{page}", currentPage).replace("{count}", pageCount)}
            </span>
            <div className="flex items-center gap-1" aria-label={pg.label}>
              <button
                type="button"
                onClick={() => setPage(1)}
                disabled={currentPage === 1}
                aria-label={pg.first}
                title={pg.first}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <TbChevronsLeft aria-hidden="true" size={18} />
              </button>
              <button
                type="button"
                onClick={() => setPage((currentPage) => currentPage - 1)}
                disabled={currentPage === 1}
                aria-label={pg.previous}
                title={pg.previous}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <TbChevronLeft aria-hidden="true" size={18} />
              </button>
              {pageNumbers.map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => setPage(pageNumber)}
                  aria-label={`${pg.page} ${pageNumber}`}
                  aria-current={currentPage === pageNumber ? "page" : undefined}
                  className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm font-medium ${
                    currentPage === pageNumber
                      ? "border-red-500 bg-red-500 text-white"
                      : "border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {pageNumber}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPage((currentPage) => currentPage + 1)}
                disabled={currentPage === pageCount}
                aria-label={pg.next}
                title={pg.next}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <TbChevronRight aria-hidden="true" size={18} />
              </button>
              <button
                type="button"
                onClick={() => setPage(pageCount)}
                disabled={currentPage === pageCount}
                aria-label={pg.last}
                title={pg.last}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <TbChevronsRight aria-hidden="true" size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {editingReservation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              updatingReservationId === null
            ) {
              setEditingReservation(null);
              setUpdateError("");
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-reservation-status-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2
              id="service-reservation-status-title"
              className="mb-2 text-lg font-semibold text-gray-900"
            >
              {sv.changeStatusTitle}
            </h2>
            <p className="mb-5 text-sm text-gray-600">
              {sv.reservation} #{editingReservation.reservation_service_id}:{" "}
              {editingReservation.OutletItems?.item_name1 || sv.service}
            </p>

            <label
              htmlFor="service-reservation-status"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              {t.geral.crud.status}
            </label>
            <select
              id="service-reservation-status"
              value={draftStatus}
              onChange={(event) => setDraftStatus(event.target.value)}
              disabled={updatingReservationId !== null}
              className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-800 outline-none focus:border-red-500 disabled:bg-gray-100"
            >
              {!STATUSES.some((status) => status.value === draftStatus) && (
                <option value={draftStatus}>
                  {draftStatus || sv.unknownStatus}
                </option>
              )}
              {STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {sv.statuses[status.value]}
                </option>
              ))}
            </select>

            {updateError && (
              <p role="alert" className="mt-4 text-sm text-red-600">
                {updateError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingReservation(null);
                  setUpdateError("");
                }}
                disabled={updatingReservationId !== null}
                className="rounded-lg bg-gray-200 px-4 py-2 text-sm text-gray-800 hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t.geral.buttons.cancel}
              </button>
              <button
                type="button"
                onClick={updateReservationStatus}
                disabled={
                  updatingReservationId !== null ||
                  !draftStatus ||
                  draftStatus === editingReservation.status
                }
                className="rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                {updatingReservationId ===
                editingReservation.reservation_service_id
                  ? t.geral.buttons.saving
                  : t.geral.crud.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
