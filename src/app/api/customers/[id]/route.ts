import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;

  try {
    const body = await req.json();
    const paymentAmountFcfa = body.paymentAmountFcfa
      ? Math.round(Number(body.paymentAmountFcfa))
      : 0;

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    if (body.name !== undefined) data.name = String(body.name).trim();
    if (body.phone !== undefined)
      data.phone = body.phone ? String(body.phone).trim() : null;
    if (body.companyName !== undefined)
      data.companyName = body.companyName
        ? String(body.companyName).trim()
        : null;
    if (body.notes !== undefined)
      data.notes = body.notes ? String(body.notes).trim() : null;

    if (paymentAmountFcfa > 0) {
      data.fleetBalanceFcfa = Math.max(
        0,
        existing.fleetBalanceFcfa - paymentAmountFcfa
      );
    }

    const customer = await prisma.customer.update({
      where: { id },
      data,
      include: { vehicles: { include: { category: true } } },
    });

    await logAudit({
      userId: auth.user.id,
      action: paymentAmountFcfa > 0 ? "FLEET_PAYMENT" : "UPDATE_CUSTOMER",
      entity: "Customer",
      entityId: customer.id,
      details:
        paymentAmountFcfa > 0
          ? `Règlement flotte ${customer.name} : -${paymentAmountFcfa} FCFA (Nouveau solde : ${customer.fleetBalanceFcfa} FCFA)`
          : `Mise à jour fiche ${customer.name}`,
    });

    return NextResponse.json({ customer });
  } catch (error) {
    console.error("PATCH /api/customers/[id] error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du client." },
      { status: 500 }
    );
  }
}
