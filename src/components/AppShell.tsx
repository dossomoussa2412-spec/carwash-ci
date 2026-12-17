"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Droplets,
  FileBarChart2,
  Gift,
  LogOut,
  Package,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import {
  BootstrapData,
  PaymentMethod,
  SessionUser,
  TicketStatus,
  WashTicket,
} from "@/types/carwash";
import {
  formatFcfa,
  formatTimeFr,
  PAYMENT_METHOD_LABELS,
  TICKET_STATUS_LABELS,
} from "@/lib/format";
import TicketWizardModal from "./TicketWizardModal";
import PaymentModal from "./PaymentModal";
import ReceiptModal from "./ReceiptModal";
import WashersTab from "./WashersTab";
import { buildCarWashWhatsAppUrl } from "@/lib/whatsapp";
import CustomersTab from "./CustomersTab";
import StockExpensesTab from "./StockExpensesTab";
import PricingTab from "./PricingTab";
import ZReportTab from "./ZReportTab";
import UsersTab from "./UsersTab";

type TabId =
  | "piste"
  | "laveurs"
  | "clients"
  | "stocks"
  | "tarifs"
  | "rapportz"
  | "utilisateurs";

interface AppShellProps {
  user: SessionUser;
}

const STATUS_BADGE_STYLES: Record<TicketStatus, string> = {
  WAITING: "bg-slate-200 text-slate-900 border-slate-300",
  IN_PROGRESS: "bg-amber-100 text-amber-950 border-amber-300",
  READY: "bg-sky-100 text-sky-950 border-sky-300",
  DELIVERED: "bg-emerald-100 text-emerald-950 border-emerald-300",
  CANCELLED: "bg-red-100 text-red-900 border-red-300",
};

export default function AppShell({ user }: AppShellProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>("piste");
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [tickets, setTickets] = useState<WashTicket[]>([]);
  const [businessDate, setBusinessDate] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | TicketStatus>("ALL");
  const [plateSearch, setPlateSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState("");

  const [wizardOpen, setWizardOpen] = useState(false);
  const [paymentTicket, setPaymentTicket] = useState<WashTicket | null>(null);
  const [receiptTicket, setReceiptTicket] = useState<WashTicket | null>(null);

  const loadBootstrap = useCallback(async () => {
    const res = await fetch("/api/bootstrap");
    if (res.status === 401) {
      router.push("/login");
      return null;
    }
    if (res.ok) {
      const data: BootstrapData = await res.json();
      setBootstrap(data);
      setBusinessDate((prev) => prev || data.today);
      return data;
    }
    return null;
  }, [router]);

  const loadTickets = useCallback(
    async (dateStr?: string) => {
      const d = dateStr || businessDate;
      const params = new URLSearchParams();
      if (d) params.set("date", d);
      params.set("includeAllPending", "true");
      const res = await fetch(`/api/tickets?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setTickets(data.tickets || []);
      }
    },
    [businessDate]
  );

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const b = await loadBootstrap();
      await loadTickets(b?.today);
    } finally {
      setLoading(false);
    }
  }, [loadBootstrap, loadTickets]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (businessDate) {
      loadTickets(businessDate);
    }
  }, [businessDate, loadTickets]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function updateTicketStatus(
    ticketId: string,
    nextStatus: TicketStatus
  ) {
    setErrorBanner("");
    const res = await fetch(`/api/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorBanner(data.error || "Impossible de mettre Ã  jour le statut.");
      return;
    }
    await refreshAll();
  }

  async function handleConfirmPayment(
    ticketId: string,
    method: PaymentMethod
  ) {
    setErrorBanner("");
    const res = await fetch(`/api/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "DELIVERED",
        paymentMethod: method,
        markDelivered: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorBanner(data.error || "Erreur lors de l'encaissement.");
      return;
    }
    await refreshAll();
    if (data.ticket) {
      setReceiptTicket(data.ticket);
    }
  }

  async function handleDeleteTicket(ticket: WashTicket) {
    if (user.role !== "ADMIN") return;
    if (!confirm(`Supprimer le ticket non validÃ© ${ticket.ticketNumber} ?`)) {
      return;
    }
    setErrorBanner("");
    const res = await fetch(`/api/tickets/${ticket.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorBanner(data.error || "Suppression refusÃ©e.");
      return;
    }
    await refreshAll();
  }

  const counts = useMemo(() => {
    const active = tickets.filter((t) => t.status !== "CANCELLED");
    return {
      ALL: active.length,
      WAITING: active.filter((t) => t.status === "WAITING").length,
      IN_PROGRESS: active.filter((t) => t.status === "IN_PROGRESS").length,
      READY: active.filter((t) => t.status === "READY").length,
      DELIVERED: active.filter((t) => t.status === "DELIVERED").length,
      todayCashAndMobile: active
        .filter((t) => t.status === "DELIVERED" && t.isPaid)
        .reduce((s, t) => s + t.finalPriceFcfa, 0),
    };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = plateSearch.trim().toUpperCase();
    return tickets.filter((t) => {
      if (t.status === "CANCELLED" && statusFilter !== "CANCELLED") {
        return false;
      }
      if (statusFilter !== "ALL" && t.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = `${t.plateNumber} ${t.ticketNumber} ${t.customer?.name || ""} ${t.vehicle?.brandModel || ""}`.toUpperCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, statusFilter, plateSearch]);

  const navItems: Array<{
    id: TabId;
    label: string;
    icon: React.ReactNode;
    adminOnly?: boolean;
    badge?: number;
  }> = [
    { id: "piste", label: "Piste", icon: <Car className="w-5 h-5" /> },
    { id: "laveurs", label: "Laveurs", icon: <Users className="w-5 h-5" /> },
    {
      id: "clients",
      label: "FidÃ©litÃ© / Flottes",
      icon: <Building2 className="w-5 h-5" />,
    },
    {
      id: "stocks",
      label: "Stocks / DÃ©penses",
      icon: <Package className="w-5 h-5" />,
      badge: bootstrap?.lowStockCount || 0,
    },
    {
      id: "tarifs",
      label: "Tarifs",
      icon: <Tag className="w-5 h-5" />,
    },
    {
      id: "rapportz",
      label: "Rapport Z",
      icon: <FileBarChart2 className="w-5 h-5" />,
      adminOnly: true,
    },
    {
      id: "utilisateurs",
      label: "Utilisateurs",
      icon: <UserCog className="w-5 h-5" />,
      adminOnly: true,
    },
  ];

  const visibleNavItems = navItems.filter(
    (item) => !item.adminOnly || user.role === "ADMIN"
  );

  return (
    <div className="min-h-screen bg-slate-100 pb-24 md:pb-10">
      {/* Barre supÃ©rieure haute visibilitÃ© */}
      <header className="bg-slate-950 text-white sticky top-0 z-30 shadow-md">
        <div className="h-1.5 w-full flex">
          <div className="flex-1 bg-[#F77F00]" />
          <div className="flex-1 bg-white" />
          <div className="flex-1 bg-[#009E60]" />
        </div>
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0 p-0.5 overflow-hidden">
              <img src="/logo.png" alt="Ivoire Car Wash Pro" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="font-black text-base sm:text-lg leading-tight">
                {bootstrap?.station.name || "Ivoire Car Wash Pro"}
              </div>
              <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                <span>{bootstrap?.station.city || "Abidjan, CI"}</span>
                <span>â€¢</span>
                <span className="font-bold text-emerald-400">
                  EncaissÃ© : {formatFcfa(counts.todayCashAndMobile)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={refreshAll}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              title="Actualiser"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>

            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800">
              {user.role === "ADMIN" ? (
                <ShieldCheck className="w-4 h-4 text-[#F77F00]" />
              ) : (
                <UserCheck className="w-4 h-4 text-[#009E60]" />
              )}
              <div className="text-xs">
                <div className="font-bold leading-tight">{user.name}</div>
                <div className="text-[10px] text-slate-400 font-semibold">
                  {user.role}
                </div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-red-600 text-slate-200 hover:text-white transition"
              title="DÃ©connexion"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Desktop / Tablette */}
        <nav className="hidden md:block bg-slate-900 border-t border-slate-800">
          <div className="max-w-7xl mx-auto px-6 flex items-center gap-1 overflow-x-auto">
            {visibleNavItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`px-4 py-3 text-sm font-extrabold flex items-center gap-2 border-b-4 transition whitespace-nowrap ${
                    active
                      ? "border-[#009E60] text-white bg-slate-800/70"
                      : "border-transparent text-slate-400 hover:text-white"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Contenu principal */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
        {errorBanner && (
          <div className="p-3.5 rounded-2xl bg-red-50 border-2 border-red-200 text-red-800 text-sm font-bold flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              {errorBanner}
            </span>
            <button
              onClick={() => setErrorBanner("")}
              className="text-xs underline font-black"
            >
              Fermer
            </button>
          </div>
        )}

        {/* ONGLET PISTE (FILE D'ATTENTE) */}
        {activeTab === "piste" && (
          <div className="space-y-4">
            {/* Barre d'action rapide terrain */}
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => setWizardOpen(true)}
                className="py-4 px-6 rounded-2xl bg-[#009E60] hover:bg-[#00824f] active:scale-[0.99] text-white font-black text-base shadow-lg flex items-center justify-center gap-2.5 transition shrink-0"
              >
                <Plus className="w-6 h-6" />
                <span>Nouveau Lavage (&lt; 15s)</span>
              </button>

              <div className="relative flex-1">
                <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={plateSearch}
                  onChange={(e) => setPlateSearch(e.target.value)}
                  placeholder="Recherche instantanÃ©e par plaque (ex: 1234 AB 01), client ou NÂ° ticket..."
                  className="w-full h-full min-h-[54px] pl-12 pr-4 rounded-2xl border-2 border-slate-300 focus:border-slate-900 focus:outline-none bg-white text-base font-bold"
                />
              </div>
            </div>

            {/* Filtres de statut tactiles */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: "ALL", label: "Tous", count: counts.ALL },
                  {
                    id: "WAITING",
                    label: "En attente",
                    count: counts.WAITING,
                  },
                  {
                    id: "IN_PROGRESS",
                    label: "En cours",
                    count: counts.IN_PROGRESS,
                  },
                  {
                    id: "READY",
                    label: "PrÃªt / TerminÃ©",
                    count: counts.READY,
                  },
                  {
                    id: "DELIVERED",
                    label: "LivrÃ© & PayÃ©",
                    count: counts.DELIVERED,
                  },
                ] as const
              ).map((pill) => {
                const selected = statusFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    onClick={() => setStatusFilter(pill.id)}
                    className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 whitespace-nowrap transition border-2 ${
                      selected
                        ? "bg-slate-950 text-white border-slate-950 shadow"
                        : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${
                        selected
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Liste des vÃ©hicules en piste */}
            {filteredTickets.length === 0 ? (
              <div className="bg-white rounded-3xl border-2 border-dashed border-slate-300 p-10 text-center space-y-3">
                <Car className="w-10 h-10 text-slate-400 mx-auto" />
                <div className="font-black text-slate-700 text-base">
                  Aucun vÃ©hicule dans cette vue
                </div>
                <p className="text-xs text-slate-500">
                  Appuyez sur Â« Nouveau Lavage Â» pour enregistrer un vÃ©hicule en moins de 15 secondes.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredTickets.map((t) => {
                  const isLoyaltyEligible =
                    (t.vehicle?.loyaltyCycleCount ?? 0) >= 9 &&
                    !t.isLoyaltyFree &&
                    t.status !== "DELIVERED";

                  return (
                    <div
                      key={t.id}
                      className="bg-white rounded-3xl border-2 border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-slate-300 transition"
                    >
                      <div className="space-y-3">
                        {/* Top: Plaque + Statut */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="inline-block px-3 py-1 rounded-xl bg-slate-950 text-white font-black text-lg tracking-wider">
                              {t.plateNumber}
                            </div>
                            <div className="text-[11px] font-bold text-slate-500 mt-1 flex items-center gap-1.5">
                              <span>{t.ticketNumber}</span>
                              <span>â€¢</span>
                              <Clock className="w-3 h-3" />
                              <span>{formatTimeFr(t.createdAt)}</span>
                            </div>
                          </div>

                          <span
                            className={`px-3 py-1 rounded-full border text-xs font-black ${STATUS_BADGE_STYLES[t.status]}`}
                          >
                            {TICKET_STATUS_LABELS[t.status]}
                          </span>
                        </div>

                        {/* VÃ©hicule & Prestation */}
                        <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100 space-y-1">
                          <div className="text-xs font-extrabold text-slate-600">
                            {t.category.name}
                            {t.vehicle?.brandModel
                              ? ` â€¢ ${t.vehicle.brandModel}`
                              : ""}
                            {t.vehicle?.color ? ` (${t.vehicle.color})` : ""}
                          </div>
                          <div className="font-black text-sm text-slate-900">
                            {t.service.name}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                            <span className="font-semibold text-slate-600">
                              Laveur :{" "}
                              <strong className="text-slate-900">
                                {t.washer?.name || "Non attribuÃ©"}
                              </strong>
                            </span>
                            {t.customer && (
                              <span className="font-semibold text-indigo-700">
                                {t.customer.companyName || t.customer.name}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Badges FidÃ©litÃ© & Montant */}
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            {t.isLoyaltyFree ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-black">
                                <Gift className="w-3.5 h-3.5" /> 10e Lavage Offert
                              </span>
                            ) : isLoyaltyEligible ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F77F00] text-white text-xs font-black">
                                <Gift className="w-3.5 h-3.5" /> Prochain = Offert
                              </span>
                            ) : t.vehicle ? (
                              <span className="text-xs font-bold text-slate-500">
                                FidÃ©litÃ© : {t.vehicle.loyaltyCycleCount}/10
                              </span>
                            ) : null}
                          </div>

                          <div className="text-right">
                            <div className="text-lg font-black text-[#009E60]">
                              {formatFcfa(t.finalPriceFcfa)}
                            </div>
                            {t.paymentMethod && (
                              <div className="text-[11px] font-extrabold text-slate-600">
                                {PAYMENT_METHOD_LABELS[t.paymentMethod]}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Boutons tactiles d'action rapide */}
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                        {t.status === "WAITING" && (
                          <button
                            onClick={() =>
                              updateTicketStatus(t.id, "IN_PROGRESS")
                            }
                            className="flex-1 py-3 px-3 rounded-xl bg-[#F77F00] hover:bg-[#d96f00] text-white font-black text-xs flex items-center justify-center gap-1.5 transition"
                          >
                            <Play className="w-4 h-4" /> DÃ©marrer
                          </button>
                        )}

                        {t.status === "IN_PROGRESS" && (
                          <button
                            onClick={() => updateTicketStatus(t.id, "READY")}
                            className="flex-1 py-3 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs flex items-center justify-center gap-1.5 transition"
                          >
                            <CheckCircle2 className="w-4 h-4" /> PrÃªt / TerminÃ©
                          </button>
                        )}

                        {t.status !== "DELIVERED" &&
                          t.status !== "CANCELLED" && (
                            <button
                              onClick={() => setPaymentTicket(t)}
                              className="flex-1 py-3 px-3 rounded-xl bg-[#009E60] hover:bg-[#00824f] text-white font-black text-xs flex items-center justify-center gap-1.5 transition"
                            >
                              <Wallet className="w-4 h-4" /> Encaisser
                            </button>
                          )}

                        <button
                          onClick={() => setReceiptTicket(t)}
                          className="py-3 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs flex items-center justify-center gap-1.5 transition"
                          title="Ticket imprimable & WhatsApp"
                        >
                          <Printer className="w-4 h-4" />
                          <span>ReÃ§u / WA</span>
                        </button>

                        {user.role === "ADMIN" &&
                          !t.isPaid &&
                          t.status !== "DELIVERED" && (
                            <button
                              onClick={() => handleDeleteTicket(t)}
                              className="p-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition"
                              title="Supprimer ticket non validÃ© (Admin)"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ONGLET CLÃ”TURE LAVEURS */}
        {activeTab === "laveurs" && businessDate && (
          <WashersTab
            businessDate={businessDate}
            userRole={user.role}
            onChanged={refreshAll}
          />
        )}

        {/* ONGLET FIDÃ‰LITÃ‰ & FLOTTES */}
        {activeTab === "clients" && bootstrap && (
          <CustomersTab
            categories={bootstrap.categories}
            userRole={user.role}
          />
        )}

        {/* ONGLET STOCKS & DÃ‰PENSES */}
        {activeTab === "stocks" && businessDate && (
          <StockExpensesTab
            businessDate={businessDate}
            userRole={user.role}
            onChanged={refreshAll}
          />
        )}

        {/* ONGLET GRILLE TARIFAIRE */}
        {activeTab === "tarifs" && bootstrap && (
          <PricingTab
            bootstrap={bootstrap}
            userRole={user.role}
            onUpdated={refreshAll}
          />
        )}

        {/* ONGLET RAPPORT Z (ADMIN UNIQUEMENT) */}
        {activeTab === "rapportz" &&
          user.role === "ADMIN" &&
          businessDate && (
            <ZReportTab
              businessDate={businessDate}
              onDateChange={(d) => setBusinessDate(d)}
            />
          )}

        {/* ONGLET UTILISATEURS (ADMIN UNIQUEMENT) */}
        {activeTab === "utilisateurs" && user.role === "ADMIN" && (
          <UsersTab currentUserId={user.id} />
        )}
      </main>

      {/* Barre de navigation mobile fixe en bas */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-slate-200 flex items-center justify-around px-1 py-1.5 shadow-lg">
        {visibleNavItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center px-2 py-1 rounded-xl text-[10px] font-extrabold transition ${
                active ? "text-[#009E60]" : "text-slate-500"
              }`}
            >
              {item.icon}
              <span className="mt-0.5 truncate max-w-[64px]">
                {item.label}
              </span>
              {item.badge ? (
                <span className="absolute top-0 right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] flex items-center justify-center font-black">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {bootstrap && (
        <>
          <TicketWizardModal
            open={wizardOpen}
            bootstrap={bootstrap}
            userRole={user.role}
            onClose={() => setWizardOpen(false)}
            onCreated={async (created) => {
              await refreshAll();
              setReceiptTicket(created);
            }}
          />

          <PaymentModal
            ticket={paymentTicket}
            onClose={() => setPaymentTicket(null)}
            onConfirm={handleConfirmPayment}
          />

          <ReceiptModal
            ticket={receiptTicket}
            station={bootstrap.station}
            onClose={() => setReceiptTicket(null)}
          />
        </>
      )}
    </div>
  );
}

