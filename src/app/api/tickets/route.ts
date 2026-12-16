import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAbidjanDateString, normalizePlate } from "@/lib/format";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const sp = req.nextUrl.searchParams;
  const date = sp.get("date") || getAbidjanDateString();
  const status = sp.get("status");
  const q = sp.get("q")?.trim();
  const includeAllPending = sp.get("includeAllPending") === "true";

  try {
    const where: Record<string, unknown> = {};

    if (q) {
      where.OR = [
        { plateNumber: { contains: q, mode: "insensitive" } },
        { ticketNumber: { contains: q, mode: "insensitive" } },
        { customer: { name: { contains: q, mode: "insensitive" } } },
        { customer: { phone: { contains: q, mode: "insensitive" } } },
      ];
    }

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (date !== "ALL") {
      if (includeAllPending) {
        where.OR = [
          ...(Array.isArray(where.OR) ? [] : []),
          { businessDate: date },
          { status: { in: ["WAITING", "IN_PROGRESS", "READY"] } },
        ];
        // If q was also provided, combine properly with AND
        if (q) {
          delete where.OR;
          where.AND = [
            {
              OR: [
                { plateNumber: { contains: q, mode: "insensitive" } },
                { ticketNumber: { contains: q, mode: "insensitive" } },
                { customer: { name: { contains: q, mode: "insensitive" } } },
                { customer: { phone: { contains: q, mode: "insensitive" } } },
              ],
            },
            {
              OR: [
                { businessDate: date },
                { status: { in: ["WAITING", "IN_PROGRESS", "READY"] } },
              ],
            },
          ];
        }
      } else {
        where.businessDate = date;
      }
    }

    const tickets = await prisma.washTicket.findMany({
      where,
      include: {
        category: true,
        service: true,
        washer: true,
        vehicle: true,
        customer: true,
        createdBy: {
          select: { id: true, name: true, role: true },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    return NextResponse.json({ tickets, date });
  } catch (error) {
    console.error("GET /api/tickets error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement des tickets." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const plateNumber = normalizePlate(String(body.plateNumber || ""));
    const categoryId = String(body.categoryId || "");
    const serviceId = String(body.serviceId || "");
    const washerId = body.washerId ? String(body.washerId) : null;
    const brandModel = body.brandModel ? String(body.brandModel).trim() : null;
    const color = body.color ? String(body.color).trim() : null;
    const customerName = body.customerName ? String(body.customerName).trim() : null;
    const customerPhone = body.customerPhone ? String(body.customerPhone).trim() : null;
    const fleetCustomerId = body.fleetCustomerId ? String(body.fleetCustomerId) : null;
    const startImmediately = Boolean(body.startImmediately ?? true);
    const applyLoyaltyFree = Boolean(body.applyLoyaltyFree ?? false);
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!plateNumber || !categoryId || !serviceId) {
      return NextResponse.json(
        { error: "Plaque, catégorie et formule de lavage obligatoires." },
        { status: 400 }
      );
    }

    // Prix officiel depuis la base (sécurité anti-fraude : le client ne choisit pas le tarif)
    const servicePrice = await prisma.servicePrice.findUnique({
      where: { categoryId_serviceId: { categoryId, serviceId } },
      include: { category: true, service: true },
    });

    if (!servicePrice || !servicePrice.active) {
      return NextResponse.json(
        { error: "Tarif introuvable pour cette catégorie et formule." },
        { status: 400 }
      );
    }

    // Laveur
    let washer = null;
    if (washerId) {
      washer = await prisma.washer.findUnique({ where: { id: washerId } });
      if (!washer || !washer.active) {
        return NextResponse.json(
          { error: "Laveur invalide ou inactif." },
          { status: 400 }
        );
      }
    }

    // Client / Véhicule (auto-upsert)
    let vehicle = await prisma.vehicle.findUnique({
      where: { plateNumber },
      include: { customer: true },
    });

    let resolvedCustomerId: string | null = fleetCustomerId || vehicle?.customerId || null;

    if (!resolvedCustomerId && (customerName || customerPhone)) {
      const createdCustomer = await prisma.customer.create({
        data: {
          name: customerName || `Client ${plateNumber}`,
          phone: customerPhone,
          type: "PARTICULIER",
        },
      });
      resolvedCustomerId = createdCustomer.id;
    } else if (resolvedCustomerId && !fleetCustomerId && (customerName || customerPhone)) {
      await prisma.customer.update({
        where: { id: resolvedCustomerId },
        data: {
          ...(customerName ? { name: customerName } : {}),
          ...(customerPhone ? { phone: customerPhone } : {}),
        },
      });
    }

    if (!vehicle) {
      vehicle = await prisma.vehicle.create({
        data: {
          plateNumber,
          brandModel,
          color,
          categoryId,
          customerId: resolvedCustomerId,
        },
        include: { customer: true },
      });
    } else {
      vehicle = await prisma.vehicle.update({
        where: { id: vehicle.id },
        data: {
          categoryId,
          ...(brandModel ? { brandModel } : {}),
          ...(color ? { color } : {}),
          ...(resolvedCustomerId ? { customerId: resolvedCustomerId } : {}),
        },
        include: { customer: true },
      });
    }

    // Fidélité : 10e lavage offert (loyaltyCycleCount >= 9 signifie ce passage est le 10e)
    const eligibleForLoyalty = vehicle.loyaltyCycleCount >= 9;
    let isLoyaltyFree = false;
    if (applyLoyaltyFree) {
      if (!eligibleForLoyalty && auth.user.role !== "ADMIN") {
        return NextResponse.json(
          {
            error:
              "Le véhicule n'a pas encore atteint le 10e lavage pour la gratuité fidélité.",
          },
          { status: 403 }
        );
      }
      isLoyaltyFree = true;
    }

    const basePriceFcfa = servicePrice.priceFcfa;
    const discountFcfa = isLoyaltyFree ? basePriceFcfa : 0;
    const finalPriceFcfa = Math.max(0, basePriceFcfa - discountFcfa);

    // Commission laveur (même sur un lavage fidélité offert, le laveur touche sa commission sur le tarif normal)
    let commissionFcfa = 0;
    if (washer) {
      if (washer.commissionType === "FIXED") {
        commissionFcfa = washer.fixedBonusFcfa;
      } else {
        commissionFcfa = Math.round((basePriceFcfa * washer.commissionRate) / 100);
      }
    }

    const businessDate = getAbidjanDateString();
    const datePrefix = businessDate.replace(/-/g, "");
    const countToday = await prisma.washTicket.count({
      where: { businessDate },
    });
    let seq = countToday + 1;
    let ticketNumber = `CW-${datePrefix}-${String(seq).padStart(3, "0")}`;
    // Garantir l'unicité même en cas d'accès concurrents
    while (await prisma.washTicket.findUnique({ where: { ticketNumber } })) {
      seq += 1;
      ticketNumber = `CW-${datePrefix}-${String(seq).padStart(3, "0")}`;
    }

    const initialStatus =
      startImmediately && washer ? "IN_PROGRESS" : "WAITING";

    const ticket = await prisma.washTicket.create({
      data: {
        ticketNumber,
        businessDate,
        plateNumber,
        vehicleId: vehicle.id,
        customerId: resolvedCustomerId,
        categoryId,
        serviceId,
        washerId: washer?.id ?? null,
        createdById: auth.user.id,
        status: initialStatus,
        basePriceFcfa,
        discountFcfa,
        finalPriceFcfa,
        isLoyaltyFree,
        commissionFcfa,
        startedAt: initialStatus === "IN_PROGRESS" ? new Date() : null,
        notes,
      },
      include: {
        category: true,
        service: true,
        washer: true,
        vehicle: true,
        customer: true,
      },
    });

    if (washer && initialStatus === "IN_PROGRESS") {
      await prisma.washer.update({
        where: { id: washer.id },
        data: { status: "OCCUPE" },
      });
    }

    await logAudit({
      userId: auth.user.id,
      action: "CREATE_TICKET",
      entity: "WashTicket",
      entityId: ticket.id,
      details: `${ticket.ticketNumber} | ${plateNumber} | ${servicePrice.service.name} | ${finalPriceFcfa} FCFA${isLoyaltyFree ? " (FIDÉLITÉ 10e)" : ""}`,
    });

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (error) {
    console.error("POST /api/tickets error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la création du ticket." },
      { status: 500 }
    );
  }
}
