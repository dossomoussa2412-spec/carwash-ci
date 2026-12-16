import { NextRequest, NextResponse } from "next/server";
import { WasherStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;

  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};

    // Le caissier ne peut changer que le statut de disponibilité terrain (DISPONIBLE / ABSENT)
    if (body.status !== undefined) {
      const st = body.status as WasherStatus;
      if (["DISPONIBLE", "OCCUPE", "ABSENT"].includes(st)) {
        data.status = st;
      }
    }

    const modifyingConfig =
      body.name !== undefined ||
      body.phone !== undefined ||
      body.commissionType !== undefined ||
      body.commissionRate !== undefined ||
      body.fixedBonusFcfa !== undefined ||
      body.active !== undefined;

    if (modifyingConfig && auth.user.role !== "ADMIN") {
      return NextResponse.json(
        {
          error:
            "Seul le Propriétaire (ADMIN) peut modifier les taux de commission ou la fiche laveur.",
        },
        { status: 403 }
      );
    }

    if (auth.user.role === "ADMIN") {
      if (body.name !== undefined) data.name = String(body.name).trim();
      if (body.phone !== undefined)
        data.phone = body.phone ? String(body.phone).trim() : null;
      if (body.commissionType !== undefined)
        data.commissionType =
          body.commissionType === "FIXED" ? "FIXED" : "PERCENTAGE";
      if (body.commissionRate !== undefined)
        data.commissionRate = Math.round(Number(body.commissionRate));
      if (body.fixedBonusFcfa !== undefined)
        data.fixedBonusFcfa = Math.round(Number(body.fixedBonusFcfa));
      if (body.active !== undefined) data.active = Boolean(body.active);
    }

    const washer = await prisma.washer.update({
      where: { id },
      data,
    });

    await logAudit({
      userId: auth.user.id,
      action: "UPDATE_WASHER",
      entity: "Washer",
      entityId: washer.id,
      details: `Mise à jour ${washer.name}`,
    });

    return NextResponse.json({ washer });
  } catch (error) {
    console.error("PATCH /api/washers/[id] error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du laveur." },
      { status: 500 }
    );
  }
}
