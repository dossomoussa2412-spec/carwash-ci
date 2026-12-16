import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAbidjanDateString } from "@/lib/format";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const washerId = String(body.washerId || "");
    const amountFcfa = Math.round(Number(body.amountFcfa));
    const reason = String(body.reason || "Popote / Avance du jour").trim();
    const businessDate = String(body.businessDate || getAbidjanDateString());

    if (!washerId || isNaN(amountFcfa) || amountFcfa <= 0) {
      return NextResponse.json(
        { error: "Laveur et montant positif en FCFA requis." },
        { status: 400 }
      );
    }

    const washer = await prisma.washer.findUnique({ where: { id: washerId } });
    if (!washer) {
      return NextResponse.json({ error: "Laveur introuvable." }, { status: 404 });
    }

    const advance = await prisma.washerAdvance.create({
      data: {
        washerId,
        businessDate,
        amountFcfa,
        reason,
        recordedById: auth.user.id,
      },
      include: { washer: true },
    });

    await logAudit({
      userId: auth.user.id,
      action: "WASHER_ADVANCE",
      entity: "WasherAdvance",
      entityId: advance.id,
      details: `Avance ${washer.name} : ${amountFcfa} FCFA (${reason})`,
    });

    return NextResponse.json({ advance }, { status: 201 });
  } catch (error) {
    console.error("POST /api/washers/advances error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement de l'avance." },
      { status: 500 }
    );
  }
}
