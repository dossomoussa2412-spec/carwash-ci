"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Package,
  Plus,
  Receipt,
  Trash2,
} from "lucide-react";
import { EXPENSE_CATEGORY_LABELS, formatFcfa, formatTimeFr } from "@/lib/format";

interface StockItem {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  minAlert: number;
  unitCostFcfa: number;
  isLowStock: boolean;
}

interface ExpenseItem {
  id: string;
  category: "EAU" | "ELECTRICITE" | "PRODUITS" | "DIVERS";
  description: string;
  amountFcfa: number;
  createdAt: string;
  recordedBy?: { name: string };
}

interface StockExpensesTabProps {
  businessDate: string;
  userRole: "ADMIN" | "CAISSIER";
  onChanged: () => void;
}

export default function StockExpensesTab({
  businessDate,
  userRole,
  onChanged,
}: StockExpensesTabProps) {
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [totalExpenses, setTotalExpenses] = useState(0);

  const [expCategory, setExpCategory] = useState<
    "EAU" | "ELECTRICITE" | "PRODUITS" | "DIVERS"
  >("EAU");
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");

  const [newProdName, setNewProdName] = useState("");
  const [newProdUnit, setNewProdUnit] = useState("L");
  const [newProdQty, setNewProdQty] = useState("5");
  const [newProdMin, setNewProdMin] = useState("2");
  const [showNewProd, setShowNewProd] = useState(false);

  const loadData = useCallback(async () => {
    const [sRes, eRes] = await Promise.all([
      fetch("/api/stock"),
      fetch(`/api/expenses?date=${businessDate}`),
    ]);
    if (sRes.ok) {
      const sData = await sRes.json();
      setStockItems(sData.items || []);
    }
    if (eRes.ok) {
      const eData = await eRes.json();
      setExpenses(eData.expenses || []);
      setTotalExpenses(eData.totalFcfa || 0);
    }
  }, [businessDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleStockMove(
    itemId: string,
    type: "ENTREE" | "SORTIE",
    qty: number
  ) {
    const res = await fetch("/api/stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stockItemId: itemId,
        type,
        quantity: qty,
      }),
    });
    if (res.ok) {
      await loadData();
      onChanged();
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_ITEM",
        name: newProdName,
        unit: newProdUnit,
        quantity: Number(newProdQty),
        minAlert: Number(newProdMin),
      }),
    });
    if (res.ok) {
      setShowNewProd(false);
      setNewProdName("");
      await loadData();
      onChanged();
    }
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businessDate,
        category: expCategory,
        description: expDesc,
        amountFcfa: Number(expAmount),
      }),
    });
    if (res.ok) {
      setExpDesc("");
      setExpAmount("");
      await loadData();
      onChanged();
    }
  }

  async function handleDeleteExpense(id: string) {
    const res = await fetch(`/api/expenses?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadData();
      onChanged();
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Colonne Stocks Consommables */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-[#009E60]" />
              Stocks Consommables
            </h2>
            <p className="text-xs text-slate-500">
              Suivi des produits avec alerte de stock bas
            </p>
          </div>
          {userRole === "ADMIN" && (
            <button
              onClick={() => setShowNewProd(!showNewProd)}
              className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> Produit
            </button>
          )}
        </div>

        {showNewProd && userRole === "ADMIN" && (
          <form
            onSubmit={handleCreateProduct}
            className="bg-white p-3.5 rounded-2xl border-2 border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            <input
              required
              value={newProdName}
              onChange={(e) => setNewProdName(e.target.value)}
              placeholder="Nom produit"
              className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium"
            />
            <input
              required
              value={newProdUnit}
              onChange={(e) => setNewProdUnit(e.target.value)}
              placeholder="Unité (L, Pièce)"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium"
            />
            <input
              type="number"
              step="0.5"
              required
              value={newProdQty}
              onChange={(e) => setNewProdQty(e.target.value)}
              placeholder="Qté"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
            />
            <input
              type="number"
              step="0.5"
              required
              value={newProdMin}
              onChange={(e) => setNewProdMin(e.target.value)}
              placeholder="Seuil alerte"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
            />
            <button
              type="submit"
              className="col-span-2 sm:col-span-3 py-2 rounded-xl bg-[#009E60] text-white font-bold text-sm"
            >
              Créer le produit
            </button>
          </form>
        )}

        <div className="space-y-2.5">
          {stockItems.map((item) => (
            <div
              key={item.id}
              className={`bg-white p-4 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                item.isLowStock
                  ? "border-red-300 bg-red-50/40"
                  : "border-slate-200"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-black text-sm text-slate-900">
                    {item.name}
                  </span>
                  {item.isLowStock && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black">
                      <AlertTriangle className="w-3 h-3" /> STOCK BAS
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Reste :{" "}
                  <strong className="text-slate-900 text-sm">
                    {item.quantity} {item.unit}
                  </strong>{" "}
                  (seuil : {item.minAlert} {item.unit})
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleStockMove(item.id, "SORTIE", 1)}
                  className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold text-xs flex items-center gap-1 transition"
                  title="Déclarer consommation de 1 unité"
                >
                  <ArrowDownCircle className="w-4 h-4" /> -1
                </button>
                {userRole === "ADMIN" && (
                  <button
                    onClick={() => handleStockMove(item.id, "ENTREE", 5)}
                    className="px-3 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-extrabold text-xs flex items-center gap-1 transition"
                    title="Réapprovisionner +5 unités"
                  >
                    <ArrowUpCircle className="w-4 h-4" /> +5
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Colonne Dépenses Journalières */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#F77F00]" />
              Dépenses du Jour
            </h2>
            <p className="text-xs text-slate-500">
              Eau, Électricité (CIE), Produits & Divers en FCFA
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-sm font-black">
            Total : {formatFcfa(totalExpenses)}
          </div>
        </div>

        <form
          onSubmit={handleAddExpense}
          className="bg-white p-4 rounded-2xl border-2 border-slate-200 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={expCategory}
              onChange={(e) =>
                setExpCategory(
                  e.target.value as "EAU" | "ELECTRICITE" | "PRODUITS" | "DIVERS"
                )
              }
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
            >
              <option value="EAU">Eau (SODECI / Citerne)</option>
              <option value="ELECTRICITE">Électricité (CIE)</option>
              <option value="PRODUITS">Produits lavage</option>
              <option value="DIVERS">Divers</option>
            </select>
            <input
              required
              type="number"
              min={50}
              step={50}
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="Montant FCFA *"
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-black"
            />
            <button
              type="submit"
              className="py-2.5 px-4 rounded-xl bg-[#F77F00] hover:bg-[#d96f00] text-white font-black text-sm transition"
            >
              + Ajouter Dépense
            </button>
          </div>
          <input
            required
            value={expDesc}
            onChange={(e) => setExpDesc(e.target.value)}
            placeholder="Détail de la dépense (ex: Recharge compteur CIE, achat éponges...)"
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
          />
        </form>

        <div className="space-y-2">
          {expenses.length === 0 ? (
            <div className="p-6 text-center bg-white rounded-2xl border border-slate-200 text-sm text-slate-500">
              Aucune dépense enregistrée aujourd&apos;hui.
            </div>
          ) : (
            expenses.map((exp) => (
              <div
                key={exp.id}
                className="bg-white p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-black">
                      {EXPENSE_CATEGORY_LABELS[exp.category] || exp.category}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {exp.description}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {formatTimeFr(exp.createdAt)} • Par{" "}
                    {exp.recordedBy?.name || "—"}
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-black text-sm text-red-600">
                    -{formatFcfa(exp.amountFcfa)}
                  </span>
                  {userRole === "ADMIN" && (
                    <button
                      onClick={() => handleDeleteExpense(exp.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                      title="Supprimer (Admin)"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
