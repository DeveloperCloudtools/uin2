"use client";

import { useEffect, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { useRouter } from "next/navigation";
import Topbar from "@/components/layout/Topbar";
import Sidebar from "@/components/layout/Sidebar";
import { useTranslations } from "@/app/hooks/useTranslations";

import { LuEye, LuEyeOff, LuSettings } from "react-icons/lu";

export default function Dashboard() {
  const router = useRouter();
  const t = useTranslations();
  const d = t.backend.dashboard;
  
  const [showQR, setShowQR] = useState(false);
  const [showQuickSettings, setShowQuickSettings] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dashboardCounts, setDashboardCounts] = useState(null);
  const [dashboardCountsError, setDashboardCountsError] = useState("");
  
  const baseUrl =
  typeof window !== "undefined"
      ? window.location.origin + "/homepage"
      : "/homepage";
      
  const operationalCards = [
    {
      title: d.universalQr,
      onClick: () => setShowQR(true),
      description: d.generateQr,
      color: "bg-white border-gray-200 hover:border-red-300",
    },
    {
      title: t.sidebar.orders,
      route: "/backend/orders",
      countsKey: "orders",
      showInProgress: true,
    },
    {
      title: t.sidebar.tableReservations,
      route: "/backend/reservations",
      countsKey: "tableReservations",
    },
    {
      title: t.sidebar.serviceReservations,
      route: "/backend/service-reservations",
      countsKey: "serviceReservations",
    },
  ];

  const quickSettingsCards = [
    {
      title: t.sidebar.dashboard,
      onClick: () => setShowQuickSettings(false),
      description: d.backToOrders,
      color: "bg-purple-100 border-purple-400 hover:border-purple-500",
    },
    {
      title: t.sidebar.areas,
      route: "/backend/areas",
      color: "bg-green-100 border-green-400 hover:border-green-500",
      showFrontend: true,
    },
    {
      title: t.sidebar.outlets,
      route: "/backend/outlets",
      color: "bg-green-100 border-green-400 hover:border-green-500 ",
      showFrontend: true,
    },
    {
      title: t.sidebar.menus,
      route: "/backend/menus",
      color: "bg-green-100 border-green-400 hover:border-green-500 ",
      showFrontend: true,
    },
    {
      title: t.sidebar.submenus,
      route: "/backend/submenus",
      color: "bg-green-100 border-green-400 hover:border-green-500 ",
      showFrontend: true,
    },
    {
      title: t.sidebar.productGroups,
      route: "/backend/productGroups",
      color: "bg-orange-100 border-orange-400 hover:border-orange-500",
      showFrontend: false,
    },
    {
      title: t.sidebar.productFamilies,
      route: "/backend/productFamilies",
      color: "bg-orange-100 border-orange-400 hover:border-orange-500",
      showFrontend: false,
    },
    {
      title: t.sidebar.productCategories,
      route: "/backend/productCategories",
      color: "bg-orange-100 border-orange-400 hover:border-orange-500",
      showFrontend: false,
    },
    {
      title: t.sidebar.products,
      route: "/backend/products",
      color: "bg-orange-100 border-orange-400 hover:border-orange-500",
      showFrontend: true,
    },
    {
      title: t.sidebar.usersBo,
      route: "/backend/users-bo",
      color: "bg-blue-100 border-blue-400 hover:border-blue-500",
    },
    {
      title: t.sidebar.usersFo,
      route: "/backend/users-fo",
      color: "bg-blue-100 border-blue-400 hover:border-blue-500",
    },
    {
      title: t.sidebar.roles,
      route: "/backend/roles",
      color: "bg-blue-100 border-blue-400 hover:border-blue-500",
    },
    {
      title: t.sidebar.personalize,
      route: "/backend/personalize",
      color: "bg-blue-100 border-blue-400 hover:border-blue-500",
    },
    {
      title: t.sidebar.languages,
      route: "/backend/languages",
      color: "bg-blue-100 border-blue-400 hover:border-blue-500",
    },
    {
      title: t.sidebar.permissions,
      route: "/backend/permissions",
      color: "bg-blue-100 border-blue-400 hover:border-blue-500",
    },
    {
      title: t.sidebar.advancedConfigurations,
      route: "/backend/advancedConfigurations",
      color: "bg-blue-100 border-blue-400 hover:border-blue-500",
    },
  ];

  useEffect(() => {
    const controller = new AbortController();

    async function fetchDashboardCounts() {
      try {
        const response = await fetch("/api/dashboard/summary", {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.error || d.countersError
          );
        }

        setDashboardCounts(result);
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error(error);
        setDashboardCountsError(
          error.message || d.countersError
        );
      }
    }

    fetchDashboardCounts();
    return () => controller.abort();
  }, []);

  function downloadQR() {
    const canvas = document.getElementById("qr-gen");
    if (!canvas) return;

    const url = canvas.toDataURL("image/png");

    const link = document.createElement("a");
    link.href = url;
    link.download = "qrcode-homepage.png";
    link.click();
  }

  return (
    <div
      className="flex h-screen overflow-hidden bg-gray-50"
      style={{ "--sidebar-width": sidebarCollapsed ? "5rem" : "16rem" }}
    >
      <Sidebar
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
      />

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        <Topbar title={showQuickSettings ? d.quickSettings : t.sidebar.dashboard} />

        <div className="relative z-10 flex flex-1 flex-col px-6 py-6">
          <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
            <div className="mb-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowQuickSettings((isVisible) => !isVisible)}
                aria-expanded={showQuickSettings}
                aria-controls="dashboard-content"
                className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
              >
                <LuSettings aria-hidden="true" size={16} />
                {showQuickSettings ? d.backToDashboard : d.quickSettings}
              </button>
            </div>

            <div
              id="dashboard-content"
              className="flex flex-1 flex-col items-center justify-center"
            >
              {showQuickSettings ? (
                <section
                  aria-label={d.quickSettings}
                  className="w-full"
                >
                  <div className="grid w-full grid-cols-1 justify-items-center gap-8 sm:grid-cols-2 xl:grid-cols-4">
                    {quickSettingsCards.map((card) => (
                      <button
                        key={card.title}
                        type="button"
                        onClick={card.onClick || (() => router.push(card.route))}
                        className={`relative flex h-48 w-full max-w-sm cursor-pointer items-center justify-center rounded-2xl border text-center shadow-lg transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl ${card.color}`}
                      >
                        {typeof card.showFrontend === "boolean" && (
                          <div className="absolute top-3 right-3 text-gray-400">
                            {card.showFrontend ? (
                              <LuEye aria-hidden="true" size={25} />
                            ) : (
                              <LuEyeOff aria-hidden="true" size={25} />
                            )}
                          </div>
                        )}

                        <div>
                          <div className="text-gray-900 font-semibold text-lg">
                            {card.title}
                          </div>
                          <div className="text-sm text-gray-500 mt-2">
                            {card.description || d.openModule}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              ) : (
                <>
                  {dashboardCountsError && (
                    <p
                      role="alert"
                      className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                      {dashboardCountsError}
                    </p>
                  )}
                  <section
                    aria-label={t.sidebar.ordersAndReservations}
                    className="grid w-full grid-cols-1 justify-items-center gap-8 sm:grid-cols-2 xl:grid-cols-4"
                  >
                    {operationalCards.map((card) => {
                      const counts = dashboardCounts?.[card.countsKey];

                      return (
                        <button
                          key={card.title}
                          type="button"
                          onClick={
                            card.onClick || (() => router.push(card.route))
                          }
                          className={`relative flex h-56 w-full max-w-sm cursor-pointer items-center justify-center rounded-2xl border text-center shadow-lg transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl ${card.color || "bg-purple-100 border-purple-400 hover:border-purple-500"}`}
                        >
                          {card.countsKey ? (
                            <>
                              <div className="absolute inset-x-4 top-5 text-lg font-semibold text-gray-900">
                                {card.title}
                              </div>
                              <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-xs font-bold uppercase tracking-wide text-blue-700">
                                  {d.new}
                                </span>
                                <span className="mt-1 text-5xl font-extrabold leading-none text-blue-900">
                                  {counts?.new ??
                                    (dashboardCountsError ? "—" : "…")}
                                </span>
                              </div>
                              {card.showInProgress && (
                                <div className="absolute bottom-4 left-4 text-sm font-medium text-amber-800">
                                  {d.inProgress}:{" "}
                                  {counts?.inProgress ??
                                    (dashboardCountsError ? "—" : "…")}
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="w-full px-4">
                              <div className="flex min-h-14 items-center justify-center text-lg font-semibold text-gray-900">
                                {card.title}
                              </div>
                              <div className="text-sm text-gray-500 mt-2">
                                {card.description || d.openModule}
                              </div>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </section>
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* MODAL */}
      {showQR && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">

          <div className="bg-white rounded-2xl shadow-2xl p-6 w-[320px] text-center">

            <h2 className="text-lg font-semibold mb-4">
              {d.qrTitle}
            </h2>

            <div className="flex justify-center mb-4">
              <QRCodeCanvas
                id="qr-gen"
                value={baseUrl}
                size={180}
              />
            </div>

            <div className="text-xs text-gray-500 break-all mb-4">
              {baseUrl}
            </div>

            <div className="flex gap-2 justify-center">

              <button
                onClick={() => setShowQR(false)}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm"
              >
                {t.geral.buttons.close}
              </button>

              <button
                onClick={downloadQR}
                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm"
              >
                {d.download}
              </button>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}