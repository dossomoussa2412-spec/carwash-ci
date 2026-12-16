import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const VALID_STATUSES: TicketStatus[] = [
  "WAITING",
  "IN_PROGRESS",
  "READY",
  "DELIVERED",
  "CANCELLED",
];

const VALID_PAYMENTS: PaymentMethod[] = [
  "ESPECES",
  "WAVE",
  "ORANGE_MONEY",
  "MTN_MOMO",
  "MOOV_MONEY",
  "ABONNEMENT_FLOTTE",
];

async function refreshWasherAvailability(washerId: string | null) {
  if (!washerId) return;
  const activeCount = await prisma.washTicket.count({
    where: {
      washerId,
      status: "IN_PROGRESS",
    },
  });
  const washer = await prisma.washer.findUnique({ where: { id: washerId } });
  if (washer && washer.status !== "ABSENT") {
    await prisma.washer.update({
      where: { id: washerId },
      data: { status: activeCount > 0 ? "OCCUPE" : "DISPONIBLE" },
    });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;

  try {
    const existing = await prisma.washTicket.findUnique({
      where: { id },
      include: { vehicle: true, customer: true, washer: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Ticket introuvable." }, { status: 404 });
    }

    const body = await req.json();
    const nextStatus = body.status as TicketStatus | undefined;
    const paymentMethod = body.paymentMethod as PaymentMethod | undefined;
    const nextWasherId =
      body.washerId !== undefined ? (body.washerId ? String(body.washerId) : null) : undefined;
    const notes = body.notes !== undefined ? String(body.notes) : undefined;

    // Sécurité anti-fraude : un ticket déjà validé (Livré & Payé) ne peut pas être altéré ou annulé par un caissier
    if (
      (existing.status === "DELIVERED" || existing.isPaid) &&
      auth.user.role !== "ADMIN"
    ) {
      return NextResponse.json(
        {
          error:
            "Action interdite : un ticket déjà validé et encaissé ne peut être modifié que par le Propriétaire (ADMIN).",
        },
        { status: 403 }
      );
    }

    if (nextStatus === "CANCELLED" && auth.user.role !== "ADMIN") {
      return NextResponse.json(
        {
          error:
            "Action interdite : seul le Propriétaire (ADMIN) peut annuler un ticket.",
        },
        { status: 403 }
      );
    }

    if (nextStatus && !VALID_STATUSES.includes(nextStatus)) {
      return NextResponse.json({ error: "Statut invalide." }, { status: 400 });
    }

    if (paymentMethod && !VALID_PAYMENTS.includes(paymentMethod)) {
      return NextResponse.json(
        { error: "Mode de paiement invalide." },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (notes !== undefined) data.notes = notes;

    // Mise à jour laveur et recalcul commission
    let washerToUse = existing.washer;
    if (nextWasherId !== undefined && nextWasherId !== existing.washerId) {
      if (nextWasherId) {
        const w = await prisma.washer.findUnique({ where: { id: nextWasherId } });
        if (!w) {
          return NextResponse.json({ error: "Laveur introuvable." }, { status: 404 });
        }
        washerToUse = w;
        data.washerId = w.id;
        data.commissionFcfa =
          w.commissionType === "FIXED"
            ? w.fixedBonusFcfa
            : Math.round((existing.basePriceFcfa * w.commissionRate) / 100);
      } else {
        washerToUse = null;
        data.washerId = null;
        data.commissionFcfa = 0;
      }
    }

    const targetStatus = nextStatus || existing.status;

    if (nextStatus) {
      data.status = nextStatus;
      if (nextStatus === "IN_PROGRESS" && !existing.startedAt) {
        data.startedAt = new Date();
      }
      if (nextStatus === "READY" && !existing.readyAt) {
        data.readyAt = new Date();
      }
      if (nextStatus === "DELIVERED") {
        if (!paymentMethod && !existing.paymentMethod && !existing.isLoyaltyFree) {
          return NextResponse.json(
            {
              error:
                "Veuillez sélectionner le mode de paiement pour clôturer ce ticket.",
            },
            { status: 400 }
          );
        }
        data.deliveredAt = existing.deliveredAt || new Date();
        data.isPaid = true;
        data.paidAt = existing.paidAt || new Date();
      }
    }

    if (paymentMethod) {
      data.paymentMethod = paymentMethod;
      data.isPaid = true;
      data.paidAt = existing.paidAt || new Date();
      if (targetStatus === "DELIVERED" || body.markDelivered) {
        data.status = "DELIVERED";
        data.deliveredAt = existing.deliveredAt || new Date();
      }
    }

    const becomingDelivered =
      data.status === "DELIVERED" && existing.status !== "DELIVERED";

    const updated = await prisma.washTicket.update({
      where: { id },
      data,
      include: {
        category: true,
        service: true,
        washer: true,
        vehicle: true,
        customer: true,
      },
    });

    // Incrément fidélité & solde flotte uniquement au passage à DELIVERED
    if (becomingDelivered) {
      if (existing.vehicleId && existing.vehicle) {
        const nextTotal = existing.vehicle.totalWashes + 1;
        const nextCycle = existing.isLoyaltyFree
          ? 0
          : existing.vehicle.loyaltyCycleCount + 1;
        const nextRedeemed = existing.isLoyaltyFree
          ? existing.vehicle.freeWashesRedeemed + 1
          : existing.vehicle.freeWashesRedeemed;

        await prisma.vehicle.update({
          where: { id: existing.vehicleId },
          data: {
            totalWashes: nextTotal,
            loyaltyCycleCount: nextCycle,
            freeWashesRedeemed: nextRedeemed,
          },
        });
      }

      const finalPayment = updated.paymentMethod;
      if (
        finalPayment === "ABONNEMENT_FLOTTE" &&
        updated.customerId &&
        updated.customer?.type === "FLOTTE" &&
        updated.finalPriceFcfa > 0
      ) {
        await prisma.customer.update({
          where: { id: updated.customerId },
          data: {
            fleetBalanceFcfa: { increment: updated.finalPriceFcfa },
          },
        });
      }
    }

    await refreshWasherAvailability(existing.washerId);
    if (washerToUse && washerToUse.id !== existing.washerId) {
      await refreshWasherAvailability(washerToUse.id);
    }

    await logAudit({
      userId: auth.user.id,
      action: "UPDATE_TICKET",
      entity: "WashTicket",
      entityId: updated.id,
      details: `${updated.ticketNumber} -> statut=${updated.status}${updated.paymentMethod ? `, paiement=${updated.paymentMethod}` : ""}`,
    });

    return NextResponse.json({ ticket: updated });
  } catch (error) {
    console.error("PATCH /api/tickets/[id] error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du ticket." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.errorResponse) {
    await logAudit({
      action: "BLOCKED_DELETE_TICKET",
      entity: "WashTicket",
      details: "Tentative non autorisée de suppression de ticket",
    });
    return auth.errorResponse;
  }

  const { id } = await context.params;

  try {
    const existing = await prisma.washTicket.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Ticket introuvable." }, { status: 404 });
    }

    if (existing.isPaid || existing.status === "DELIVERED") {
      return NextResponse.json(
        {
          error:
            "Anti-fraude : impossible de supprimer un ticket validé et payé. Utilisez l'annulation tracée si nécessaire.",
        },
        { status: 400 }
      );
    }

    await prisma.washTicket.delete({ where: { id } });
    await refreshWasherAvailability(existing.washerId);

    await logAudit({
      userId: auth.user.id,
      action: "DELETE_TICKET",
      entity: "WashTicket",
      entityId: id,
      details: `Suppression ticket non validé ${existing.ticketNumber} (${existing.plateNumber})`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/tickets/[id] error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la suppression du ticket." },
      { status: 500 }
    );
  }
}
