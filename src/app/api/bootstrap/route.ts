import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAbidjanDateString } from "@/lib/format";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [categories, services, prices, washers, fleetCustomers, lowStockItems] =
      await Promise.all([
        prisma.vehicleCategory.findMany({
          where: { active: true },
          orderBy: { sortOrder: "asc" },
        }),
        prisma.washService.findMany({
          where: { active: true },
          orderBy: { sortOrder: "asc" },
        }),
        prisma.servicePrice.findMany({
          where: { active: true },
        }),
        prisma.washer.findMany({
          where: { active: true },
          orderBy: { name: "asc" },
        }),
        prisma.customer.findMany({
          where: { type: "FLOTTE" },
          orderBy: { name: "asc" },
          select: { id: true, name: true, companyName: true, phone: true },
        }),
        prisma.stockItem.findMany({
          orderBy: { name: "asc" },
        }),
      ]);

    const lowStockCount = lowStockItems.filter(
      (i) => i.quantity <= i.minAlert
    ).length;

    return NextResponse.json({
      today: getAbidjanDateString(),
      categories,
      services,
      prices,
      washers,
      fleetCustomers,
      lowStockCount,
      station: {
        name: process.env.NEXT_PUBLIC_STATION_NAME || "IVOIRE CAR WASH PRO",
        city: process.env.NEXT_PUBLIC_STATION_CITY || "Abidjan, Côte d'Ivoire",
        phone: process.env.NEXT_PUBLIC_STATION_PHONE || "+225 07 08 09 10 11",
        slogan:
          process.env.NEXT_PUBLIC_STATION_SLOGAN ||
          "Propreté éclatante, service rapide",
      },
    });
  } catch (error) {
    console.error("Bootstrap error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement des référentiels." },
      { status: 500 }
    );
  }
}
