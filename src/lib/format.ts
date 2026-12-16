export function formatFcfa(amount: number | null | undefined): string {
  const val = Math.round(Number(amount ?? 0));
  const formatted = val
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${formatted} FCFA`;
}

export function getAbidjanDateString(date: Date = new Date()): string {
  // Cote d'Ivoire is UTC+0 (Africa/Abidjan) all year round
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Abidjan",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

export function formatDateTimeFr(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("fr-CI", {
    timeZone: "Africa/Abidjan",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatTimeFr(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("fr-CI", {
    timeZone: "Africa/Abidjan",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function normalizePlate(plate: string): string {
  return plate.trim().toUpperCase().replace(/\s+/g, " ");
}

export const TICKET_STATUS_LABELS: Record<string, string> = {
  WAITING: "En attente",
  IN_PROGRESS: "En cours",
  READY: "Prêt / Terminé",
  DELIVERED: "Livré & Payé",
  CANCELLED: "Annulé",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  ESPECES: "Espèces",
  WAVE: "Wave",
  ORANGE_MONEY: "Orange Money",
  MTN_MOMO: "MTN MoMo",
  MOOV_MONEY: "Moov Money",
  ABONNEMENT_FLOTTE: "Abonnement / Flotte B2B",
};

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  EAU: "Eau",
  ELECTRICITE: "Électricité",
  PRODUITS: "Produits",
  DIVERS: "Divers",
};

export function cleanPhoneForWhatsApp(phone?: string | null): string {
  if (!phone) return "";
  let digits = phone.replace(/[^\d]/g, "");
  // Cote d'Ivoire 10-digit numbers without 225 prefix
  if (digits.length === 10 && digits.startsWith("0")) {
    digits = `225${digits}`;
  }
  return digits;
}

export function buildWhatsAppReceiptUrl(params: {
  phone?: string | null;
  stationName?: string;
  ticketNumber: string;
  plateNumber: string;
  serviceName: string;
  categoryName: string;
  amountFcfa: number;
  statusLabel: string;
  paymentLabel?: string | null;
  loyaltyInfo?: string | null;
}): string {
  const station = params.stationName || process.env.NEXT_PUBLIC_STATION_NAME || "IVOIRE CAR WASH PRO";
  const lines = [
    `*${station}*`,
    `Ticket : *${params.ticketNumber}*`,
    `Plaque : *${params.plateNumber}* (${params.categoryName})`,
    `Prestation : ${params.serviceName}`,
    `Montant : *${formatFcfa(params.amountFcfa)}*`,
    `Statut : *${params.statusLabel}*`,
  ];
  if (params.paymentLabel) {
    lines.push(`Paiement : ${params.paymentLabel}`);
  }
  if (params.loyaltyInfo) {
    lines.push(`Fidélité : ${params.loyaltyInfo}`);
  }
  lines.push(`Merci pour votre confiance !`);

  const text = encodeURIComponent(lines.join("\n"));
  const cleanedPhone = cleanPhoneForWhatsApp(params.phone);
  return cleanedPhone ? `https://wa.me/${cleanedPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}
