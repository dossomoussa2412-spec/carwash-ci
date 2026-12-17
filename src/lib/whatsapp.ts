export function buildCarWashWhatsAppUrl(params: {
  phone?: string | null;
  customerName?: string | null;
  plateNumber: string;
}) {
  if (!params.phone) return null;

  let digits = params.phone.replace(/\D/g, "");

  if (digits.length === 10) {
    digits = `225${digits}`;
  }

  const name = params.customerName ? ` ${params.customerName}` : "";
  const message = `Bonjour${name}, votre véhicule (${params.plateNumber}) est lavé et prêt à être récupéré chez Ivoire Car Wash. Merci de votre confiance !`;

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
