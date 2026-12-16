import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const DEFAULT_BY_SERVICE_CODE: Record<string, number> = {
  EXT_SIMPLE: 2500,
  COMPLET_INT_EXT: 4500,
  MOTEUR: 3500,
  PRESSING_LUSTRAGE: 10000,
};

function toCategoryCode(name: string): string {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return normalized || "CATEGORIE";
}

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const categories = await prisma.vehicleCategory.findMany({
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ categories });
  } catch (error) {
    console.error("GET /api/categories error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement des catégories." },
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
    const description = body.description
      ? String(body.description).trim()
      : null;
    const defaultPrices =
      body.defaultPrices && typeof body.defaultPrices === "object"
        ? (body.defaultPrices as Record<string, unknown>)
        : {};
    const fallbackPrice =
      body.basePriceFcfa !== undefined && !isNaN(Number(body.basePriceFcfa))
        ? Math.max(0, Math.round(Number(body.basePriceFcfa)))
        : null;

    if (!name) {
      return NextResponse.json(
        { error: "Le nom de la catégorie est obligatoire." },
        { status: 400 }
      );
    }

    const baseCode = toCategoryCode(name);
    let code = baseCode;
    let suffix = 2;
    while (await prisma.vehicleCategory.findUnique({ where: { code } })) {
      code = `${baseCode}_${suffix}`;
      suffix += 1;
    }

    const [maxSort, services] = await Promise.all([
      prisma.vehicleCategory.aggregate({ _max: { sortOrder: true } }),
      prisma.washService.findMany({ orderBy: { sortOrder: "asc" } }),
    ]);

    const nextOrder = (maxSort._max.sortOrder ?? 0) + 1;

    const category = await prisma.$transaction(async (tx) => {
      const created = await tx.vehicleCategory.create({
        data: {
          code,
          name,
          description,
          sortOrder: nextOrder,
          active: true,
        },
      });

      if (services.length > 0) {
        await tx.servicePrice.createMany({
          data: services.map((srv) => {
            const customVal = defaultPrices[srv.id];
            const parsedCustom =
              customVal !== undefined &&
              customVal !== "" &&
              !isNaN(Number(customVal))
                ? Math.max(0, Math.round(Number(customVal)))
                : null;
            const priceFcfa =
              parsedCustom ??
              fallbackPrice ??
              DEFAULT_BY_SERVICE_CODE[srv.code] ??
              2500;

            return {
              categoryId: created.id,
              serviceId: srv.id,
              priceFcfa,
              durationMin: 25,
              active: true,
            };
          }),
        });
      }

      return created;
    });

    await logAudit({
      userId: auth.user.id,
      action: "CREATE_CATEGORY",
      entity: "VehicleCategory",
      entityId: category.id,
      details: `Nouvelle catégorie : ${category.name} (${services.length} tarifs initialisés)`,
    });

    return NextResponse.json(
      { category, pricesInitialized: services.length },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/categories error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la création de la catégorie." },
      { status: 500 }
    );
  }
}
