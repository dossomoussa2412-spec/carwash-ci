import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ivoire Car Wash Pro — Gestion Station de Lavage Auto (FCFA)",
  description:
    "Application de gestion complète de station de lavage auto adaptée à la Côte d'Ivoire : piste rapide, Mobile Money, commissions laveurs, fidélité, flottes VTC et Rapport Z.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-slate-100 text-slate-900">
        {children}
      </body>
    </html>
  );
}
