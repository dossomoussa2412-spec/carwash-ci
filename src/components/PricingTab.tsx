"use client";

import React, { useState } from "react";
import { Lock, Pencil, Plus, Save, Tag, X } from "lucide-react";
import { BootstrapData } from "@/types/carwash";
import { formatFcfa } from "@/lib/format";

interface PricingTabProps {
  bootstrap: BootstrapData;
  userRole: "ADMIN" | "CAISSIER";
  onUpdated: () => void;
}

const DEFAULT_NEW_CAT_PRICES: Record<string, number> = {
  EXT_SIMPLE: 2500,
  COMPLET_INT_EXT: 4500,
  MOTEUR: 3500,
  PRESSING_LUSTRAGE: 10000,
};

export default function PricingTab({
  bootstrap,
  userRole,
  onUpdated,
}: PricingTabProps) {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Formulaire "+ Nouvelle catégorie"
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [newCatPrices, setNewCatPrices] = useState<Record<string, string>>({});
  const [creatingCat, setCreatingCat] = useState(false);

  function openNewCategoryForm() {
    const initial: Record<string, string> = {};
    for (const srv of bootstrap.services) {
      initial[srv.id] = String(DEFAULT_NEW_CAT_PRICES[srv.code] ?? 2500);
    }
    setNewCatPrices(initial);
    setNewCatName("");
    setNewCatDesc("");
    setErrorMsg("");
    setShowNewCategory(true);
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCreatingCat(true);
    setErrorMsg("");
    setFeedback("");
    try {
      const defaultPrices: Record<string, number> = {};
      for (const srv of bootstrap.services) {
        defaultPrices[srv.id] = Math.max(
          0,
          Math.round(Number(newCatPrices[srv.id] ?? 2500))
        );
      }
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCatName.trim(),
          description: newCatDesc.trim() || null,
          defaultPrices,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la création de la catégorie.");
        return;
      }
      setShowNewCategory(false);
      setNewCatName("");
      setNewCatDesc("");
      setFeedback(
        `Catégorie « ${data.category.name} » créée avec ses tarifs FCFA et disponible immédiatement sur la piste !`
      );
      onUpdated();
    } catch {
      setErrorMsg("Erreur réseau lors de la création.");
    } finally {
      setCreatingCat(false);
    }
  }

  async function savePrice(categoryId: string, serviceId: string) {
    setSaving(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/pricing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId,
          serviceId,
          priceFcfa: Number(priceDraft),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la mise à jour du tarif.");
        return;
      }
      setEditingKey(null);
      setFeedback(
        "Tarif mis à jour en base PostgreSQL et appliqué sur la piste."
      );
      onUpdated();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Tag className="w-5 h-5 text-[#009E60]" />
            Grille Tarifaire & Catégories (FCFA)
          </h2>
          <p className="text-xs text-slate-500">
            {userRole === "ADMIN"
              ? "Ajoutez des catégories de véhicules ou cliquez sur un montant pour modifier le tarif en FCFA"
              : "Consultation seule — Seul le Propriétaire (ADMIN) peut modifier les tarifs ou ajouter une catégorie"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {userRole === "ADMIN" ? (
            <button
              type="button"
              onClick={() =>
                showNewCategory
                  ? setShowNewCategory(false)
                  : openNewCategoryForm()
              }
              className="px-4 py-2.5 rounded-xl bg-[#009E60] hover:bg-[#00824f] text-white text-sm font-black flex items-center gap-2 shadow transition"
            >
              <Plus className="w-4 h-4" />
              + Nouvelle catégorie
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
              <Lock className="w-3.5 h-3.5" /> Lecture seule (Caissier)
            </span>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold flex justify-between gap-2">
          <span>{feedback}</span>
          <button onClick={() => setFeedback("")} className="text-xs underline">
            Fermer
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-bold flex justify-between gap-2">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg("")} className="text-xs underline">
            Fermer
          </button>
        </div>
      )}

      {/* Formulaire "+ Nouvelle catégorie" (ADMIN) */}
      {showNewCategory && userRole === "ADMIN" && (
        <form
          onSubmit={handleCreateCategory}
          className="bg-white p-5 rounded-2xl border-2 border-[#009E60] shadow-md space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-black text-base text-slate-900">
              Créer une nouvelle catégorie de véhicule
            </h3>
            <button
              type="button"
              onClick={() => setShowNewCategory(false)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Nom de la catégorie *
              </label>
              <input
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Ex : Tricycle, Bus / Car, Moto-taxi..."
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-[#009E60] focus:outline-none text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Description (optionnelle)
              </label>
              <input
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Ex : Transport urbain, gros gabarit..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
              />
            </div>
          </div>

          <div>
            <div className="text-xs font-extrabold text-slate-700 mb-2">
              Tarifs initiaux par formule (en FCFA)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {bootstrap.services.map((srv) => (
                <div
                  key={srv.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {srv.name}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      step={100}
                      required
                      value={newCatPrices[srv.id] ?? "2500"}
                      onChange={(e) =>
                        setNewCatPrices((prev) => ({
                          ...prev,
                          [srv.id]: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-black"
                    />
                    <span className="text-xs font-extrabold text-slate-500">
                      FCFA
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewCategory(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={creatingCat}
              className="px-5 py-2.5 rounded-xl bg-[#009E60] hover:bg-[#00824f] text-white text-sm font-black transition disabled:opacity-60"
            >
              {creatingCat
                ? "Création..."
                : "Créer catégorie & initialiser les tarifs"}
            </button>
          </div>
        </form>
      )}

      {/* Tableau matriciel des tarifs */}
      <div className="bg-white rounded-2xl border-2 border-slate-200 overflow-x-auto shadow-sm">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="bg-slate-950 text-white text-xs uppercase tracking-wider">
              <th className="p-4 font-extrabold">Catégorie de véhicule</th>
              {bootstrap.services.map((srv) => (
                <th key={srv.id} className="p-4 font-extrabold">
                  {srv.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {bootstrap.categories.map((cat) => (
              <tr key={cat.id} className="hover:bg-slate-50">
                <td className="p-4">
                  <div className="font-black text-sm text-slate-900">
                    {cat.name}
                  </div>
                  {cat.description && (
                    <div className="text-[11px] text-slate-500">
                      {cat.description}
                    </div>
                  )}
                </td>
                {bootstrap.services.map((srv) => {
                  const row = bootstrap.prices.find(
                    (p) => p.categoryId === cat.id && p.serviceId === srv.id
                  );
                  const key = `${cat.id}_${srv.id}`;
                  const isEditing = editingKey === key;

                  return (
                    <td key={srv.id} className="p-4">
                      {isEditing && userRole === "ADMIN" ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step={100}
                            min={0}
                            value={priceDraft}
                            onChange={(e) => setPriceDraft(e.target.value)}
                            className="w-24 px-2.5 py-1.5 rounded-lg border-2 border-[#009E60] text-sm font-black"
                            autoFocus
                          />
                          <button
                            disabled={saving}
                            onClick={() => savePrice(cat.id, srv.id)}
                            className="p-2 rounded-lg bg-[#009E60] text-white hover:bg-[#00824f]"
                            title="Enregistrer"
                          >
                            <Save className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingKey(null)}
                            className="p-2 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300"
                            title="Annuler"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={userRole !== "ADMIN"}
                          onClick={() => {
                            if (userRole === "ADMIN") {
                              setEditingKey(key);
                              setPriceDraft(String(row?.priceFcfa ?? 0));
                            }
                          }}
                          className={`px-3 py-2 rounded-xl text-sm font-black inline-flex items-center gap-1.5 transition ${
                            userRole === "ADMIN"
                              ? "bg-emerald-50 text-emerald-950 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
                              : "bg-slate-100 text-slate-800 cursor-default"
                          }`}
                        >
                          <span>{formatFcfa(row?.priceFcfa ?? 0)}</span>
                          {userRole === "ADMIN" && (
                            <Pencil className="w-3.5 h-3.5 text-emerald-700 opacity-70" />
                          )}
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
