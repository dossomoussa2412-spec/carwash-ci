import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [categories, services, prices] = await Promise.all([
      prisma.vehicleCategory.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.washService.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.servicePrice.findMany({
        include: { category: true, service: true },
      }),
    ]);
    return NextResponse.json({ categories, services, prices });
  } catch (error) {
    console.error("GET /api/pricing error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement des tarifs." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  // Seul le propriétaire ADMIN peut modifier la grille tarifaire
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const categoryId = String(body.categoryId || "");
    const serviceId = String(body.serviceId || "");
    const priceFcfa = Number(body.priceFcfa);
    const durationMin =
      body.durationMin !== undefined ? Number(body.durationMin) : undefined;

    if (!categoryId || !serviceId || isNaN(priceFcfa) || priceFcfa < 0) {
      return NextResponse.json(
        { error: "Données tarifaires invalides." },
        { status: 400 }
      );
    }

    const updated = await prisma.servicePrice.upsert({
      where: { categoryId_serviceId: { categoryId, serviceId } },
      update: {
        priceFcfa: Math.round(priceFcfa),
        ...(durationMin && !isNaN(durationMin) ? { durationMin } : {}),
      },
      create: {
        categoryId,
        serviceId,
        priceFcfa: Math.round(priceFcfa),
        durationMin: durationMin || 25,
      },
      include: { category: true, service: true },
    });

    await logAudit({
      userId: auth.user.id,
      action: "UPDATE_PRICE",
      entity: "ServicePrice",
      entityId: updated.id,
      details: `${updated.category.name} / ${updated.service.name} -> ${updated.priceFcfa} FCFA`,
    });

    return NextResponse.json({ price: updated });
  } catch (error) {
    console.error("PATCH /api/pricing error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du tarif." },
      { status: 500 }
    );
  }
}
