"use client";

import React, { useState } from "react";
import {
  Banknote,
  Building2,
  CheckCircle2,
  Smartphone,
  X,
} from "lucide-react";
import { PaymentMethod, WashTicket } from "@/types/carwash";
import { formatFcfa } from "@/lib/format";

interface PaymentModalProps {
  ticket: WashTicket | null;
  onClose: () => void;
  onConfirm: (ticketId: string, method: PaymentMethod) => Promise<void>;
}

const PAYMENT_OPTIONS: Array<{
  method: PaymentMethod;
  label: string;
  sublabel: string;
  style: string;
  icon: "cash" | "mobile" | "fleet";
}> = [
  {
    method: "ESPECES",
    label: "Espèces",
    sublabel: "Caisse liquide FCFA",
    style: "border-emerald-500 bg-emerald-50 text-emerald-950 hover:bg-emerald-100",
    icon: "cash",
  },
  {
    method: "WAVE",
    label: "Wave",
    sublabel: "Mobile Money Wave CI",
    style: "border-sky-500 bg-sky-50 text-sky-950 hover:bg-sky-100",
    icon: "mobile",
  },
  {
    method: "ORANGE_MONEY",
    label: "Orange Money",
    sublabel: "OM Côte d'Ivoire",
    style: "border-orange-500 bg-orange-50 text-orange-950 hover:bg-orange-100",
    icon: "mobile",
  },
  {
    method: "MTN_MOMO",
    label: "MTN MoMo",
    sublabel: "MTN Mobile Money",
    style: "border-yellow-500 bg-yellow-50 text-yellow-950 hover:bg-yellow-100",
    icon: "mobile",
  },
  {
    method: "MOOV_MONEY",
    label: "Moov Money",
    sublabel: "Moov Africa Flooz",
    style: "border-blue-500 bg-blue-50 text-blue-950 hover:bg-blue-100",
    icon: "mobile",
  },
  {
    method: "ABONNEMENT_FLOTTE",
    label: "Abonnement / Flotte B2B",
    sublabel: "Imputation compte VTC / Société",
    style: "border-indigo-500 bg-indigo-50 text-indigo-950 hover:bg-indigo-100",
    icon: "fleet",
  },
];

export default function PaymentModal({
  ticket,
  onClose,
  onConfirm,
}: PaymentModalProps) {
  const [selected, setSelected] = useState<PaymentMethod>(
    ticket?.customer?.type === "FLOTTE" ? "ABONNEMENT_FLOTTE" : "ESPECES"
  );
  const [loading, setLoading] = useState(false);

  if (!ticket) return null;

  async function handleConfirm() {
    if (!ticket) return;
    setLoading(true);
    try {
      await onConfirm(ticket.id, selected);
      onClose();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-slate-950 text-white">
          <div>
            <h3 className="font-black text-base">
              Encaisser & Livrer — {ticket.plateNumber}
            </h3>
            <p className="text-xs text-slate-300">
              {ticket.ticketNumber} • {ticket.service.name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-4 rounded-2xl bg-slate-100 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-600">
              Montant à encaisser
            </span>
            <span className="text-2xl font-black text-[#009E60]">
              {formatFcfa(ticket.finalPriceFcfa)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {PAYMENT_OPTIONS.map((opt) => {
              const isSelected = selected === opt.method;
              return (
                <button
                  key={opt.method}
                  type="button"
                  onClick={() => setSelected(opt.method)}
                  className={`p-3.5 rounded-2xl border-2 text-left transition flex flex-col gap-1 ${
                    opt.style
                  } ${isSelected ? "ring-4 ring-slate-900/20 scale-[1.01]" : "opacity-85"}`}
                >
                  <div className="flex items-center justify-between">
                    {opt.icon === "cash" ? (
                      <Banknote className="w-5 h-5" />
                    ) : opt.icon === "fleet" ? (
                      <Building2 className="w-5 h-5" />
                    ) : (
                      <Smartphone className="w-5 h-5" />
                    )}
                    {isSelected && <CheckCircle2 className="w-5 h-5" />}
                  </div>
                  <div className="text-sm font-black">{opt.label}</div>
                  <div className="text-[11px] opacity-80">{opt.sublabel}</div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleConfirm}
            className="w-full py-4 rounded-2xl bg-[#009E60] hover:bg-[#00824f] text-white font-black text-base shadow-lg transition disabled:opacity-60"
          >
            {loading
              ? "Validation en cours..."
              : `Confirmer Livré & Payé (${formatFcfa(ticket.finalPriceFcfa)})`}
          </button>
        </div>
      </div>
    </div>
  );
}
