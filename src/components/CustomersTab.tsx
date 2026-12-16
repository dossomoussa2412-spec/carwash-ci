"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Car,
  Gift,
  Plus,
  Search,
  User,
  Wallet,
} from "lucide-react";
import { Customer, Vehicle, VehicleCategory } from "@/types/carwash";
import { formatFcfa } from "@/lib/format";

interface CustomerWithVehicles extends Customer {
  vehicles: Array<Vehicle & { category: VehicleCategory }>;
  _count?: { tickets: number };
}

interface CustomersTabProps {
  categories: VehicleCategory[];
  userRole: "ADMIN" | "CAISSIER";
}

export default function CustomersTab({
  categories,
  userRole,
}: CustomersTabProps) {
  const [customers, setCustomers] = useState<CustomerWithVehicles[]>([]);
  const [standaloneVehicles, setStandaloneVehicles] = useState<
    Array<Vehicle & { category: VehicleCategory }>
  >([]);
  const [filterType, setFilterType] = useState<"ALL" | "FLOTTE" | "PARTICULIER">(
    "ALL"
  );
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState<"PARTICULIER" | "FLOTTE">("FLOTTE");
  const [companyName, setCompanyName] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [categoryId, setCategoryId] = useState(categories[2]?.id || categories[0]?.id || "");
  const [brandModel, setBrandModel] = useState("");

  const [settleTarget, setSettleTarget] = useState<CustomerWithVehicles | null>(
    null
  );
  const [settleAmount, setSettleAmount] = useState("");

  const loadCustomers = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (filterType !== "ALL") params.set("type", filterType);
    const res = await fetch(`/api/customers?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setCustomers(data.customers || []);
      setStandaloneVehicles(data.standaloneVehicles || []);
    }
  }, [search, filterType]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        type,
        companyName,
        plateNumber: plateNumber || undefined,
        categoryId: plateNumber ? categoryId : undefined,
        brandModel: brandModel || undefined,
      }),
    });
    if (res.ok) {
      setShowCreate(false);
      setName("");
      setPhone("");
      setCompanyName("");
      setPlateNumber("");
      setBrandModel("");
      await loadCustomers();
    }
  }

  async function handleFleetPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!settleTarget) return;
    const res = await fetch(`/api/customers/${settleTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentAmountFcfa: Number(settleAmount),
      }),
    });
    if (res.ok) {
      setSettleTarget(null);
      setSettleAmount("");
      await loadCustomers();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">
            Fidélité & Flottes B2B (VTC / Entreprises)
          </h2>
          <p className="text-xs font-medium text-slate-500">
            Suivi du compteur 10e lavage offert et facturation des comptes flottes
          </p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2.5 rounded-xl bg-[#009E60] text-white text-sm font-bold flex items-center gap-2 hover:bg-[#00824f] transition"
        >
          <Plus className="w-4 h-4" />
          Nouveau Client / Flotte
        </button>
      </div>

      {/* Filtres & recherche */}
      <div className="flex flex-wrap gap-2.5 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher nom, société, téléphone ou plaque..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium"
          />
        </div>
        {(["ALL", "FLOTTE", "PARTICULIER"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setFilterType(t)}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition ${
              filterType === t
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            {t === "ALL"
              ? "Tous"
              : t === "FLOTTE"
                ? "Flottes B2B / VTC"
                : "Particuliers"}
          </button>
        ))}
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white p-4 rounded-2xl border-2 border-slate-200 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={type}
              onChange={(e) =>
                setType(e.target.value as "PARTICULIER" | "FLOTTE")
              }
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
            >
              <option value="FLOTTE">Compte Flotte B2B / VTC</option>
              <option value="PARTICULIER">Client Particulier</option>
            </select>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nom contact / gestionnaire *"
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Téléphone WhatsApp (+225...)"
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
            />
            {type === "FLOTTE" && (
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Raison sociale (ex: Yango Flotte Cocody)"
                className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
              />
            )}
            <input
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
              placeholder="Plaque véhicule (optionnel)"
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold uppercase"
            />
            <input
              value={brandModel}
              onChange={(e) => setBrandModel(e.target.value)}
              placeholder="Marque / Modèle (optionnel)"
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
            />
            {plateNumber && (
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#009E60] text-white font-bold text-sm"
          >
            Enregistrer la fiche
          </button>
        </form>
      )}

      {/* Liste Clients & Flottes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {customers.map((c) => (
          <div
            key={c.id}
            className="bg-white rounded-2xl border-2 border-slate-200 p-4 space-y-3 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  {c.type === "FLOTTE" ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-black">
                      <Building2 className="w-3.5 h-3.5" /> FLOTTE B2B
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                      <User className="w-3.5 h-3.5" /> PARTICULIER
                    </span>
                  )}
                  <h3 className="font-black text-base text-slate-900">
                    {c.companyName || c.name}
                  </h3>
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {c.phone || "Sans téléphone"} • {c._count?.tickets ?? 0} passage(s)
                </div>
              </div>

              {c.type === "FLOTTE" && (
                <div className="text-right">
                  <div className="text-[11px] font-bold text-slate-500">
                    Solde à facturer
                  </div>
                  <div className="text-lg font-black text-indigo-700">
                    {formatFcfa(c.fleetBalanceFcfa)}
                  </div>
                  {userRole === "ADMIN" && c.fleetBalanceFcfa > 0 && (
                    <button
                      onClick={() => {
                        setSettleTarget(c);
                        setSettleAmount(String(c.fleetBalanceFcfa));
                      }}
                      className="mt-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Wallet className="w-3 h-3" /> Encaisser facture
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Véhicules rattachés + barre fidélité 10 lavages */}
            {c.vehicles.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                {c.vehicles.map((v) => {
                  const pct = Math.min(100, (v.loyaltyCycleCount / 10) * 100);
                  const isGiftReady = v.loyaltyCycleCount >= 9;
                  return (
                    <div
                      key={v.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                          <Car className="w-4 h-4 text-slate-500" />
                          <span>{v.plateNumber}</span>
                          <span className="font-medium text-slate-500">
                            {v.brandModel || v.category?.name}
                          </span>
                        </div>
                        {isGiftReady ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F77F00] text-white text-[11px] font-black">
                            <Gift className="w-3 h-3" /> Lavage fidélité offert !
                          </span>
                        ) : (
                          <span className="text-xs font-extrabold text-[#009E60]">
                            {v.loyaltyCycleCount}/10 lavages
                          </span>
                        )}
                      </div>
                      <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isGiftReady ? "bg-[#F77F00]" : "bg-[#009E60]"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Véhicules de passage sans fiche client */}
      {filterType !== "FLOTTE" && standaloneVehicles.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 className="font-black text-sm text-slate-800">
            Véhicules enregistrés au passage ({standaloneVehicles.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {standaloneVehicles.map((v) => (
              <div
                key={v.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <div className="font-black text-sm text-slate-900">
                    {v.plateNumber}
                  </div>
                  <div className="text-xs text-slate-500">
                    {v.brandModel || v.category?.name}
                  </div>
                </div>
                <div className="text-right">
                  {v.loyaltyCycleCount >= 9 ? (
                    <span className="px-2 py-1 rounded-full bg-[#F77F00] text-white text-[10px] font-black">
                      10e OFFERT !
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-[#009E60]">
                      {v.loyaltyCycleCount}/10
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal règlement flotte */}
      {settleTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleFleetPayment}
            className="bg-white w-full max-w-md rounded-3xl p-5 space-y-4"
          >
            <h3 className="font-black text-lg">
              Règlement Flotte — {settleTarget.companyName || settleTarget.name}
            </h3>
            <p className="text-xs text-slate-600">
              Solde actuel dû :{" "}
              <strong className="text-slate-900">
                {formatFcfa(settleTarget.fleetBalanceFcfa)}
              </strong>
            </p>
            <input
              type="number"
              required
              min={100}
              max={settleTarget.fleetBalanceFcfa}
              value={settleAmount}
              onChange={(e) => setSettleAmount(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border-2 border-slate-300 text-lg font-black"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="py-3 rounded-xl border border-slate-300 font-bold text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="py-3 rounded-xl bg-indigo-600 text-white font-black text-sm"
              >
                Valider règlement
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
