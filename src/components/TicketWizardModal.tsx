"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bike,
  Bus,
  Car,
  CheckCircle2,
  Gift,
  Search,
  Sparkles,
  Truck,
  User,
  X,
} from "lucide-react";
import { BootstrapData, Vehicle, WashTicket } from "@/types/carwash";
import { formatFcfa } from "@/lib/format";

interface TicketWizardModalProps {
  open: boolean;
  bootstrap: BootstrapData;
  userRole: "ADMIN" | "CAISSIER";
  onClose: () => void;
  onCreated: (ticket: WashTicket) => void;
}

function getCategoryIcon(code: string) {
  if (code.includes("MOTO") || code.includes("TRICYCLE")) {
    return <Bike className="w-6 h-6" />;
  }
  if (code.includes("TAXI") || code.includes("GBAKA") || code.includes("BUS") || code.includes("CAR")) {
    return <Bus className="w-6 h-6" />;
  }
  if (code.includes("SUV") || code.includes("4X4") || code.includes("PICK") || code.includes("CAMION")) {
    return <Truck className="w-6 h-6" />;
  }
  return <Car className="w-6 h-6" />;
}

export default function TicketWizardModal({
  open,
  bootstrap,
  userRole,
  onClose,
  onCreated,
}: TicketWizardModalProps) {
  const [plateNumber, setPlateNumber] = useState("");
  const [suggestions, setSuggestions] = useState<Vehicle[]>([]);
  const [matchedVehicle, setMatchedVehicle] = useState<Vehicle | null>(null);

  const [categoryId, setCategoryId] = useState<string>(
    bootstrap.categories[2]?.id || bootstrap.categories[0]?.id || ""
  );
  const [serviceId, setServiceId] = useState<string>(
    bootstrap.services[0]?.id || ""
  );
  const [washerId, setWasherId] = useState<string>("");
  const [brandModel, setBrandModel] = useState("");
  const [color, setColor] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [fleetCustomerId, setFleetCustomerId] = useState("");
  const [startImmediately, setStartImmediately] = useState(true);
  const [applyLoyaltyFree, setApplyLoyaltyFree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setPlateNumber("");
      setSuggestions([]);
      setMatchedVehicle(null);
      setCategoryId(
        bootstrap.categories[2]?.id || bootstrap.categories[0]?.id || ""
      );
      setServiceId(bootstrap.services[0]?.id || "");
      const firstAvailable = bootstrap.washers.find(
        (w) => w.status === "DISPONIBLE"
      );
      setWasherId(firstAvailable?.id || bootstrap.washers[0]?.id || "");
      setBrandModel("");
      setColor("");
      setCustomerName("");
      setCustomerPhone("");
      setFleetCustomerId("");
      setStartImmediately(true);
      setApplyLoyaltyFree(false);
      setError("");
    }
  }, [open, bootstrap]);

  // Autocomplétion instantanée par plaque
  useEffect(() => {
    const q = plateNumber.trim();
    if (!open || q.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/vehicles/lookup?q=${encodeURIComponent(q)}`
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.vehicles || []);
        }
      } catch {
        // ignore lookup error
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [plateNumber, open]);

  function selectVehicle(v: Vehicle) {
    setMatchedVehicle(v);
    setPlateNumber(v.plateNumber);
    setCategoryId(v.categoryId);
    setBrandModel(v.brandModel || "");
    setColor(v.color || "");
    if (v.customer) {
      if (v.customer.type === "FLOTTE") {
        setFleetCustomerId(v.customer.id);
        setCustomerName(v.customer.name);
        setCustomerPhone(v.customer.phone || "");
      } else {
        setFleetCustomerId("");
        setCustomerName(v.customer.name);
        setCustomerPhone(v.customer.phone || "");
      }
    }
    setSuggestions([]);
    if (v.loyaltyCycleCount >= 9) {
      setApplyLoyaltyFree(true);
    }
  }

  const currentPrice = useMemo(() => {
    const found = bootstrap.prices.find(
      (p) => p.categoryId === categoryId && p.serviceId === serviceId
    );
    return found?.priceFcfa ?? 0;
  }, [bootstrap.prices, categoryId, serviceId]);

  const finalPrice = applyLoyaltyFree ? 0 : currentPrice;
  const eligibleLoyalty = (matchedVehicle?.loyaltyCycleCount ?? 0) >= 9;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!plateNumber.trim()) {
      setError("Veuillez saisir la plaque d'immatriculation.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plateNumber,
          categoryId,
          serviceId,
          washerId: washerId || null,
          brandModel,
          color,
          customerName,
          customerPhone,
          fleetCustomerId: fleetCustomerId || null,
          startImmediately,
          applyLoyaltyFree,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erreur lors de la création.");
        setSubmitting(false);
        return;
      }
      onCreated(data.ticket);
      onClose();
    } catch {
      setError("Erreur réseau.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[95vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-slate-950 text-white shrink-0">
          <div>
            <h2 className="text-lg font-black tracking-tight">
              Nouveau Ticket Rapide
            </h2>
            <p className="text-xs text-slate-300">
              Saisie terrain &lt; 15 secondes • Tarifs automatiques en FCFA
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800 transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1"
        >
          {/* 1. Plaque avec auto-complétion */}
          <div className="relative">
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
              1. Plaque d&apos;immatriculation *
            </label>
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                required
                value={plateNumber}
                onChange={(e) => {
                  setPlateNumber(e.target.value.toUpperCase());
                  setMatchedVehicle(null);
                }}
                placeholder="EX : 1234 AB 01"
                className="w-full pl-12 pr-4 py-4 rounded-2xl border-2 border-slate-300 focus:border-[#009E60] focus:outline-none text-xl font-black tracking-widest uppercase bg-slate-50"
              />
            </div>

            {suggestions.length > 0 && !matchedVehicle && (
              <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white border-2 border-slate-200 rounded-2xl shadow-xl divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {suggestions.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => selectVehicle(v)}
                    className="w-full p-3.5 text-left hover:bg-emerald-50 flex items-center justify-between gap-3 transition"
                  >
                    <div>
                      <div className="font-black text-base text-slate-900">
                        {v.plateNumber}
                        {v.brandModel && (
                          <span className="ml-2 text-xs font-semibold text-slate-600">
                            • {v.brandModel} {v.color ? `(${v.color})` : ""}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {v.category?.name}
                        {v.customer ? ` • ${v.customer.name}` : ""}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {v.loyaltyCycleCount >= 9 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
                          <Gift className="w-3.5 h-3.5" /> 10e OFFERT !
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-slate-600">
                          {v.loyaltyCycleCount}/10 lavages
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Infos véhicule reconnu + alerte fidélité */}
            {matchedVehicle && (
              <div className="mt-2.5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-emerald-950">
                  <span className="font-black">Véhicule connu :</span>{" "}
                  {matchedVehicle.brandModel || "Modèle non précisé"}{" "}
                  {matchedVehicle.color ? `• ${matchedVehicle.color}` : ""} •{" "}
                  {matchedVehicle.totalWashes} lavage(s) au compteur
                </div>
                {eligibleLoyalty ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F77F00] text-white text-xs font-black animate-pulse">
                    <Gift className="w-3.5 h-3.5" /> Lavage fidélité offert (10e) !
                  </span>
                ) : (
                  <span className="text-xs font-bold text-emerald-800">
                    Fidélité : {matchedVehicle.loyaltyCycleCount}/10
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 2. Catégorie de véhicule */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-2">
              2. Catégorie de véhicule *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {bootstrap.categories.map((cat) => {
                const selected = cat.id === categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`p-3 rounded-2xl border-2 text-left flex flex-col items-start gap-1.5 transition min-h-[78px] ${
                      selected
                        ? "border-[#009E60] bg-emerald-50 text-emerald-950 shadow-sm"
                        : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                    }`}
                  >
                    <div
                      className={
                        selected ? "text-[#009E60]" : "text-slate-400"
                      }
                    >
                      {getCategoryIcon(cat.code)}
                    </div>
                    <div className="text-xs font-extrabold leading-tight">
                      {cat.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Formule de lavage avec prix dynamique FCFA */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-2">
              3. Formule de lavage (Prix dynamique FCFA) *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {bootstrap.services.map((srv) => {
                const selected = srv.id === serviceId;
                const priceRow = bootstrap.prices.find(
                  (p) => p.categoryId === categoryId && p.serviceId === srv.id
                );
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => setServiceId(srv.id)}
                    className={`p-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-2 transition ${
                      selected
                        ? "border-[#F77F00] bg-amber-50/70 text-slate-950 shadow-sm"
                        : "border-slate-200 bg-white hover:border-slate-300 text-slate-800"
                    }`}
                  >
                    <div className="pr-2">
                      <div className="text-sm font-extrabold leading-snug">
                        {srv.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        ~{priceRow?.durationMin ?? 25} min
                      </div>
                    </div>
                    <div className="text-sm font-black text-[#009E60] shrink-0">
                      {formatFcfa(priceRow?.priceFcfa ?? 0)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Option Fidélité 10e lavage */}
          {(eligibleLoyalty || userRole === "ADMIN") && (
            <label className="flex items-center justify-between p-3.5 rounded-2xl border-2 border-amber-300 bg-amber-50 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <Gift className="w-5 h-5 text-[#F77F00]" />
                <div>
                  <div className="text-sm font-extrabold text-slate-900">
                    Offrir ce lavage (Carte Fidélité 10e lavage)
                  </div>
                  <div className="text-xs text-slate-600">
                    {eligibleLoyalty
                      ? "Véhicule éligible (9 lavages atteints)"
                      : "Dérogation Propriétaire (ADMIN)"}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={applyLoyaltyFree}
                onChange={(e) => setApplyLoyaltyFree(e.target.checked)}
                className="w-5 h-5 accent-[#F77F00]"
              />
            </label>
          )}

          {/* 4. Laveur disponible */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-2">
              4. Attribuer un laveur
            </label>
            <div className="flex flex-wrap gap-2">
              {bootstrap.washers
                .filter((w) => w.status !== "ABSENT")
                .map((w) => {
                  const selected = w.id === washerId;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWasherId(selected ? "" : w.id)}
                      className={`px-3.5 py-2.5 rounded-xl border-2 text-xs font-bold flex items-center gap-2 transition ${
                        selected
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          w.status === "DISPONIBLE"
                            ? "bg-emerald-400"
                            : "bg-amber-400"
                        }`}
                      />
                      <span>{w.name}</span>
                      <span className="opacity-70">
                        (
                        {w.commissionType === "FIXED"
                          ? formatFcfa(w.fixedBonusFcfa)
                          : `${w.commissionRate}%`}
                        )
                      </span>
                    </button>
                  );
                })}
            </div>
            <label className="mt-2.5 inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={startImmediately}
                onChange={(e) => setStartImmediately(e.target.checked)}
                className="w-4 h-4 accent-[#009E60]"
              />
              Démarrer le lavage immédiatement (statut « En cours »)
            </label>
          </div>

          {/* 5. Infos complémentaires optionnelles (Client / Modèle / Flotte B2B) */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-3">
            <div className="text-xs font-extrabold text-slate-600 flex items-center gap-1.5">
              <User className="w-4 h-4" /> Informations véhicule / client / flotte (optionnel)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                placeholder="Marque & Modèle (ex: Toyota Corolla)"
                className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium"
              />
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Couleur (ex: Orange Taxi, Noir)"
                className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium"
              />
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nom client (ex: M. Konaté)"
                className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium"
              />
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Téléphone WhatsApp (ex: 07 08 09 10 11)"
                className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium"
              />
            </div>

            {bootstrap.fleetCustomers.length > 0 && (
              <div>
                <select
                  value={fleetCustomerId}
                  onChange={(e) => setFleetCustomerId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                >
                  <option value="">
                    Client particulier (aucune flotte B2B)
                  </option>
                  {bootstrap.fleetCustomers.map((f) => (
                    <option key={f.id} value={f.id}>
                      Flotte B2B : {f.companyName || f.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold">
              {error}
            </div>
          )}

          {/* Bouton validation géant */}
          <div className="pt-1 sticky bottom-0 bg-white pb-1">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 px-5 rounded-2xl bg-[#009E60] hover:bg-[#00824f] active:scale-[0.99] text-white font-black text-base shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {applyLoyaltyFree ? (
                <Sparkles className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
              <span>
                {submitting
                  ? "Création du ticket..."
                  : `Valider Ticket — ${formatFcfa(finalPrice)}`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
