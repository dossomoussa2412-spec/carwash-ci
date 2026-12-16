"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  Plus,
  ShieldCheck,
  UserCheck,
  UserCog,
  X,
} from "lucide-react";
import { UserRole } from "@/types/carwash";
import { formatDateTimeFr } from "@/lib/format";

interface ManagedUser {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  active: boolean;
  createdAt: string;
}

interface UsersTabProps {
  currentUserId: string;
}

export default function UsersTab({ currentUserId }: UsersTabProps) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Modal / formulaire "+ Nouvel utilisateur"
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("CAISSIER");
  const [creating, setCreating] = useState(false);

  // Modal "Modifier mot de passe"
  const [passwordTarget, setPasswordTarget] = useState<ManagedUser | null>(
    null
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPwd, setUpdatingPwd] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      } else {
        const data = await res.json();
        setErrorMsg(data.error || "Accès refusé.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setFeedback("");
    setCreating(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la création.");
        return;
      }
      setShowCreate(false);
      setName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setRole("CAISSIER");
      setFeedback(`Compte créé pour ${data.user.name} (${data.user.role}).`);
      await loadUsers();
    } finally {
      setCreating(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordTarget) return;
    setErrorMsg("");
    setFeedback("");

    if (newPassword.length < 6) {
      setErrorMsg("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setUpdatingPwd(true);
    try {
      const res = await fetch(`/api/users/${passwordTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la modification.");
        return;
      }
      setFeedback(
        `Mot de passe mis à jour avec succès pour ${passwordTarget.name}.`
      );
      setPasswordTarget(null);
      setNewPassword("");
      setConfirmPassword("");
    } finally {
      setUpdatingPwd(false);
    }
  }

  async function handleToggleRole(u: ManagedUser) {
    setErrorMsg("");
    setFeedback("");
    const nextRole: UserRole = u.role === "ADMIN" ? "CAISSIER" : "ADMIN";
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Modification impossible.");
      return;
    }
    setFeedback(`Rôle de ${u.name} changé en ${nextRole}.`);
    await loadUsers();
  }

  async function handleToggleActive(u: ManagedUser) {
    setErrorMsg("");
    setFeedback("");
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !u.active }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Modification impossible.");
      return;
    }
    setFeedback(
      `Compte ${u.name} ${!u.active ? "activé" : "désactivé"}.`
    );
    await loadUsers();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <UserCog className="w-6 h-6 text-[#009E60]" />
            Gestion des Utilisateurs & Mots de passe
          </h2>
          <p className="text-xs text-slate-500">
            Réservé au Propriétaire (ADMIN) — Création de comptes, rôles et réinitialisation de mots de passe
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2.5 rounded-xl bg-[#009E60] hover:bg-[#00824f] text-white text-sm font-black flex items-center gap-2 shadow transition"
        >
          <Plus className="w-4 h-4" />
          + Nouvel utilisateur
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold flex justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {feedback}
          </span>
          <button onClick={() => setFeedback("")} className="text-xs underline">
            Fermer
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-bold flex justify-between gap-2">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg("")} className="text-xs underline">
            Fermer
          </button>
        </div>
      )}

      {/* Formulaire "+ Nouvel utilisateur" */}
      {showCreate && (
        <form
          onSubmit={handleCreateUser}
          className="bg-white p-5 rounded-2xl border-2 border-[#009E60] shadow-md space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-black text-base text-slate-900">
              Créer un nouveau compte utilisateur
            </h3>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Nom complet *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex : Konan Blaise (Caissier soir)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Email de connexion *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ex : blaise@carwash.ci"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Téléphone (optionnel)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+225 07..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Mot de passe (min. 6 caractères) *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Rôle d&apos;accès *
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-black bg-white"
              >
                <option value="CAISSIER">
                  CAISSIER (Piste & Encaissement)
                </option>
                <option value="ADMIN">ADMIN (Propriétaire complet)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2.5 rounded-xl bg-[#009E60] hover:bg-[#00824f] text-white text-sm font-black transition disabled:opacity-60"
            >
              {creating ? "Création..." : "Créer l'utilisateur"}
            </button>
          </div>
        </form>
      )}

      {/* Liste des utilisateurs */}
      {loading ? (
        <div className="p-8 text-center text-slate-500 font-semibold">
          Chargement des comptes...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {users.map((u) => {
            const isSelf = u.id === currentUserId;
            return (
              <div
                key={u.id}
                className={`bg-white rounded-2xl border-2 p-4 sm:p-5 space-y-3 shadow-sm ${
                  u.active ? "border-slate-200" : "border-red-200 bg-red-50/30"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                          u.role === "ADMIN"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-emerald-100 text-emerald-900"
                        }`}
                      >
                        {u.role === "ADMIN" ? (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        ) : (
                          <UserCheck className="w-3.5 h-3.5" />
                        )}
                        {u.role}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          u.active
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {u.active ? "Actif" : "Désactivé"}
                      </span>
                      {isSelf && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
                          Vous
                        </span>
                      )}
                    </div>
                    <h3 className="font-black text-base text-slate-900 mt-1.5">
                      {u.name}
                    </h3>
                    <div className="text-xs text-slate-600 font-medium">
                      {u.email}
                      {u.phone ? ` • ${u.phone}` : ""}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Créé le {formatDateTimeFr(u.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setPasswordTarget(u);
                      setNewPassword("");
                      setConfirmPassword("");
                      setErrorMsg("");
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 transition"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Modifier mot de passe
                  </button>

                  {!isSelf && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleRole(u)}
                        className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold transition"
                      >
                        Passer en {u.role === "ADMIN" ? "CAISSIER" : "ADMIN"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition ${
                          u.active
                            ? "border border-red-200 text-red-700 hover:bg-red-50"
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                      >
                        {u.active ? "Désactiver" : "Réactiver"}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal "Modifier mot de passe" */}
      {passwordTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleChangePassword}
            className="bg-white w-full max-w-md rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#F77F00]" />
                <h3 className="font-black text-base text-slate-900">
                  Modifier mot de passe
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="font-black text-slate-900">
                {passwordTarget.name}
              </div>
              <div className="text-slate-500">{passwordTarget.email}</div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Nouveau mot de passe (min. 6 caractères) *
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoFocus
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-[#009E60] focus:outline-none text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Confirmer le nouveau mot de passe *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-[#009E60] focus:outline-none text-sm font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="py-3 rounded-xl border border-slate-300 font-bold text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={updatingPwd}
                className="py-3 rounded-xl bg-[#009E60] hover:bg-[#00824f] text-white font-black text-sm disabled:opacity-60"
              >
                {updatingPwd ? "Enregistrement..." : "Mettre à jour"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
