import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAbidjanDateString } from "@/lib/format";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const washerId = String(body.washerId || "");
    const businessDate = String(body.businessDate || getAbidjanDateString());

    if (!washerId) {
      return NextResponse.json({ error: "Laveur requis." }, { status: 400 });
    }

    const washer = await prisma.washer.findUnique({ where: { id: washerId } });
    if (!washer) {
      return NextResponse.json({ error: "Laveur introuvable." }, { status: 404 });
    }

    const [tickets, advances] = await Promise.all([
      prisma.washTicket.findMany({
        where: {
          washerId,
          businessDate,
          status: { in: ["READY", "DELIVERED"] },
        },
      }),
      prisma.washerAdvance.findMany({
        where: { washerId, businessDate },
      }),
    ]);

    const vehiclesCount = tickets.length;
    const revenueFcfa = tickets.reduce((s, t) => s + t.finalPriceFcfa, 0);
    const grossCommissionFcfa = tickets.reduce(
      (s, t) => s + t.commissionFcfa,
      0
    );
    const advancesFcfa = advances.reduce((s, a) => s + a.amountFcfa, 0);
    const netPayableFcfa = grossCommissionFcfa - advancesFcfa;

    const settlement = await prisma.washerSettlement.upsert({
      where: {
        washerId_businessDate: { washerId, businessDate },
      },
      update: {
        vehiclesCount,
        revenueFcfa,
        grossCommissionFcfa,
        advancesFcfa,
        netPayableFcfa,
        settledById: auth.user.id,
        settledAt: new Date(),
      },
      create: {
        washerId,
        businessDate,
        vehiclesCount,
        revenueFcfa,
        grossCommissionFcfa,
        advancesFcfa,
        netPayableFcfa,
        settledById: auth.user.id,
      },
    });

    await logAudit({
      userId: auth.user.id,
      action: "SETTLE_WASHER",
      entity: "WasherSettlement",
      entityId: settlement.id,
      details: `Clôture ${washer.name} (${businessDate}) : Net ${netPayableFcfa} FCFA`,
    });

    return NextResponse.json({ settlement });
  } catch (error) {
    console.error("POST /api/washers/settlement error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la clôture du laveur." },
      { status: 500 }
    );
  }
}
