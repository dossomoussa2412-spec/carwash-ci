"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  Building2,
  CheckCircle2,
  FileBarChart2,
  Lock,
  ShieldAlert,
  Smartphone,
  TrendingUp,
} from "lucide-react";
import { formatDateTimeFr, formatFcfa } from "@/lib/format";

interface ZReportData {
  businessDate: string;
  totalTickets: number;
  pendingTicketsCount: number;
  totalRevenueFcfa: number;
  cashFcfa: number;
  waveFcfa: number;
  orangeMoneyFcfa: number;
  mtnMomoFcfa: number;
  moovMoneyFcfa: number;
  mobileMoneyTotalFcfa: number;
  fleetFcfa: number;
  totalCommissionsFcfa: number;
  totalAdvancesFcfa: number;
  totalExpensesFcfa: number;
  netResultFcfa: number;
  netCashInDrawerFcfa: number;
  byCategory: Array<{ name: string; count: number; total: number }>;
  closure?: {
    id: string;
    closedAt: string;
    notes?: string | null;
    closedBy?: { name: string };
  } | null;
  recentClosures: Array<{
    id: string;
    businessDate: string;
    totalTickets: number;
    totalRevenueFcfa: number;
    cashFcfa: number;
    waveFcfa: number;
    orangeMoneyFcfa: number;
    mtnMomoFcfa: number;
    moovMoneyFcfa: number;
    totalCommissionsFcfa: number;
    totalExpensesFcfa: number;
    netResultFcfa: number;
    closedAt: string;
    closedBy?: { name: string };
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    entity: string;
    details?: string | null;
    createdAt: string;
    user?: { name: string; role: string } | null;
  }>;
}

interface ZReportTabProps {
  businessDate: string;
  onDateChange: (d: string) => void;
}

export default function ZReportTab({
  businessDate,
  onDateChange,
}: ZReportTabProps) {
  const [data, setData] = useState<ZReportData | null>(null);
  const [notes, setNotes] = useState("");
  const [closing, setClosing] = useState(false);
  const [msg, setMsg] = useState("");

  const loadReport = useCallback(async () => {
    const res = await fetch(`/api/reports/z?date=${businessDate}`);
    if (res.ok) {
      const json = await res.json();
      setData(json);
    }
  }, [businessDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  async function handleCloseDay() {
    setClosing(true);
    try {
      const res = await fetch("/api/reports/z", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessDate, notes }),
      });
      if (res.ok) {
        setMsg("Rapport Z clôturé et archivé avec succès !");
        await loadReport();
      }
    } finally {
      setClosing(false);
    }
  }

  if (!data) {
    return (
      <div className="p-8 text-center text-slate-500 font-semibold">
        Calcul du Rapport Z en cours...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <FileBarChart2 className="w-6 h-6 text-[#009E60]" />
            Rapport Z & Clôture de Caisse
          </h2>
          <p className="text-xs text-slate-500">
            Synthèse financière journalière, ventilation Mobile Money / Espèces et marge nette
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={businessDate}
            onChange={(e) => onDateChange(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
          />
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold">
          {msg}
        </div>
      )}

      {/* KPI Principaux */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-950 text-white p-5 rounded-2xl shadow">
          <div className="text-xs font-bold text-slate-400 uppercase">
            Chiffre d&apos;Affaires Encaissé
          </div>
          <div className="text-2xl font-black mt-1 text-emerald-400">
            {formatFcfa(data.totalRevenueFcfa)}
          </div>
          <div className="text-xs text-slate-300 mt-1">
            {data.totalTickets} ticket(s) payé(s) • {data.pendingTicketsCount} en piste
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border-2 border-emerald-200">
          <div className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
            <Banknote className="w-4 h-4 text-emerald-600" /> Espèces encaissées
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {formatFcfa(data.cashFcfa)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Reste caisse théorique : {formatFcfa(data.netCashInDrawerFcfa)}
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border-2 border-sky-200">
          <div className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
            <Smartphone className="w-4 h-4 text-sky-600" /> Total Mobile Money
          </div>
          <div className="text-2xl font-black text-sky-900 mt-1">
            {formatFcfa(data.mobileMoneyTotalFcfa)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Wave + Orange + MTN + Moov
          </div>
        </div>

        <div className="bg-emerald-900 text-white p-5 rounded-2xl shadow">
          <div className="text-xs font-bold text-emerald-200 uppercase flex items-center gap-1">
            <TrendingUp className="w-4 h-4" /> Résultat Net Estimé
          </div>
          <div className="text-2xl font-black mt-1">
            {formatFcfa(data.netResultFcfa)}
          </div>
          <div className="text-xs text-emerald-200 mt-1">
            CA - Commissions - Dépenses
          </div>
        </div>
      </div>

      {/* Détail Paiements & Charges */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white p-5 rounded-2xl border-2 border-slate-200 space-y-3">
          <h3 className="font-black text-base text-slate-900">
            Ventilation par Mode de Paiement
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between p-2.5 rounded-xl bg-emerald-50 font-bold">
              <span>Espèces (Cash)</span>
              <span>{formatFcfa(data.cashFcfa)}</span>
            </div>
            <div className="flex justify-between p-2.5 rounded-xl bg-sky-50 font-bold">
              <span>Wave</span>
              <span>{formatFcfa(data.waveFcfa)}</span>
            </div>
            <div className="flex justify-between p-2.5 rounded-xl bg-orange-50 font-bold">
              <span>Orange Money</span>
              <span>{formatFcfa(data.orangeMoneyFcfa)}</span>
            </div>
            <div className="flex justify-between p-2.5 rounded-xl bg-yellow-50 font-bold">
              <span>MTN MoMo</span>
              <span>{formatFcfa(data.mtnMomoFcfa)}</span>
            </div>
            <div className="flex justify-between p-2.5 rounded-xl bg-blue-50 font-bold">
              <span>Moov Money</span>
              <span>{formatFcfa(data.moovMoneyFcfa)}</span>
            </div>
            <div className="flex justify-between p-2.5 rounded-xl bg-indigo-50 font-bold">
              <span className="flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-indigo-600" />
                Abonnement / Flotte B2B
              </span>
              <span>{formatFcfa(data.fleetFcfa)}</span>
            </div>
          </div>
        </div>

        {/* Charges & Action Clôture Z */}
        <div className="bg-white p-5 rounded-2xl border-2 border-slate-200 space-y-4">
          <h3 className="font-black text-base text-slate-900">
            Charges & Clôture Journalière
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600 font-semibold">
                Total Commissions Laveurs (brutes)
              </span>
              <span className="font-black text-slate-900">
                -{formatFcfa(data.totalCommissionsFcfa)}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600 font-semibold">
                dont Avances / Popote déjà versées
              </span>
              <span className="font-bold text-[#F77F00]">
                {formatFcfa(data.totalAdvancesFcfa)}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600 font-semibold">
                Total Dépenses du jour (Eau, CIE, Divers)
              </span>
              <span className="font-black text-red-600">
                -{formatFcfa(data.totalExpensesFcfa)}
              </span>
            </div>
            <div className="flex justify-between py-2 text-base">
              <span className="font-black text-slate-900">
                Marge Nette Journalière Estimée
              </span>
              <span className="font-black text-[#009E60]">
                {formatFcfa(data.netResultFcfa)}
              </span>
            </div>
          </div>

          {data.closure && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Journée déjà clôturée le{" "}
                {formatDateTimeFr(data.closure.closedAt)} par{" "}
                {data.closure.closedBy?.name || "Admin"}
              </span>
            </div>
          )}

          <div className="space-y-2 pt-1">
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observations de clôture (ex: Écart caisse 0 FCFA)..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="button"
              disabled={closing}
              onClick={handleCloseDay}
              className="w-full py-3.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white font-black text-sm flex items-center justify-center gap-2 transition"
            >
              <Lock className="w-4 h-4" />
              {closing
                ? "Clôture en cours..."
                : data.closure
                  ? "Actualiser la Clôture Z du jour"
                  : "Valider & Clôturer la Caisse (Rapport Z)"}
            </button>
          </div>
        </div>
      </div>

      {/* Historique des clôtures & Journal anti-fraude */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
          <h3 className="font-black text-sm text-slate-900">
            Historique des Clôtures Z
          </h3>
          {data.recentClosures.length === 0 ? (
            <p className="text-xs text-slate-500">
              Aucune clôture archivée pour le moment.
            </p>
          ) : (
            <div className="space-y-2">
              {data.recentClosures.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-black text-slate-900">
                      {c.businessDate} • {c.totalTickets} ticket(s)
                    </div>
                    <div className="text-slate-500">
                      CA : {formatFcfa(c.totalRevenueFcfa)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-[#009E60]">
                      Net : {formatFcfa(c.netResultFcfa)}
                    </div>
                    <div className="text-slate-500">
                      Par {c.closedBy?.name || "Admin"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
          <h3 className="font-black text-sm text-slate-900 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-[#F77F00]" />
            Journal Anti-Fraude (20 dernières actions)
          </h3>
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {data.auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs flex justify-between gap-2"
              >
                <div>
                  <span className="font-black text-slate-800">{log.action}</span>{" "}
                  <span className="text-slate-600">{log.details}</span>
                </div>
                <div className="text-right text-[11px] text-slate-500 shrink-0">
                  <div>{log.user?.name || "Système"}</div>
                  <div>{formatDateTimeFr(log.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
