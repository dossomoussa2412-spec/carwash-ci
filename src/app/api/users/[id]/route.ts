import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  active: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;

  try {
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Utilisateur introuvable." },
        { status: 404 }
      );
    }

    const body = await req.json();
    const data: Record<string, unknown> = {};
    const auditActions: string[] = [];

    if (body.password !== undefined && body.password !== "") {
      const password = String(body.password);
      if (password.length < 6) {
        return NextResponse.json(
          {
            error:
              "Le nouveau mot de passe doit contenir au moins 6 caractères.",
          },
          { status: 400 }
        );
      }
      data.passwordHash = await bcrypt.hash(password, 10);
      auditActions.push("mot de passe modifié");
    }

    if (body.role !== undefined) {
      const nextRole: UserRole = body.role === "ADMIN" ? "ADMIN" : "CAISSIER";
      if (id === auth.user.id && nextRole !== "ADMIN") {
        return NextResponse.json(
          {
            error:
              "Sécurité : vous ne pouvez pas rétrograder votre propre compte ADMIN.",
          },
          { status: 400 }
        );
      }
      data.role = nextRole;
      if (nextRole !== existing.role) {
        auditActions.push(`rôle -> ${nextRole}`);
      }
    }

    if (body.active !== undefined) {
      const nextActive = Boolean(body.active);
      if (id === auth.user.id && !nextActive) {
        return NextResponse.json(
          {
            error:
              "Sécurité : vous ne pouvez pas désactiver votre propre compte connecté.",
          },
          { status: 400 }
        );
      }
      data.active = nextActive;
      if (nextActive !== existing.active) {
        auditActions.push(nextActive ? "compte activé" : "compte désactivé");
      }
    }

    if (body.name !== undefined) {
      const n = String(body.name).trim();
      if (n) data.name = n;
    }

    if (body.phone !== undefined) {
      data.phone = body.phone ? String(body.phone).trim() : null;
    }

    const user = await prisma.user.update({
      where: { id },
      data,
      select: USER_SELECT,
    });

    await logAudit({
      userId: auth.user.id,
      action:
        auditActions.includes("mot de passe modifié") &&
        auditActions.length === 1
          ? "CHANGE_USER_PASSWORD"
          : "UPDATE_USER",
      entity: "User",
      entityId: user.id,
      details: `${user.email} (${auditActions.join(", ") || "profil mis à jour"})`,
    });

    return NextResponse.json({ user });
  } catch (error) {
    console.error("PATCH /api/users/[id] error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour de l'utilisateur." },
      { status: 500 }
    );
  }
}
