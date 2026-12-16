"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Coins,
  Plus,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { formatFcfa, formatTimeFr } from "@/lib/format";

interface WasherSummary {
  id: string;
  name: string;
  phone?: string | null;
  commissionType: "PERCENTAGE" | "FIXED";
  commissionRate: number;
  fixedBonusFcfa: number;
  status: "DISPONIBLE" | "OCCUPE" | "ABSENT";
  active: boolean;
  stats: {
    vehiclesCount: number;
    inProgressCount: number;
    revenueFcfa: number;
    grossCommissionFcfa: number;
    advancesFcfa: number;
    netPayableFcfa: number;
    advancesList: Array<{
      id: string;
      amountFcfa: number;
      reason: string;
      createdAt: string;
      recordedBy?: { name: string };
    }>;
    settlement?: {
      id: string;
      netPayableFcfa: number;
      settledAt: string;
      settledBy?: { name: string };
    } | null;
  };
}

interface WashersTabProps {
  businessDate: string;
  userRole: "ADMIN" | "CAISSIER";
  onChanged: () => void;
}

export default function WashersTab({
  businessDate,
  userRole,
  onChanged,
}: WashersTabProps) {
  const [washers, setWashers] = useState<WasherSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [advanceModalWasher, setAdvanceModalWasher] =
    useState<WasherSummary | null>(null);
  const [advanceAmount, setAdvanceAmount] = useState("1000");
  const [advanceReason, setAdvanceReason] = useState("Popote / Avance du jour");

  const [showAddWasher, setShowAddWasher] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCommType, setNewCommType] = useState<"PERCENTAGE" | "FIXED">(
    "PERCENTAGE"
  );
  const [newCommRate, setNewCommRate] = useState("30");
  const [newFixedBonus, setNewFixedBonus] = useState("1000");
  const [message, setMessage] = useState("");

  const loadWashers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/washers?date=${businessDate}`);
      if (res.ok) {
        const data = await res.json();
        setWashers(data.washers || []);
      }
    } finally {
      setLoading(false);
    }
  }, [businessDate]);

  useEffect(() => {
    loadWashers();
  }, [loadWashers]);

  async function handleAddAdvance(e: React.FormEvent) {
    e.preventDefault();
    if (!advanceModalWasher) return;
    const res = await fetch("/api/washers/advances", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        washerId: advanceModalWasher.id,
        businessDate,
        amountFcfa: Number(advanceAmount),
        reason: advanceReason,
      }),
    });
    if (res.ok) {
      setAdvanceModalWasher(null);
      setAdvanceAmount("1000");
      setAdvanceReason("Popote / Avance du jour");
      setMessage("Avance / Popote enregistrée.");
      await loadWashers();
      onChanged();
    }
  }

  async function handleSettle(washer: WasherSummary) {
    const res = await fetch("/api/washers/settlement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        washerId: washer.id,
        businessDate,
      }),
    });
    if (res.ok) {
      setMessage(`Clôture validée pour ${washer.name}.`);
      await loadWashers();
      onChanged();
    }
  }

  async function handleToggleAbsent(washer: WasherSummary) {
    const nextStatus = washer.status === "ABSENT" ? "DISPONIBLE" : "ABSENT";
    const res = await fetch(`/api/washers/${washer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadWashers();
      onChanged();
    }
  }

  async function handleCreateWasher(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/washers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        phone: newPhone,
        commissionType: newCommType,
        commissionRate: Number(newCommRate),
        fixedBonusFcfa: Number(newFixedBonus),
      }),
    });
    if (res.ok) {
      setShowAddWasher(false);
      setNewName("");
      setNewPhone("");
      setMessage("Nouveau laveur ajouté.");
      await loadWashers();
      onChanged();
    }
  }

  const totals = washers.reduce(
    (acc, w) => ({
      vehicles: acc.vehicles + w.stats.vehiclesCount,
      revenue: acc.revenue + w.stats.revenueFcfa,
      gross: acc.gross + w.stats.grossCommissionFcfa,
      advances: acc.advances + w.stats.advancesFcfa,
      net: acc.net + w.stats.netPayableFcfa,
    }),
    { vehicles: 0, revenue: 0, gross: 0, advances: 0, net: 0 }
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">
            Clôture Laveurs & Popote du jour
          </h2>
          <p className="text-xs font-medium text-slate-500">
            Calcul automatique des commissions, avances déduites et net espèces à remettre
          </p>
        </div>
        {userRole === "ADMIN" && (
          <button
            onClick={() => setShowAddWasher(!showAddWasher)}
            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center gap-2 hover:bg-slate-800 transition"
          >
            <UserPlus className="w-4 h-4" />
            Ajouter un laveur
          </button>
        )}
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold flex justify-between">
          <span>{message}</span>
          <button onClick={() => setMessage("")} className="text-xs underline">
            OK
          </button>
        </div>
      )}

      {/* Formulaire ajout laveur (ADMIN) */}
      {showAddWasher && userRole === "ADMIN" && (
        <form
          onSubmit={handleCreateWasher}
          className="bg-white p-4 rounded-2xl border-2 border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Nom complet *
            </label>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="ex: Seydou Coulibaly"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Téléphone
            </label>
            <input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="+225 07..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Mode rémunération
            </label>
            <select
              value={newCommType}
              onChange={(e) =>
                setNewCommType(e.target.value as "PERCENTAGE" | "FIXED")
              }
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
            >
              <option value="PERCENTAGE">Pourcentage (%)</option>
              <option value="FIXED">Prime fixe / lavage</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              {newCommType === "PERCENTAGE" ? "Taux (%)" : "Prime fixe (FCFA)"}
            </label>
            {newCommType === "PERCENTAGE" ? (
              <input
                type="number"
                min={1}
                max={100}
                value={newCommRate}
                onChange={(e) => setNewCommRate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
            ) : (
              <input
                type="number"
                min={100}
                step={100}
                value={newFixedBonus}
                onChange={(e) => setNewFixedBonus(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
            )}
          </div>
          <button
            type="submit"
            className="py-2.5 px-4 rounded-xl bg-[#009E60] text-white font-bold text-sm hover:bg-[#00824f] transition"
          >
            Enregistrer
          </button>
        </form>
      )}

      {/* Cartes récap globales */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-xs font-bold text-slate-500">Véhicules lavés</div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {totals.vehicles}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-xs font-bold text-slate-500">Commissions brutes</div>
          <div className="text-xl font-black text-slate-900 mt-1">
            {formatFcfa(totals.gross)}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-xs font-bold text-slate-500">Avances / Popote</div>
          <div className="text-xl font-black text-[#F77F00] mt-1">
            -{formatFcfa(totals.advances)}
          </div>
        </div>
        <div className="bg-emerald-950 text-white p-4 rounded-2xl">
          <div className="text-xs font-bold text-emerald-300">
            Total Net Espèces à remettre
          </div>
          <div className="text-xl font-black mt-1">
            {formatFcfa(totals.net)}
          </div>
        </div>
      </div>

      {/* Liste des laveurs */}
      {loading ? (
        <div className="p-8 text-center text-slate-500 font-semibold">
          Chargement des laveurs...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {washers.map((w) => {
            const isSettled = Boolean(w.stats.settlement);
            return (
              <div
                key={w.id}
                className="bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 space-y-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-slate-700" />
                      <h3 className="font-black text-lg text-slate-900">
                        {w.name}
                      </h3>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {w.commissionType === "FIXED"
                        ? `Prime fixe : ${formatFcfa(w.fixedBonusFcfa)} / véhicule`
                        : `Commission : ${w.commissionRate} % du tarif`}
                      {w.phone ? ` • ${w.phone}` : ""}
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleAbsent(w)}
                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold ${
                      w.status === "DISPONIBLE"
                        ? "bg-emerald-100 text-emerald-800"
                        : w.status === "OCCUPE"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {w.status === "DISPONIBLE"
                      ? "Disponible"
                      : w.status === "OCCUPE"
                        ? "En lavage"
                        : "Absent"}
                  </button>
                </div>

                {/* Chiffres du jour */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100 text-center">
                  <div>
                    <div className="text-[11px] font-bold text-slate-500">
                      Véhicules
                    </div>
                    <div className="text-base font-black text-slate-900">
                      {w.stats.vehiclesCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-slate-500">
                      CA généré
                    </div>
                    <div className="text-sm font-black text-slate-800">
                      {formatFcfa(w.stats.revenueFcfa)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-slate-500">
                      Com. brute
                    </div>
                    <div className="text-sm font-black text-emerald-700">
                      {formatFcfa(w.stats.grossCommissionFcfa)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-slate-500">
                      Popote / Av.
                    </div>
                    <div className="text-sm font-black text-[#F77F00]">
                      -{formatFcfa(w.stats.advancesFcfa)}
                    </div>
                  </div>
                </div>

                {/* Avances détaillées */}
                {w.stats.advancesList.length > 0 && (
                  <div className="text-xs space-y-1 bg-amber-50/70 p-2.5 rounded-xl border border-amber-100">
                    <div className="font-bold text-amber-900">
                      Avances du jour :
                    </div>
                    {w.stats.advancesList.map((a) => (
                      <div
                        key={a.id}
                        className="flex justify-between text-amber-950"
                      >
                        <span>
                          {formatTimeFr(a.createdAt)} — {a.reason}
                        </span>
                        <span className="font-bold">
                          {formatFcfa(a.amountFcfa)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Net à remettre & actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <div className="text-xs font-bold text-slate-500">
                      Montant net à remettre en espèces
                    </div>
                    <div className="text-xl font-black text-[#009E60]">
                      {formatFcfa(w.stats.netPayableFcfa)}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setAdvanceModalWasher(w)}
                      className="px-3.5 py-2.5 rounded-xl border-2 border-[#F77F00] text-[#F77F00] hover:bg-amber-50 font-extrabold text-xs flex items-center gap-1.5 transition"
                    >
                      <Plus className="w-4 h-4" />
                      Avance / Popote
                    </button>

                    {userRole === "ADMIN" && (
                      <button
                        type="button"
                        onClick={() => handleSettle(w)}
                        className={`px-3.5 py-2.5 rounded-xl font-extrabold text-xs flex items-center gap-1.5 transition ${
                          isSettled
                            ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                            : "bg-slate-900 hover:bg-slate-800 text-white"
                        }`}
                      >
                        {isSettled ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            Clôturé (Actualiser)
                          </>
                        ) : (
                          <>
                            <Wallet className="w-4 h-4" />
                            Clôturer & Remettre
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Avance / Popote */}
      {advanceModalWasher && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddAdvance}
            className="bg-white w-full max-w-md rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2">
              <Coins className="w-6 h-6 text-[#F77F00]" />
              <h3 className="font-black text-lg">
                Avance / Popote — {advanceModalWasher.name}
              </h3>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Montant (FCFA) *
              </label>
              <input
                type="number"
                required
                min={100}
                step={100}
                value={advanceAmount}
                onChange={(e) => setAdvanceAmount(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border-2 border-slate-300 text-lg font-black"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Motif
              </label>
              <input
                type="text"
                required
                value={advanceReason}
                onChange={(e) => setAdvanceReason(e.target.value)}
                placeholder="Popote midi, transport..."
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setAdvanceModalWasher(null)}
                className="py-3 rounded-xl border border-slate-300 font-bold text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="py-3 rounded-xl bg-[#F77F00] text-white font-black text-sm"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
