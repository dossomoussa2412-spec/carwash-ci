import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const q = String(req.nextUrl.searchParams.get("q") || "").trim().toUpperCase();
  if (!q) {
    return NextResponse.json({ vehicles: [] });
  }

  try {
    const vehicles = await prisma.vehicle.findMany({
      where: {
        OR: [
          { plateNumber: { contains: q, mode: "insensitive" } },
          { brandModel: { contains: q, mode: "insensitive" } },
          { customer: { name: { contains: q, mode: "insensitive" } } },
          { customer: { phone: { contains: q, mode: "insensitive" } } },
        ],
      },
      include: {
        category: true,
        customer: true,
        tickets: {
          orderBy: { createdAt: "desc" },
          take: 3,
          include: { service: true },
        },
      },
      take: 8,
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ vehicles });
  } catch (error) {
    console.error("Vehicle lookup error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la recherche de plaque." },
      { status: 500 }
    );
  }
}
