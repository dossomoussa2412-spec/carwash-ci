import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

if (!process.env.DATABASE_URL) {
  const envPath = path.resolve(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*"?(.*?)"?\s*$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2];
      }
    }
  }
}

const prisma = new PrismaClient();

function getTodayAbidjan(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Abidjan",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function main() {
  console.log("Initialisation des données de démonstration Ivoire Car Wash Pro...");

  // 1. Utilisateurs (Admin + Caissier)
  const adminHash = await bcrypt.hash("admin123", 10);
  const caissierHash = await bcrypt.hash("caisse123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@carwash.ci" },
    update: { name: "Kouassi Yao (Patron)", passwordHash: adminHash, role: "ADMIN", active: true },
    create: {
      name: "Kouassi Yao (Patron)",
      email: "admin@carwash.ci",
      phone: "+225 07 08 09 10 11",
      passwordHash: adminHash,
      role: "ADMIN",
    },
  });

  const caissier = await prisma.user.upsert({
    where: { email: "caisse@carwash.ci" },
    update: { name: "Awa Koné (Gérante Piste)", passwordHash: caissierHash, role: "CAISSIER", active: true },
    create: {
      name: "Awa Koné (Gérante Piste)",
      email: "caisse@carwash.ci",
      phone: "+225 05 44 33 22 11",
      passwordHash: caissierHash,
      role: "CAISSIER",
    },
  });

  // 2. Catégories de véhicules
  const categoriesData = [
    {
      code: "MOTO",
      name: "Moto / Tricycle",
      description: "Motos 2 roues, tricycles et livreurs",
      sortOrder: 1,
    },
    {
      code: "TAXI_GBAKA",
      name: "Taxi compteur / Gbaka / Mini-car",
      description: "Taxis orange, wôrô-wôrô, gbakas et mini-cars",
      sortOrder: 2,
    },
    {
      code: "BERLINE",
      name: "Berline",
      description: "Citadines, berlines et VTC particuliers",
      sortOrder: 3,
    },
    {
      code: "SUV_4X4",
      name: "SUV / 4x4 / Pick-up",
      description: "4x4, SUV, pick-up et utilitaires légers",
      sortOrder: 4,
    },
  ];

  const categories: Record<string, { id: string; name: string }> = {};
  for (const cat of categoriesData) {
    const saved = await prisma.vehicleCategory.upsert({
      where: { code: cat.code },
      update: { name: cat.name, description: cat.description, sortOrder: cat.sortOrder },
      create: cat,
    });
    categories[cat.code] = saved;
  }

  // 3. Formules de lavage
  const servicesData = [
    {
      code: "EXT_SIMPLE",
      name: "Lavage extérieur simple",
      description: "Prélavage haute pression, shampoing carrosserie, jantes et séchage microfibre",
      sortOrder: 1,
    },
    {
      code: "COMPLET_INT_EXT",
      name: "Lavage complet intérieur / extérieur",
      description: "Carrosserie complète, aspiration habitacle, tableau de bord, vitres et parfum",
      sortOrder: 2,
    },
    {
      code: "MOTEUR",
      name: "Lavage moteur",
      description: "Dégraissage soigné du compartiment moteur et protection plastiques",
      sortOrder: 3,
    },
    {
      code: "PRESSING_LUSTRAGE",
      name: "Pressing sièges / Lustrage",
      description: "Shampouinage complet des sièges et moquettes ou lustrage cire carrosserie",
      sortOrder: 4,
    },
  ];

  const services: Record<string, { id: string; name: string }> = {};
  for (const srv of servicesData) {
    const saved = await prisma.washService.upsert({
      where: { code: srv.code },
      update: { name: srv.name, description: srv.description, sortOrder: srv.sortOrder },
      create: srv,
    });
    services[srv.code] = saved;
  }

  // 4. Grille tarifaire dynamique en FCFA
  const priceMatrix: Array<{ cat: string; srv: string; price: number; duration: number }> = [
    { cat: "MOTO", srv: "EXT_SIMPLE", price: 1000, duration: 15 },
    { cat: "MOTO", srv: "COMPLET_INT_EXT", price: 1500, duration: 20 },
    { cat: "MOTO", srv: "MOTEUR", price: 1500, duration: 20 },
    { cat: "MOTO", srv: "PRESSING_LUSTRAGE", price: 3000, duration: 35 },

    { cat: "TAXI_GBAKA", srv: "EXT_SIMPLE", price: 2000, duration: 20 },
    { cat: "TAXI_GBAKA", srv: "COMPLET_INT_EXT", price: 3500, duration: 35 },
    { cat: "TAXI_GBAKA", srv: "MOTEUR", price: 3000, duration: 25 },
    { cat: "TAXI_GBAKA", srv: "PRESSING_LUSTRAGE", price: 10000, duration: 75 },

    { cat: "BERLINE", srv: "EXT_SIMPLE", price: 2500, duration: 25 },
    { cat: "BERLINE", srv: "COMPLET_INT_EXT", price: 4500, duration: 40 },
    { cat: "BERLINE", srv: "MOTEUR", price: 3500, duration: 30 },
    { cat: "BERLINE", srv: "PRESSING_LUSTRAGE", price: 12000, duration: 90 },

    { cat: "SUV_4X4", srv: "EXT_SIMPLE", price: 3500, duration: 30 },
    { cat: "SUV_4X4", srv: "COMPLET_INT_EXT", price: 6000, duration: 50 },
    { cat: "SUV_4X4", srv: "MOTEUR", price: 5000, duration: 35 },
    { cat: "SUV_4X4", srv: "PRESSING_LUSTRAGE", price: 15000, duration: 110 },
  ];

  for (const row of priceMatrix) {
    await prisma.servicePrice.upsert({
      where: {
        categoryId_serviceId: {
          categoryId: categories[row.cat].id,
          serviceId: services[row.srv].id,
        },
      },
      update: { priceFcfa: row.price, durationMin: row.duration, active: true },
      create: {
        categoryId: categories[row.cat].id,
        serviceId: services[row.srv].id,
        priceFcfa: row.price,
        durationMin: row.duration,
      },
    });
  }

  // 5. Laveurs
  const existingWashers = await prisma.washer.count();
  let washers = await prisma.washer.findMany();
  if (existingWashers === 0) {
    await prisma.washer.createMany({
      data: [
        {
          name: "Moussa Diabaté",
          phone: "+225 07 12 34 56 78",
          commissionType: "PERCENTAGE",
          commissionRate: 30,
          fixedBonusFcfa: 0,
          status: "OCCUPE",
        },
        {
          name: "Jean-Marc Kouadio",
          phone: "+225 05 98 76 54 32",
          commissionType: "PERCENTAGE",
          commissionRate: 30,
          fixedBonusFcfa: 0,
          status: "DISPONIBLE",
        },
        {
          name: "Issouf Traoré",
          phone: "+225 01 45 67 89 10",
          commissionType: "PERCENTAGE",
          commissionRate: 35,
          fixedBonusFcfa: 0,
          status: "DISPONIBLE",
        },
        {
          name: "Franck Bamba",
          phone: "+225 07 55 66 77 88",
          commissionType: "FIXED",
          commissionRate: 0,
          fixedBonusFcfa: 1000,
          status: "OCCUPE",
        },
      ],
    });
    washers = await prisma.washer.findMany();
  }

  // 6. Clients & Flottes B2B + Véhicules (avec fidélité)
  const existingVehicles = await prisma.vehicle.count();
  if (existingVehicles === 0) {
    const clientPart1 = await prisma.customer.create({
      data: {
        name: "Serge Akpa",
        phone: "+225 07 48 11 22 33",
        type: "PARTICULIER",
        notes: "Client régulier Cocody Angré",
      },
    });

    const clientPart2 = await prisma.customer.create({
      data: {
        name: "Mariam Touré",
        phone: "+225 05 66 77 88 99",
        type: "PARTICULIER",
        notes: "Préfère le parfum vanille",
      },
    });

    const clientFlotteYango = await prisma.customer.create({
      data: {
        name: "Flotte VTC Éburnie",
        phone: "+225 07 01 02 03 04",
        type: "FLOTTE",
        companyName: "Éburnie VTC Abidjan SARL",
        fleetBalanceFcfa: 24500,
        notes: "Facturation fin de semaine - 8 berlines Suzuki/Toyota",
      },
    });

    const clientFlotteB2B = await prisma.customer.create({
      data: {
        name: "Société Ivoire Logistique",
        phone: "+225 01 22 33 44 55",
        type: "FLOTTE",
        companyName: "Ivoire Logistique CI",
        fleetBalanceFcfa: 18500,
        notes: "Flotte Pick-up Hilux et utilitaires",
      },
    });

    const v1 = await prisma.vehicle.create({
      data: {
        plateNumber: "1234 AB 01",
        brandModel: "Toyota Corolla",
        color: "Gris métallisé",
        categoryId: categories["BERLINE"].id,
        customerId: clientPart1.id,
        totalWashes: 9,
        loyaltyCycleCount: 9, // Prochain lavage (10e) offert !
        freeWashesRedeemed: 0,
      },
    });

    const v2 = await prisma.vehicle.create({
      data: {
        plateNumber: "5678 CD 01",
        brandModel: "Kia Sportage",
        color: "Noir",
        categoryId: categories["SUV_4X4"].id,
        customerId: clientPart2.id,
        totalWashes: 4,
        loyaltyCycleCount: 4,
        freeWashesRedeemed: 0,
      },
    });

    const v3 = await prisma.vehicle.create({
      data: {
        plateNumber: "8901 EF 01",
        brandModel: "Suzuki Swift (Yango)",
        color: "Bleu nuit",
        categoryId: categories["BERLINE"].id,
        customerId: clientFlotteYango.id,
        totalWashes: 14,
        loyaltyCycleCount: 4,
        freeWashesRedeemed: 1,
      },
    });

    const v4 = await prisma.vehicle.create({
      data: {
        plateNumber: "3420 GH 01",
        brandModel: "Toyota Hilux 4x4",
        color: "Blanc",
        categoryId: categories["SUV_4X4"].id,
        customerId: clientFlotteB2B.id,
        totalWashes: 6,
        loyaltyCycleCount: 6,
        freeWashesRedeemed: 0,
      },
    });

    const v5 = await prisma.vehicle.create({
      data: {
        plateNumber: "7712 TX 01",
        brandModel: "Toyota Yaris Taxi",
        color: "Orange Taxi",
        categoryId: categories["TAXI_GBAKA"].id,
        totalWashes: 3,
        loyaltyCycleCount: 3,
        freeWashesRedeemed: 0,
      },
    });

    const v6 = await prisma.vehicle.create({
      data: {
        plateNumber: "4455 MT 01",
        brandModel: "KTM / Bajaj Livraison",
        color: "Rouge",
        categoryId: categories["MOTO"].id,
        totalWashes: 2,
        loyaltyCycleCount: 2,
        freeWashesRedeemed: 0,
      },
    });

    // 7. Tickets du jour (dans les 4 statuts)
    const today = getTodayAbidjan();
    const now = new Date();
    const minAgo = (m: number) => new Date(now.getTime() - m * 60000);

    await prisma.washTicket.createMany({
      data: [
        {
          ticketNumber: `CW-${today.replace(/-/g, "")}-001`,
          businessDate: today,
          plateNumber: v3.plateNumber,
          vehicleId: v3.id,
          customerId: clientFlotteYango.id,
          categoryId: categories["BERLINE"].id,
          serviceId: services["COMPLET_INT_EXT"].id,
          washerId: washers[0].id,
          createdById: caissier.id,
          status: "DELIVERED",
          basePriceFcfa: 4500,
          discountFcfa: 0,
          finalPriceFcfa: 4500,
          commissionFcfa: Math.round((4500 * 30) / 100),
          paymentMethod: "ABONNEMENT_FLOTTE",
          isPaid: true,
          paidAt: minAgo(120),
          startedAt: minAgo(165),
          readyAt: minAgo(125),
          deliveredAt: minAgo(120),
          createdAt: minAgo(170),
        },
        {
          ticketNumber: `CW-${today.replace(/-/g, "")}-002`,
          businessDate: today,
          plateNumber: v5.plateNumber,
          vehicleId: v5.id,
          categoryId: categories["TAXI_GBAKA"].id,
          serviceId: services["EXT_SIMPLE"].id,
          washerId: washers[1].id,
          createdById: caissier.id,
          status: "DELIVERED",
          basePriceFcfa: 2000,
          discountFcfa: 0,
          finalPriceFcfa: 2000,
          commissionFcfa: Math.round((2000 * 30) / 100),
          paymentMethod: "ESPECES",
          isPaid: true,
          paidAt: minAgo(90),
          startedAt: minAgo(120),
          readyAt: minAgo(95),
          deliveredAt: minAgo(90),
          createdAt: minAgo(125),
        },
        {
          ticketNumber: `CW-${today.replace(/-/g, "")}-003`,
          businessDate: today,
          plateNumber: v2.plateNumber,
          vehicleId: v2.id,
          customerId: clientPart2.id,
          categoryId: categories["SUV_4X4"].id,
          serviceId: services["COMPLET_INT_EXT"].id,
          washerId: washers[2].id,
          createdById: caissier.id,
          status: "DELIVERED",
          basePriceFcfa: 6000,
          discountFcfa: 0,
          finalPriceFcfa: 6000,
          commissionFcfa: Math.round((6000 * 35) / 100),
          paymentMethod: "WAVE",
          isPaid: true,
          paidAt: minAgo(60),
          startedAt: minAgo(110),
          readyAt: minAgo(65),
          deliveredAt: minAgo(60),
          createdAt: minAgo(115),
        },
        {
          ticketNumber: `CW-${today.replace(/-/g, "")}-004`,
          businessDate: today,
          plateNumber: v4.plateNumber,
          vehicleId: v4.id,
          customerId: clientFlotteB2B.id,
          categoryId: categories["SUV_4X4"].id,
          serviceId: services["MOTEUR"].id,
          washerId: washers[1].id,
          createdById: admin.id,
          status: "READY",
          basePriceFcfa: 5000,
          discountFcfa: 0,
          finalPriceFcfa: 5000,
          commissionFcfa: Math.round((5000 * 30) / 100),
          paymentMethod: null,
          isPaid: false,
          startedAt: minAgo(45),
          readyAt: minAgo(10),
          createdAt: minAgo(50),
        },
        {
          ticketNumber: `CW-${today.replace(/-/g, "")}-005`,
          businessDate: today,
          plateNumber: v1.plateNumber,
          vehicleId: v1.id,
          customerId: clientPart1.id,
          categoryId: categories["BERLINE"].id,
          serviceId: services["COMPLET_INT_EXT"].id,
          washerId: washers[0].id,
          createdById: caissier.id,
          status: "IN_PROGRESS",
          basePriceFcfa: 4500,
          discountFcfa: 0,
          finalPriceFcfa: 4500,
          commissionFcfa: Math.round((4500 * 30) / 100),
          isPaid: false,
          startedAt: minAgo(15),
          createdAt: minAgo(20),
          notes: "9e lavage effectué — prochain passage = fidélité offerte !",
        },
        {
          ticketNumber: `CW-${today.replace(/-/g, "")}-006`,
          businessDate: today,
          plateNumber: v6.plateNumber,
          vehicleId: v6.id,
          categoryId: categories["MOTO"].id,
          serviceId: services["EXT_SIMPLE"].id,
          washerId: washers[3].id,
          createdById: caissier.id,
          status: "IN_PROGRESS",
          basePriceFcfa: 1000,
          discountFcfa: 0,
          finalPriceFcfa: 1000,
          commissionFcfa: 1000,
          isPaid: false,
          startedAt: minAgo(8),
          createdAt: minAgo(10),
        },
        {
          ticketNumber: `CW-${today.replace(/-/g, "")}-007`,
          businessDate: today,
          plateNumber: "9088 KL 01",
          categoryId: categories["TAXI_GBAKA"].id,
          serviceId: services["COMPLET_INT_EXT"].id,
          washerId: washers[2].id,
          createdById: caissier.id,
          status: "WAITING",
          basePriceFcfa: 3500,
          discountFcfa: 0,
          finalPriceFcfa: 3500,
          commissionFcfa: Math.round((3500 * 35) / 100),
          isPaid: false,
          createdAt: minAgo(4),
        },
      ],
    });

    // 8. Avances / Popote du jour
    await prisma.washerAdvance.createMany({
      data: [
        {
          washerId: washers[0].id,
          businessDate: today,
          amountFcfa: 1000,
          reason: "Popote midi (garba)",
          recordedById: caissier.id,
        },
        {
          washerId: washers[2].id,
          businessDate: today,
          amountFcfa: 1500,
          reason: "Avance transport + popote",
          recordedById: admin.id,
        },
      ],
    });

    // 9. Dépenses du jour
    await prisma.expense.createMany({
      data: [
        {
          businessDate: today,
          category: "EAU",
          description: "Appoint citerne eau forage / SODECI",
          amountFcfa: 2500,
          recordedById: admin.id,
        },
        {
          businessDate: today,
          category: "ELECTRICITE",
          description: "Recharge compteur prépayé CIE",
          amountFcfa: 5000,
          recordedById: admin.id,
        },
        {
          businessDate: today,
          category: "DIVERS",
          description: "Sachets poubelle & eau fraîche piste",
          amountFcfa: 1500,
          recordedById: caissier.id,
        },
      ],
    });
  }

  // 10. Stocks consommables
  const stockItems = [
    { name: "Shampoing auto", unit: "L", quantity: 18, minAlert: 5, unitCostFcfa: 2500 },
    { name: "Cire", unit: "L", quantity: 4.5, minAlert: 2, unitCostFcfa: 6000 },
    { name: "Nettoyant jantes", unit: "Flacon", quantity: 2, minAlert: 3, unitCostFcfa: 3500 },
    { name: "Brillant pneus", unit: "L", quantity: 6, minAlert: 2, unitCostFcfa: 4000 },
    { name: "Microfibres", unit: "Pièce", quantity: 12, minAlert: 8, unitCostFcfa: 1000 },
    { name: "Parfum", unit: "Flacon", quantity: 1, minAlert: 3, unitCostFcfa: 2500 },
  ];

  for (const item of stockItems) {
    await prisma.stockItem.upsert({
      where: { name: item.name },
      update: {},
      create: item,
    });
  }

  console.log("Données de démonstration chargées avec succès !");
  console.log("Admin  : admin@carwash.ci / admin123");
  console.log("Caissier: caisse@carwash.ci / caisse123");
}

main()
  .catch((e) => {
    console.error("Erreur lors du seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
