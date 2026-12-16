import { NextRequest, NextResponse } from "next/server";
import { StockMovementType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [items, movements] = await Promise.all([
      prisma.stockItem.findMany({ orderBy: { name: "asc" } }),
      prisma.stockMovement.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          stockItem: { select: { name: true, unit: true } },
          recordedBy: { select: { name: true } },
        },
      }),
    ]);

    return NextResponse.json({
      items: items.map((i) => ({
        ...i,
        isLowStock: i.quantity <= i.minAlert,
      })),
      movements,
    });
  } catch (error) {
    console.error("GET /api/stock error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement des stocks." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();

    // Création d'un nouvel article (ADMIN)
    if (body.action === "CREATE_ITEM") {
      if (auth.user.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Seul le Propriétaire (ADMIN) peut créer un produit." },
          { status: 403 }
        );
      }
      const name = String(body.name || "").trim();
      const unit = String(body.unit || "L").trim();
      const quantity = Number(body.quantity ?? 0);
      const minAlert = Number(body.minAlert ?? 2);
      const unitCostFcfa = Math.round(Number(body.unitCostFcfa ?? 0));

      if (!name) {
        return NextResponse.json(
          { error: "Nom du produit requis." },
          { status: 400 }
        );
      }

      const item = await prisma.stockItem.create({
        data: { name, unit, quantity, minAlert, unitCostFcfa },
      });

      await logAudit({
        userId: auth.user.id,
        action: "CREATE_STOCK_ITEM",
        entity: "StockItem",
        entityId: item.id,
        details: `${item.name} (${item.quantity} ${item.unit})`,
      });

      return NextResponse.json({ item }, { status: 201 });
    }

    // Mouvement de stock (ENTREE, SORTIE, AJUSTEMENT)
    const stockItemId = String(body.stockItemId || "");
    const type = String(body.type || "SORTIE") as StockMovementType;
    const quantity = Number(body.quantity);
    const reason = body.reason ? String(body.reason).trim() : null;

    if (
      !stockItemId ||
      !["ENTREE", "SORTIE", "AJUSTEMENT"].includes(type) ||
      isNaN(quantity) ||
      quantity <= 0
    ) {
      return NextResponse.json(
        { error: "Produit, type de mouvement et quantité positive requis." },
        { status: 400 }
      );
    }

    if (type !== "SORTIE" && auth.user.role !== "ADMIN") {
      // Le caissier peut déclarer une sortie consommable sur piste, mais réapprovisionnement/ajustement réservé à l'admin
      return NextResponse.json(
        {
          error:
            "Seul le Propriétaire (ADMIN) peut enregistrer une entrée ou un ajustement de stock.",
        },
        { status: 403 }
      );
    }

    const existing = await prisma.stockItem.findUnique({
      where: { id: stockItemId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Produit introuvable." }, { status: 404 });
    }

    let nextQty = existing.quantity;
    if (type === "ENTREE") nextQty += quantity;
    else if (type === "SORTIE") nextQty = Math.max(0, existing.quantity - quantity);
    else if (type === "AJUSTEMENT") nextQty = quantity;

    const [item, movement] = await prisma.$transaction([
      prisma.stockItem.update({
        where: { id: stockItemId },
        data: { quantity: Number(nextQty.toFixed(2)) },
      }),
      prisma.stockMovement.create({
        data: {
          stockItemId,
          type,
          quantity,
          reason:
            reason ||
            (type === "ENTREE"
              ? "Réapprovisionnement"
              : type === "SORTIE"
                ? "Consommation piste"
                : "Inventaire"),
          recordedById: auth.user.id,
        },
      }),
    ]);

    await logAudit({
      userId: auth.user.id,
      action: `STOCK_${type}`,
      entity: "StockItem",
      entityId: item.id,
      details: `${existing.name}: ${type} ${quantity} ${existing.unit} (Nouveau stock: ${item.quantity})`,
    });

    return NextResponse.json({ item, movement });
  } catch (error) {
    console.error("POST /api/stock error:", error);
    return NextResponse.json(
      { error: "Erreur lors du mouvement de stock." },
      { status: 500 }
    );
  }
}
