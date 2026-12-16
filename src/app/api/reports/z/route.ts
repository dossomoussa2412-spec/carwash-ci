import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAbidjanDateString } from "@/lib/format";
import { logAudit } from "@/lib/audit";

async function computeZReport(businessDate: string) {
  const [tickets, advances, expenses, closure, recentClosures, auditLogs] =
    await Promise.all([
      prisma.washTicket.findMany({
        where: {
          businessDate,
          status: { not: "CANCELLED" },
        },
        include: { category: true, service: true, washer: true },
      }),
      prisma.washerAdvance.findMany({
        where: { businessDate },
      }),
      prisma.expense.findMany({
        where: { businessDate },
      }),
      prisma.dailyClosure.findUnique({
        where: { businessDate },
        include: { closedBy: { select: { name: true } } },
      }),
      prisma.dailyClosure.findMany({
        orderBy: { businessDate: "desc" },
        take: 10,
        include: { closedBy: { select: { name: true } } },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { user: { select: { name: true, role: true } } },
      }),
    ]);

  const paidTickets = tickets.filter((t) => t.isPaid && t.status === "DELIVERED");
  const pendingTickets = tickets.filter((t) => t.status !== "DELIVERED");

  const sumByMethod = (method: string) =>
    paidTickets
      .filter((t) => t.paymentMethod === method)
      .reduce((s, t) => s + t.finalPriceFcfa, 0);

  const cashFcfa = sumByMethod("ESPECES");
  const waveFcfa = sumByMethod("WAVE");
  const orangeMoneyFcfa = sumByMethod("ORANGE_MONEY");
  const mtnMomoFcfa = sumByMethod("MTN_MOMO");
  const moovMoneyFcfa = sumByMethod("MOOV_MONEY");
  const fleetFcfa = sumByMethod("ABONNEMENT_FLOTTE");

  const mobileMoneyTotalFcfa =
    waveFcfa + orangeMoneyFcfa + mtnMomoFcfa + moovMoneyFcfa;
  const totalRevenueFcfa =
    cashFcfa + mobileMoneyTotalFcfa + fleetFcfa;

  const totalCommissionsFcfa = tickets
    .filter((t) => ["READY", "DELIVERED"].includes(t.status))
    .reduce((s, t) => s + t.commissionFcfa, 0);
  const totalAdvancesFcfa = advances.reduce((s, a) => s + a.amountFcfa, 0);
  const totalExpensesFcfa = expenses.reduce((s, e) => s + e.amountFcfa, 0);

  const netResultFcfa =
    totalRevenueFcfa - totalCommissionsFcfa - totalExpensesFcfa;
  const netCashInDrawerFcfa =
    cashFcfa - Math.max(0, totalCommissionsFcfa - totalAdvancesFcfa) - totalAdvancesFcfa - totalExpensesFcfa;

  // Ventilation par catégorie
  const byCategoryMap = new Map<string, { name: string; count: number; total: number }>();
  for (const t of paidTickets) {
    const cur = byCategoryMap.get(t.categoryId) || {
      name: t.category.name,
      count: 0,
      total: 0,
    };
    cur.count += 1;
    cur.total += t.finalPriceFcfa;
    byCategoryMap.set(t.categoryId, cur);
  }

  return {
    businessDate,
    totalTickets: paidTickets.length,
    pendingTicketsCount: pendingTickets.length,
    totalRevenueFcfa,
    cashFcfa,
    waveFcfa,
    orangeMoneyFcfa,
    mtnMomoFcfa,
    moovMoneyFcfa,
    mobileMoneyTotalFcfa,
    fleetFcfa,
    totalCommissionsFcfa,
    totalAdvancesFcfa,
    totalExpensesFcfa,
    netResultFcfa,
    netCashInDrawerFcfa,
    byCategory: Array.from(byCategoryMap.values()),
    closure,
    recentClosures,
    auditLogs,
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const date = req.nextUrl.searchParams.get("date") || getAbidjanDateString();

  try {
    const report = await computeZReport(date);
    return NextResponse.json(report);
  } catch (error) {
    console.error("GET /api/reports/z error:", error);
    return NextResponse.json(
      { error: "Erreur lors du calcul du Rapport Z." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const businessDate = String(body.businessDate || getAbidjanDateString());
    const notes = body.notes ? String(body.notes).trim() : null;

    const report = await computeZReport(businessDate);

    const closure = await prisma.dailyClosure.upsert({
      where: { businessDate },
      update: {
        totalTickets: report.totalTickets,
        totalRevenueFcfa: report.totalRevenueFcfa,
        cashFcfa: report.cashFcfa,
        waveFcfa: report.waveFcfa,
        orangeMoneyFcfa: report.orangeMoneyFcfa,
        mtnMomoFcfa: report.mtnMomoFcfa,
        moovMoneyFcfa: report.moovMoneyFcfa,
        fleetFcfa: report.fleetFcfa,
        totalCommissionsFcfa: report.totalCommissionsFcfa,
        totalAdvancesFcfa: report.totalAdvancesFcfa,
        totalExpensesFcfa: report.totalExpensesFcfa,
        netResultFcfa: report.netResultFcfa,
        notes,
        closedById: auth.user.id,
        closedAt: new Date(),
      },
      create: {
        businessDate,
        totalTickets: report.totalTickets,
        totalRevenueFcfa: report.totalRevenueFcfa,
        cashFcfa: report.cashFcfa,
        waveFcfa: report.waveFcfa,
        orangeMoneyFcfa: report.orangeMoneyFcfa,
        mtnMomoFcfa: report.mtnMomoFcfa,
        moovMoneyFcfa: report.moovMoneyFcfa,
        fleetFcfa: report.fleetFcfa,
        totalCommissionsFcfa: report.totalCommissionsFcfa,
        totalAdvancesFcfa: report.totalAdvancesFcfa,
        totalExpensesFcfa: report.totalExpensesFcfa,
        netResultFcfa: report.netResultFcfa,
        notes,
        closedById: auth.user.id,
      },
      include: { closedBy: { select: { name: true } } },
    });

    await logAudit({
      userId: auth.user.id,
      action: "CLOSE_Z_REPORT",
      entity: "DailyClosure",
      entityId: closure.id,
      details: `Clôture Z (${businessDate}) : CA ${closure.totalRevenueFcfa} FCFA | Net ${closure.netResultFcfa} FCFA`,
    });

    return NextResponse.json({ closure });
  } catch (error) {
    console.error("POST /api/reports/z error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la clôture Z de la caisse." },
      { status: 500 }
    );
  }
}
