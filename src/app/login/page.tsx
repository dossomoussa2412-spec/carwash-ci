"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Car, Lock, Mail, ShieldCheck, UserCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erreur de connexion.");
        setLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Impossible de joindre le serveur local.");
      setLoading(false);
    }
  }

  function fillDemo(role: "ADMIN" | "CAISSIER") {
    if (role === "ADMIN") {
      setEmail("admin@carwash.ci");
      setPassword("admin123");
    } else {
      setEmail("caisse@carwash.ci");
      setPassword("caisse123");
    }
    setError("");
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        {/* En-tête drapeau & identité Côte d'Ivoire */}
        <div className="h-2 w-full flex">
          <div className="flex-1 bg-[#F77F00]" />
          <div className="flex-1 bg-white" />
          <div className="flex-1 bg-[#009E60]" />
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-[#009E60] text-white flex items-center justify-center shadow-md">
              <img src="/logo.png" alt="Ivoire Car Wash Pro" className="h-10 w-10 object-contain rounded-lg bg-white p-0.5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 leading-tight">
                Ivoire Car Wash Pro
              </h1>
              <p className="text-xs font-medium text-slate-500">
                Gestion Station de Lavage • Côte d&apos;Ivoire (FCFA)
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Email professionnel
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ex: admin@carwash.ci"
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl border-2 border-slate-200 focus:border-[#009E60] focus:outline-none text-base font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl border-2 border-slate-200 focus:border-[#009E60] focus:outline-none text-base font-medium"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-xl bg-[#009E60] hover:bg-[#00824f] active:scale-[0.99] text-white font-extrabold text-base shadow-lg transition disabled:opacity-60"
            >
              {loading ? "Connexion en cours..." : "Ouvrir la station"}
            </button>
          </form>

          {/* Accès rapide démo */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Comptes de démonstration (1 clic)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo("ADMIN")}
                className="flex items-center gap-2.5 p-3 rounded-xl border-2 border-amber-200 bg-amber-50 hover:bg-amber-100 text-left transition"
              >
                <ShieldCheck className="w-5 h-5 text-[#F77F00] shrink-0" />
                <div>
                  <div className="text-xs font-extrabold text-slate-900">
                    Propriétaire (ADMIN)
                  </div>
                  <div className="text-[11px] text-slate-600">
                    admin@carwash.ci
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => fillDemo("CAISSIER")}
                className="flex items-center gap-2.5 p-3 rounded-xl border-2 border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-left transition"
              >
                <UserCheck className="w-5 h-5 text-[#009E60] shrink-0" />
                <div>
                  <div className="text-xs font-extrabold text-slate-900">
                    Gérant Piste / Caissier
                  </div>
                  <div className="text-[11px] text-slate-600">
                    caisse@carwash.ci
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
