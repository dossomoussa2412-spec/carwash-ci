import { NextRequest, NextResponse } from "next/server";
import { ExpenseCategory } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAbidjanDateString } from "@/lib/format";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const date = req.nextUrl.searchParams.get("date") || getAbidjanDateString();

  try {
    const expenses = await prisma.expense.findMany({
      where: date === "ALL" ? {} : { businessDate: date },
      include: { recordedBy: { select: { name: true, role: true } } },
      orderBy: { createdAt: "desc" },
    });
    const totalFcfa = expenses.reduce((s, e) => s + e.amountFcfa, 0);
    return NextResponse.json({ expenses, totalFcfa, date });
  } catch (error) {
    console.error("GET /api/expenses error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement des dépenses." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const category = String(body.category || "DIVERS") as ExpenseCategory;
    const description = String(body.description || "").trim();
    const amountFcfa = Math.round(Number(body.amountFcfa));
    const businessDate = String(body.businessDate || getAbidjanDateString());

    if (!["EAU", "ELECTRICITE", "PRODUITS", "DIVERS"].includes(category)) {
      return NextResponse.json(
        { error: "Catégorie de dépense invalide." },
        { status: 400 }
      );
    }

    if (!description || isNaN(amountFcfa) || amountFcfa <= 0) {
      return NextResponse.json(
        { error: "Description et montant positif en FCFA requis." },
        { status: 400 }
      );
    }

    const expense = await prisma.expense.create({
      data: {
        businessDate,
        category,
        description,
        amountFcfa,
        recordedById: auth.user.id,
      },
      include: { recordedBy: { select: { name: true, role: true } } },
    });

    await logAudit({
      userId: auth.user.id,
      action: "CREATE_EXPENSE",
      entity: "Expense",
      entityId: expense.id,
      details: `${category} - ${description} : ${amountFcfa} FCFA`,
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    console.error("POST /api/expenses error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement de la dépense." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID requis." }, { status: 400 });
  }

  try {
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Dépense introuvable." }, { status: 404 });
    }
    await prisma.expense.delete({ where: { id } });
    await logAudit({
      userId: auth.user.id,
      action: "DELETE_EXPENSE",
      entity: "Expense",
      entityId: id,
      details: `Suppression dépense : ${existing.description} (${existing.amountFcfa} FCFA)`,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/expenses error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la suppression." },
      { status: 500 }
    );
  }
}
