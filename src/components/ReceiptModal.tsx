"use client";

import React, { useState } from "react";
import { Printer, MessageCircle, X, Gift } from "lucide-react";
import { StationInfo, WashTicket } from "@/types/carwash";
import {
  buildWhatsAppReceiptUrl,
  formatDateTimeFr,
  formatFcfa,
  PAYMENT_METHOD_LABELS,
  TICKET_STATUS_LABELS,
} from "@/lib/format";

interface ReceiptModalProps {
  ticket: WashTicket | null;
  station: StationInfo;
  onClose: () => void;
}

export default function ReceiptModal({
  ticket,
  station,
  onClose,
}: ReceiptModalProps) {
  const [phoneInput, setPhoneInput] = useState(
    ticket?.customer?.phone || ""
  );

  if (!ticket) return null;

  const statusLabel = TICKET_STATUS_LABELS[ticket.status] || ticket.status;
  const paymentLabel = ticket.paymentMethod
    ? PAYMENT_METHOD_LABELS[ticket.paymentMethod] || ticket.paymentMethod
    : null;

  const loyaltyCount = ticket.vehicle?.loyaltyCycleCount ?? 0;
  const loyaltyInfo = ticket.isLoyaltyFree
    ? "10e lavage fidélité OFFERT !"
    : `${loyaltyCount}/10 lavages vers la gratuité`;

  const whatsappUrl = buildWhatsAppReceiptUrl({
    phone: phoneInput,
    stationName: station.name,
    ticketNumber: ticket.ticketNumber,
    plateNumber: ticket.plateNumber,
    serviceName: ticket.service.name,
    categoryName: ticket.category.name,
    amountFcfa: ticket.finalPriceFcfa,
    statusLabel,
    paymentLabel,
    loyaltyInfo,
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white no-print">
          <h3 className="font-extrabold text-base">
            Reçu & Partage WhatsApp
          </h3>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800 transition"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Zone imprimable format ticket caisse 80mm */}
          <div
            id="printable-receipt"
            className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl p-4 font-mono text-xs text-slate-900 space-y-2.5"
          >
            <div className="text-center border-b border-dashed border-slate-400 pb-2.5">
              <div className="text-sm font-black tracking-wide uppercase">
                {station.name}
              </div>
              <div className="text-[11px] text-slate-600">{station.city}</div>
              <div className="text-[11px] text-slate-600">
                Tél : {station.phone}
              </div>
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-400 pb-2.5">
              <div className="flex justify-between">
                <span>Ticket N° :</span>
                <span className="font-bold">{ticket.ticketNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Date :</span>
                <span>{formatDateTimeFr(ticket.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span>Statut :</span>
                <span className="font-bold uppercase">{statusLabel}</span>
              </div>
              {ticket.washer && (
                <div className="flex justify-between">
                  <span>Laveur :</span>
                  <span>{ticket.washer.name}</span>
                </div>
              )}
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-400 pb-2.5">
              <div className="flex justify-between text-sm font-black">
                <span>PLAQUE :</span>
                <span>{ticket.plateNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Catégorie :</span>
                <span>{ticket.category.name}</span>
              </div>
              {ticket.vehicle?.brandModel && (
                <div className="flex justify-between">
                  <span>Véhicule :</span>
                  <span>
                    {ticket.vehicle.brandModel}{" "}
                    {ticket.vehicle.color ? `(${ticket.vehicle.color})` : ""}
                  </span>
                </div>
              )}
              {ticket.customer && (
                <div className="flex justify-between">
                  <span>Client :</span>
                  <span>{ticket.customer.name}</span>
                </div>
              )}
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-400 pb-2.5">
              <div className="font-bold">{ticket.service.name}</div>
              <div className="flex justify-between">
                <span>Tarif de base :</span>
                <span>{formatFcfa(ticket.basePriceFcfa)}</span>
              </div>
              {ticket.discountFcfa > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Remise Fidélité (10e) :</span>
                  <span>-{formatFcfa(ticket.discountFcfa)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-black pt-1">
                <span>TOTAL NET :</span>
                <span>{formatFcfa(ticket.finalPriceFcfa)}</span>
              </div>
              {paymentLabel && (
                <div className="flex justify-between pt-1">
                  <span>Paiement :</span>
                  <span className="font-bold">{paymentLabel}</span>
                </div>
              )}
            </div>

            <div className="text-center pt-1 space-y-1">
              <div className="inline-flex items-center gap-1 font-bold text-[11px]">
                <Gift className="w-3.5 h-3.5" />
                {loyaltyInfo}
              </div>
              <div className="text-[10px] text-slate-600">
                {station.slogan} — Merci et à très bientôt !
              </div>
            </div>
          </div>

          {/* Envoi WhatsApp */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 space-y-2.5 no-print">
            <label className="block text-xs font-extrabold text-emerald-900">
              Numéro WhatsApp du client (ex: 07 08 09 10 11)
            </label>
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="+225 07 XX XX XX XX"
              className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm font-semibold focus:outline-none focus:border-emerald-600"
            />
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center justify-center gap-2 py-3.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition"
              >
                <Printer className="w-4 h-4" />
                Imprimer ticket
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 py-3.5 px-3 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-white font-extrabold text-sm shadow transition"
              >
                <MessageCircle className="w-4 h-4" />
                Envoyer WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
