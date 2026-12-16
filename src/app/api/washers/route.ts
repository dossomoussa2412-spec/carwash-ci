import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAbidjanDateString } from "@/lib/format";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const date = req.nextUrl.searchParams.get("date") || getAbidjanDateString();

  try {
    const [washers, tickets, advances, settlements] = await Promise.all([
      prisma.washer.findMany({ orderBy: { name: "asc" } }),
      prisma.washTicket.findMany({
        where: {
          businessDate: date,
          status: { not: "CANCELLED" },
        },
        include: { service: true, category: true },
      }),
      prisma.washerAdvance.findMany({
        where: { businessDate: date },
        orderBy: { createdAt: "desc" },
        include: { recordedBy: { select: { name: true } } },
      }),
      prisma.washerSettlement.findMany({
        where: { businessDate: date },
        include: { settledBy: { select: { name: true } } },
      }),
    ]);

    const summary = washers.map((w) => {
      const wTickets = tickets.filter((t) => t.washerId === w.id);
      const completedTickets = wTickets.filter((t) =>
        ["READY", "DELIVERED"].includes(t.status)
      );
      const wAdvances = advances.filter((a) => a.washerId === w.id);
      const settlement = settlements.find((s) => s.washerId === w.id) || null;

      const vehiclesCount = completedTickets.length;
      const inProgressCount = wTickets.filter(
        (t) => t.status === "IN_PROGRESS" || t.status === "WAITING"
      ).length;
      const revenueFcfa = completedTickets.reduce(
        (sum, t) => sum + t.finalPriceFcfa,
        0
      );
      const grossCommissionFcfa = completedTickets.reduce(
        (sum, t) => sum + t.commissionFcfa,
        0
      );
      const advancesFcfa = wAdvances.reduce((sum, a) => sum + a.amountFcfa, 0);
      const netPayableFcfa = grossCommissionFcfa - advancesFcfa;

      return {
        ...w,
        stats: {
          vehiclesCount,
          inProgressCount,
          revenueFcfa,
          grossCommissionFcfa,
          advancesFcfa,
          netPayableFcfa,
          advancesList: wAdvances,
          settlement,
        },
      };
    });

    return NextResponse.json({ washers: summary, date });
  } catch (error) {
    console.error("GET /api/washers error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement des laveurs." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const phone = body.phone ? String(body.phone).trim() : null;
    const commissionType =
      body.commissionType === "FIXED" ? "FIXED" : "PERCENTAGE";
    const commissionRate = Number(body.commissionRate ?? 30);
    const fixedBonusFcfa = Number(body.fixedBonusFcfa ?? 0);

    if (!name) {
      return NextResponse.json(
        { error: "Le nom du laveur est requis." },
        { status: 400 }
      );
    }

    const washer = await prisma.washer.create({
      data: {
        name,
        phone,
        commissionType,
        commissionRate: isNaN(commissionRate) ? 30 : Math.round(commissionRate),
        fixedBonusFcfa: isNaN(fixedBonusFcfa) ? 0 : Math.round(fixedBonusFcfa),
      },
    });

    await logAudit({
      userId: auth.user.id,
      action: "CREATE_WASHER",
      entity: "Washer",
      entityId: washer.id,
      details: `Nouveau laveur : ${washer.name}`,
    });

    return NextResponse.json({ washer }, { status: 201 });
  } catch (error) {
    console.error("POST /api/washers error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la création du laveur." },
      { status: 500 }
    );
  }
}
