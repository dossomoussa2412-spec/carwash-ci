import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { normalizePlate } from "@/lib/format";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const q = req.nextUrl.searchParams.get("q")?.trim();
  const type = req.nextUrl.searchParams.get("type");

  try {
    const where: Record<string, unknown> = {};
    if (type && (type === "PARTICULIER" || type === "FLOTTE")) {
      where.type = type;
    }
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { companyName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        {
          vehicles: {
            some: { plateNumber: { contains: q, mode: "insensitive" } },
          },
        },
      ];
    }

    const customers = await prisma.customer.findMany({
      where,
      include: {
        vehicles: {
          include: { category: true },
        },
        _count: {
          select: { tickets: true },
        },
      },
      orderBy: [{ type: "desc" }, { updatedAt: "desc" }],
    });

    const standaloneVehicles = await prisma.vehicle.findMany({
      where: {
        customerId: null,
        ...(q ? { plateNumber: { contains: q, mode: "insensitive" } } : {}),
      },
      include: { category: true },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ customers, standaloneVehicles });
  } catch (error) {
    console.error("GET /api/customers error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement des clients et flottes." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const phone = body.phone ? String(body.phone).trim() : null;
    const type = body.type === "FLOTTE" ? "FLOTTE" : "PARTICULIER";
    const companyName = body.companyName ? String(body.companyName).trim() : null;
    const notes = body.notes ? String(body.notes).trim() : null;

    const plateNumber = body.plateNumber
      ? normalizePlate(String(body.plateNumber))
      : null;
    const categoryId = body.categoryId ? String(body.categoryId) : null;
    const brandModel = body.brandModel ? String(body.brandModel).trim() : null;
    const color = body.color ? String(body.color).trim() : null;

    if (!name) {
      return NextResponse.json(
        { error: "Le nom du client ou de la flotte est requis." },
        { status: 400 }
      );
    }

    const customer = await prisma.customer.create({
      data: {
        name,
        phone,
        type,
        companyName,
        notes,
        ...(plateNumber && categoryId
          ? {
              vehicles: {
                create: {
                  plateNumber,
                  categoryId,
                  brandModel,
                  color,
                },
              },
            }
          : {}),
      },
      include: {
        vehicles: { include: { category: true } },
      },
    });

    await logAudit({
      userId: auth.user.id,
      action: "CREATE_CUSTOMER",
      entity: "Customer",
      entityId: customer.id,
      details: `${customer.type} : ${customer.name}`,
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    console.error("POST /api/customers error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la création du client (plaque peut-être déjà existante)." },
      { status: 500 }
    );
  }
}
